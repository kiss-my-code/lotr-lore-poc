import { groupBy, ticketKeyOfBranch } from './collections';
import { addCosts, costsByTicket, failedCostSources, formatCostBreakdown, NO_COST, unavailableParts } from './cost';
import { openBlockers, PLAN_READY_MARKER, RELEASE_READY_MARKER } from './decide';
import { formatLeadTime } from './lead-time';
import type { Action, CostSources, JiraStatus, PullRequest, Result, Session, Snapshot, Ticket } from './model';

const STATUS_ORDER: ReadonlyArray<JiraStatus> = [
  'Peer review',
  'Building',
  'Merged',
  'On Production',
];

const STEP_NAMES: Readonly<Record<Session['step'], string>> = {
  'revise-plan': 'Coach',
  build: 'build',
  merge: 'merge',
  'create-flag': 'feature flag',
  'release-merged': 'release',
  'start-rollout': 'rollout start',
  'check-rollout': 'rollout check',
};

const REVIEWED_BY_PERSON: ReadonlySet<string> = new Set(['risk:low', 'risk:medium']);

const ticketLink = (ticket: Ticket) => `[${ticket.key}](https://your-site.atlassian.net/browse/${ticket.key}) ${ticket.summary}`;

const formatTime = (date: Date) => `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;

const describePullRequest = (pullRequest: PullRequest) => {
  const risk = pullRequest.labels.find((label) => label.startsWith('risk:')) ?? 'no risk label yet';
  const draft = pullRequest.draft ? 'draft, ' : '';
  return `PR [#${pullRequest.number}](${pullRequest.url}) (${draft}gates ${pullRequest.gates}, ${risk})`;
};

const describeTicket = (
  ticket: Ticket,
  pullRequests: ReadonlyArray<PullRequest>,
  sessions: ReadonlyArray<Session>,
  costBreakdown: string,
  now: Date,
) => {
  const open = pullRequests.find((pullRequest) => pullRequest.state === 'open');
  const running = sessions.find((session) => session.status === 'running');
  const blockers = ticket.status === 'Building' ? openBlockers(ticket) : [];
  const details = [
    blockers.length === 0
      ? undefined
      : `waits for ${blockers.map((blocker) => `${blocker.key} (${blocker.status})`).join(' and ')}`,
    open === undefined ? undefined : describePullRequest(open),
    running === undefined
      ? undefined
      : `${STEP_NAMES[running.step]} session running for ${Math.round((now.getTime() - running.createdAt.getTime()) / 60_000)} min`,
    formatLeadTime(ticket.statusChanges, now),
    costBreakdown,
  ].flatMap((detail) => (detail === undefined ? [] : [detail]));
  return `- ${ticketLink(ticket)}: ${details.join(', ')}`;
};

const stuckReason = (ticket: Ticket) =>
  ticket.comments
    .filter((comment) => comment.body.includes('Stuck:'))
    .at(-1)
    ?.body.replace(/^\[[^\]]+\] Stuck:\s*/, '') ?? 'See the ticket comments.';


const waitingForPerson = (ticket: Ticket, pullRequests: ReadonlyArray<PullRequest>): ReadonlyArray<string> => {
  if (ticket.status === 'Peer review') {
    const coach = ticket.comments.filter((comment) => comment.agentName === 'Coach').at(-1);
    const changed = ticket.descriptionChangedAt;
    const answered = coach !== undefined && changed !== undefined && changed > coach.createdAt;
    return coach !== undefined && !coach.body.includes(PLAN_READY_MARKER) && !answered
      ? [`- Answer the Coach's questions in the description of ${ticketLink(ticket)}.`]
      : [];
  }
  if (ticket.status === 'Merged') {
    const releaser = ticket.comments.filter((comment) => comment.agentName === 'Releaser').at(-1);
    return releaser?.body.includes(RELEASE_READY_MARKER)
      ? [`- Go for release: move ${ticketLink(ticket)} to On Production when users may see it.`]
      : [];
  }
  return pullRequests.flatMap((pullRequest) => {
    const risk = pullRequest.labels.find((label) => REVIEWED_BY_PERSON.has(label));
    return pullRequest.state === 'open' && !pullRequest.draft && risk !== undefined
      ? [`- Review and merge PR [#${pullRequest.number}](${pullRequest.url}) (${risk}) for ${ticketLink(ticket)}.`]
      : [];
  });
};

