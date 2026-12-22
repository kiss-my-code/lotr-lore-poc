import { groupBy, ticketKeyOfBranch } from './collections';
import type { Action, Comment, JiraStatus, PullRequest, Result, Session, Snapshot, Step, Ticket } from './model';

export const PLAN_READY_MARKER = 'Plan ready for Build';
export const FLAG_STEP_DONE_MARKER = 'Feature flag step done';
export const RELEASE_READY_MARKER = 'Ready for Go for release';
export const MERGED_STEP_MARKER = 'Merged step for';
export const ROLLOUT_STARTED_MARKER = 'Gradual release started';
export const MEASURED_MARKER = 'Measure and Full release';
export const ALL_MERGED_MARKER = 'All PRs of the plan are merged';
export const CLEANUP_TASK_CREATED_MARKER = '[Dispatcher] Created flag cleanup task';
export const CLEANUP_TASK_FAILED_MARKER = 'Jira could not create the flag cleanup task';

const CONFLICT_MARKER = 'has merge conflicts with main: merge main into its branch and resolve them';
const SESSION_TIME_LIMIT_MINUTES = 90;
const ROLLOUT_CHECK_INTERVAL_MINUTES = 60;
const MAX_ATTEMPTS = 2;
const DONE_STATUSES: ReadonlySet<string> = new Set<JiraStatus>(['Merged', 'On Production', 'Done']);
const CLEANUP_STATUSES: ReadonlySet<string> = new Set<JiraStatus>(['On Production', 'Done']);
const FLAG_CLEANUP_LINE = /^Flag cleanup: ([^\s,]+), removal date (\d{4}-\d{2}-\d{2})\.\s*$/m;

export const openBlockers = (ticket: Ticket) => ticket.blockedBy.filter((blocker) => !DONE_STATUSES.has(blocker.status));

const minutesBetween = (earlier: Date, later: Date) => (later.getTime() - earlier.getTime()) / 60_000;

const lastComment = (ticket: Ticket, matches: (comment: Comment) => boolean) =>
  ticket.comments.filter(matches).at(-1);

const lastCommentBy = (ticket: Ticket, agentName: string) =>
  lastComment(ticket, (comment) => comment.agentName === agentName);

const lastPersonComment = (ticket: Ticket) => lastComment(ticket, (comment) => comment.author === 'person');

const isDispatcher = (comment: Comment) => comment.agentName === 'Dispatcher';

const agentSaysStuck = (ticket: Ticket) => {
  const latestAgent = lastComment(ticket, (comment) => comment.author === 'agent' && !isDispatcher(comment));
  if (latestAgent === undefined || !latestAgent.body.startsWith(`[${latestAgent.agentName}] Stuck:`)) {
    return undefined;
  }
  const handled = lastComment(
    ticket,
    (comment) => comment.author === 'person' || (isDispatcher(comment) && comment.body.startsWith('[Dispatcher] Stuck:')),
  );
  return handled === undefined || handled.createdAt < latestAgent.createdAt ? latestAgent.agentName : undefined;
};

const riskOf = (pullRequest: PullRequest) =>
  pullRequest.labels.find((label) => label.startsWith('risk:'))?.slice('risk:'.length);

const startSession = (ticket: Ticket, step: Step, message: string): Action => ({
  kind: 'start-session',
  ticket: ticket.key,
  step,
  message,
});

const nextForPeerReview = (ticket: Ticket): Action | undefined => {
  const coach = lastCommentBy(ticket, 'Coach');
  const changed = ticket.descriptionChangedAt;
  if (coach === undefined || (changed !== undefined && changed > coach.createdAt)) {
    return startSession(ticket, 'revise-plan', `Run the Revise plan step for ${ticket.key}.`);
  }
  return coach.body.includes(PLAN_READY_MARKER) ? { kind: 'move-ticket', ticket: ticket.key, to: 'Building' } : undefined;
};

const releaserCommented = (ticket: Ticket, marker: string) =>
  lastComment(ticket, (comment) => comment.agentName === 'Releaser' && comment.body.includes(marker)) !== undefined;

const flagStepDone = (ticket: Ticket) => releaserCommented(ticket, FLAG_STEP_DONE_MARKER);

const nextForBuilding = (ticket: Ticket, pullRequests: ReadonlyArray<PullRequest>): Action | undefined => {
  if (pullRequests.some((pullRequest) => pullRequest.state === 'merged') && !flagStepDone(ticket)) {
    return startSession(ticket, 'create-flag', `Run the Feature flag step for ${ticket.key}.`);
  }
  const open = pullRequests.find((pullRequest) => pullRequest.state === 'open');
  if (open === undefined) {
    return lastCommentBy(ticket, 'Build lead')?.body.includes(ALL_MERGED_MARKER)
      ? { kind: 'move-ticket', ticket: ticket.key, to: 'Merged' }
      : startSession(ticket, 'build', `Run the Build step for ${ticket.key}.`);
  }
  if (open.draft) {
    return startSession(
      ticket,
      'build',
      `Run the Build step for ${ticket.key}. The last Build session stopped before PR #${open.number} was ready: finish that PR.`,
    );
  }
  if (open.hasConflicts) {
    return startSession(ticket, 'build', `Run the Build step for ${ticket.key}. PR #${open.number} ${CONFLICT_MARKER}.`);
  }
  const risk = riskOf(open);
  if (risk === 'high') {
    return {
      kind: 'mark-stuck',
      ticket: ticket.key,
      reason: `PR #${open.number} is rated risk:high. A person reviews it closely, then merges or closes it.`,
    };
  }
  if (open.gates === 'failing') {
    return startSession(ticket, 'build', `Run the Build step for ${ticket.key}. Fix the failing PR gates on PR #${open.number}.`);
  }
  if (risk === 'low' || risk === 'medium') {
    return undefined;
  }
  return { kind: 'mark-stuck', ticket: ticket.key, reason: `PR #${open.number} has no risk label.` };
};

const nextForMerged = (ticket: Ticket): Action | undefined => {
  if (ticket.labels.includes('silent') && releaserCommented(ticket, MERGED_STEP_MARKER)) {
    return { kind: 'move-ticket', ticket: ticket.key, to: 'On Production' };
  }
  return lastCommentBy(ticket, 'Releaser')?.body.includes(RELEASE_READY_MARKER)
    ? undefined
    : startSession(ticket, 'release-merged', `Run the Merged step for ${ticket.key}.`);
};

const nextForOnProduction = (ticket: Ticket, now: Date): Action | undefined => {
  if (ticket.comments.some((comment) => comment.agentName === 'Releaser' && comment.body.startsWith(`[Releaser] ${MEASURED_MARKER}`))) {
    return { kind: 'move-ticket', ticket: ticket.key, to: 'Done' };
  }
  const started = lastComment(
    ticket,
    (comment) => comment.agentName === 'Releaser' && comment.body.includes(ROLLOUT_STARTED_MARKER),
  );
  if (started === undefined) {
    const mergedStepDone = lastComment(
      ticket,
      (comment) => comment.agentName === 'Releaser' && comment.body.includes(MERGED_STEP_MARKER),
    );
    return mergedStepDone === undefined
      ? startSession(ticket, 'release-merged', `Run the Merged step for ${ticket.key}.`)
      : startSession(ticket, 'start-rollout', `Start the gradual release for ${ticket.key}.`);
  }
  const releaser = lastCommentBy(ticket, 'Releaser');
  return releaser === undefined || minutesBetween(releaser.createdAt, now) >= ROLLOUT_CHECK_INTERVAL_MINUTES
    ? startSession(ticket, 'check-rollout', `Check the gradual release for ${ticket.key}.`)
    : undefined;
};

const nextAction = (ticket: Ticket, pullRequests: ReadonlyArray<PullRequest>, now: Date): Action | undefined => {
  switch (ticket.status) {
    case 'Peer review':
      return nextForPeerReview(ticket);
    case 'Building': {
      const action = nextForBuilding(ticket, pullRequests);
      return action?.kind === 'start-session' && openBlockers(ticket).length > 0 ? undefined : action;
    }
    case 'Merged':
      return nextForMerged(ticket);
    case 'On Production':
      return nextForOnProduction(ticket, now);
    default:
      return undefined;
  }
};

const attemptsSince = (ticket: Ticket, pullRequests: ReadonlyArray<PullRequest>) =>
  [
    ticket.createdAt,
    lastPersonComment(ticket)?.createdAt,
    ticket.descriptionChangedAt,
    ...pullRequests.map((pullRequest) => pullRequest.mergedAt),
  ].reduce<Date>(
    (latest, candidate) => (candidate !== undefined && candidate > latest ? candidate : latest),
    ticket.createdAt,
  );

const lastRolloutReport = (ticket: Ticket, pullRequests: ReadonlyArray<PullRequest>) => {
  const since = attemptsSince(ticket, pullRequests);
  const report = lastCommentBy(ticket, 'Releaser')?.createdAt;
  return report !== undefined && report > since ? report : since;
};

const formatDollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

const budgetReachedSince = (sessions: ReadonlyArray<Session>, since: Date) =>
  sessions.flatMap((session) =>
    session.createdAt >= since && session.budgetInCents !== undefined && session.costInCents >= session.budgetInCents
      ? [{ session, budgetInCents: session.budgetInCents }]
      : [],
  )[0];

const latestOf = (first: Date, second: Date | undefined) => (second !== undefined && second > first ? second : first);

const resolvesConflicts = (action: Action) => action.kind === 'start-session' && action.message.includes(CONFLICT_MARKER);