const describeRecentlyDone = (recentlyDone: Result<ReadonlyArray<Ticket>>, describe: (ticket: Ticket) => string) => {
  if (!recentlyDone.ok) {
    return ['- Could not load the tickets done in the last 14 days from Jira.'];
  }
  return recentlyDone.value.length === 0 ? ['- No ticket in Done changed in the last 14 days.'] : recentlyDone.value.map(describe);
};

const describeAction = (action: Action) => {
  switch (action.kind) {
    case 'start-session':
      return `- Started the ${STEP_NAMES[action.step]} session for ${action.ticket}.`;
    case 'move-ticket':
      return `- Moved ${action.ticket} to ${action.to}.`;
    case 'mark-stuck':
      return `- Marked ${action.ticket} as stuck: ${action.reason}`;
    case 'create-cleanup-task':
      return `- Created the task to remove the feature flag ${action.flagKey} of ${action.ticket}, due ${action.removalDate}.`;
  }
};

export const renderDashboard = (
  snapshot: Snapshot,
  costSources: CostSources,
  actions: ReadonlyArray<Action>,
  now: Date,
): string => {
  const pullRequestsByTicket = groupBy(snapshot.pullRequests, (pullRequest) => ticketKeyOfBranch(pullRequest.branch));
  const sessionsByTicket = groupBy(snapshot.sessions, (session) => session.ticket);
  const costs = costsByTicket(snapshot.sessions, costSources);
  const unavailable = unavailableParts(costSources);
  const costOf = (ticket: Ticket) => costs.get(ticket.key) ?? NO_COST;
  const describe = (ticket: Ticket) =>
    describeTicket(
      ticket,
      pullRequestsByTicket.get(ticket.key) ?? [],
      sessionsByTicket.get(ticket.key) ?? [],
      formatCostBreakdown(costOf(ticket), unavailable),
      now,
    );
  const stuck = snapshot.tickets.filter((ticket) => ticket.labels.includes('agent-stuck'));
  const recentlyDone = costSources.recentlyDone.ok ? costSources.recentlyDone.value : [];
  const totalCost = [...snapshot.tickets, ...recentlyDone].map(costOf).reduce(addCosts, NO_COST);
  const failures = failedCostSources(costSources);
  const waiting = [
    ...(snapshot.mainGates === 'failing'
      ? ['- Fix `main`: its PR gates fail on the last finished run.']
      : []),
    ...snapshot.tickets.flatMap((ticket) => waitingForPerson(ticket, pullRequestsByTicket.get(ticket.key) ?? [])),
  ];

  const statusSections = STATUS_ORDER.flatMap((status) => {
    const tickets = snapshot.tickets.filter((ticket) => ticket.status === status);
    return tickets.length === 0
      ? []
      : [
          `## ${status}`,
          '',
          ...tickets.map(describe),
          '',
        ];
  });

  return [
    '# Flow dashboard',
    '',
    `Updated ${formatTime(now)} by the Dispatcher, every 5 minutes.`,
    'Tickets in To Do are not listed, and tickets in Done only for 14 days after their last change.',
    '',
    '## Stuck',
    '',
    ...(stuck.length === 0
      ? ['- Nothing is stuck.']
      : stuck.map((ticket) => `- ${ticketLink(ticket)}: ${stuckReason(ticket)}`)),
    '',
    'A person fixes the cause, then removes the `agent-stuck` label in Jira.',
    '',
    '## Waiting for a person',
    '',
    ...(waiting.length === 0 ? ['- Nobody needs to act.'] : waiting),
    '',
    ...statusSections,
    '## Recently done',
    '',
    ...describeRecentlyDone(costSources.recentlyDone, describe),
    '',
    '## This run',
    '',
    ...(actions.length === 0 ? ['- Nothing to do.'] : actions.map(describeAction)),
    '',
    '## Cost',
    '',
    `- All listed tickets: ${formatCostBreakdown(totalCost, unavailable)}`,
    ...(failures.length === 0
      ? []
      : [`- Failed cost sources in this run: ${failures.map(({ source, error }) => `${source} (${error})`).join('; ')}.`]),
    '',
    'These are list prices. Included allowances, such as plan credits and free minutes, make the real bill lower.',
    '',
  ].join('\n');
};