const guardAttempts = (
  ticket: Ticket,
  action: Action,
  pullRequests: ReadonlyArray<PullRequest>,
  sessions: ReadonlyArray<Session>,
  lastMergeIntoMain: Date | undefined,
): Action | undefined => {
  if (action.kind !== 'start-session') {
    return action;
  }
  const since =
    action.step === 'check-rollout'
      ? lastRolloutReport(ticket, pullRequests)
      : resolvesConflicts(action)
        ? latestOf(attemptsSince(ticket, pullRequests), lastMergeIntoMain)
        : attemptsSince(ticket, pullRequests);
  const attempts = sessions.filter((session) => session.step === action.step && session.createdAt >= since);
  if (attempts.length < MAX_ATTEMPTS) {
    return action;
  }
  return resolvesConflicts(action)
    ? undefined
    : { kind: 'mark-stuck', ticket: ticket.key, reason: `The ${action.step} step already ran twice without moving the ticket.` };
};

const decideForTicket = (
  ticket: Ticket,
  pullRequests: ReadonlyArray<PullRequest>,
  sessions: ReadonlyArray<Session>,
  now: Date,
  lastMergeIntoMain: Date | undefined,
): ReadonlyArray<Action> => {
  if (ticket.labels.includes('agent-stuck')) {
    return [];
  }
  const stuckAgent = agentSaysStuck(ticket);
  if (stuckAgent !== undefined) {
    return [{ kind: 'mark-stuck', ticket: ticket.key, reason: `The ${stuckAgent} is stuck: see its comment above.` }];
  }
  const running = sessions.find((session) => session.status === 'running' || session.status === 'rescheduling');
  if (running !== undefined) {
    return minutesBetween(running.createdAt, now) > SESSION_TIME_LIMIT_MINUTES
      ? [{ kind: 'mark-stuck', ticket: ticket.key, reason: `The ${running.step} session ${running.id} has run for more than 90 minutes.` }]
      : [];
  }
  const overBudget = budgetReachedSince(sessions, attemptsSince(ticket, pullRequests));
  if (overBudget !== undefined) {
    const { session, budgetInCents } = overBudget;
    return [
      {
        kind: 'mark-stuck',
        ticket: ticket.key,
        reason: `The ${session.step} session ${session.id} reached its ${formatDollars(budgetInCents)} budget.`,
      },
    ];
  }
  const action = nextAction(ticket, pullRequests, now);
  const guarded = action === undefined ? undefined : guardAttempts(ticket, action, pullRequests, sessions, lastMergeIntoMain);
  return guarded === undefined ? [] : [guarded];
};

export const decideActions = (snapshot: Snapshot, now: Date): ReadonlyArray<Action> => {
  const pullRequestsByTicket = groupBy(snapshot.pullRequests, (pullRequest) => ticketKeyOfBranch(pullRequest.branch));
  const sessionsByTicket = groupBy(snapshot.sessions, (session) => session.ticket);
  const lastMergeIntoMain = snapshot.pullRequests.reduce<Date | undefined>(
    (latest, pullRequest) =>
      pullRequest.mergedAt !== undefined && (latest === undefined || pullRequest.mergedAt > latest) ? pullRequest.mergedAt : latest,
    undefined,
  );
  return snapshot.tickets.flatMap((ticket) =>
    decideForTicket(
      ticket,
      pullRequestsByTicket.get(ticket.key) ?? [],
      sessionsByTicket.get(ticket.key) ?? [],
      now,
      lastMergeIntoMain,
    ),
  );
};

const cleanupTaskFailedWhileStuck = (ticket: Ticket) =>
  ticket.labels.includes('agent-stuck') &&
  ticket.comments.some((comment) => comment.agentName === 'Dispatcher' && comment.body.includes(CLEANUP_TASK_FAILED_MARKER));

const lastFlagCleanup = (ticket: Ticket) =>
  ticket.comments
    .flatMap((comment) => {
      const [, flagKey, removalDate] = (comment.agentName === 'Releaser' && FLAG_CLEANUP_LINE.exec(comment.body)) || [];
      return flagKey === undefined || removalDate === undefined ? [] : [{ flagKey, removalDate }];
    })
    .at(-1);

const cleanupTaskFor = (ticket: Ticket): ReadonlyArray<Action> => {
  if (
    !CLEANUP_STATUSES.has(ticket.status) ||
    ticket.comments.some((comment) => comment.body.startsWith(CLEANUP_TASK_CREATED_MARKER)) ||
    cleanupTaskFailedWhileStuck(ticket)
  ) {
    return [];
  }
  const cleanup = lastFlagCleanup(ticket);
  return cleanup === undefined ? [] : [{ kind: 'create-cleanup-task', ticket: ticket.key, ...cleanup }];
};

export const decideCleanupTasks = (
  tickets: ReadonlyArray<Ticket>,
  recentlyDone: Result<ReadonlyArray<Ticket>>,
): ReadonlyArray<Action> => [...tickets, ...(recentlyDone.ok ? recentlyDone.value : [])].flatMap(cleanupTaskFor);
