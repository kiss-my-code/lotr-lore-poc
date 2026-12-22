import { decideActions, decideCleanupTasks } from '../decide';
import type { Comment, PullRequest, Result, Session, Snapshot, Ticket } from '../model';

const now = new Date('2026-12-05T12:00:00Z');
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

const ticket = (overrides: Partial<Ticket> = {}): Ticket => ({
  key: 'LOTR-2',
  summary: 'Characters list',
  status: 'Peer review',
  labels: ['work-type:feature', 'announced'],
  comments: [],
  createdAt: minutesAgo(600),
  descriptionChangedAt: undefined,
  statusChanges: [],
  blockedBy: [],
  ...overrides,
});

const personComment = (minutes: number, body = 'Answer'): Comment => ({
  author: 'person',
  agentName: undefined,
  body,
  createdAt: minutesAgo(minutes),
});

const agentComment = (agentName: string, minutes: number, body: string): Comment => ({
  author: 'agent',
  agentName,
  body: `[${agentName}] ${body}`,
  createdAt: minutesAgo(minutes),
});

const pullRequest = (overrides: Partial<PullRequest> = {}): PullRequest => ({
  number: 14,
  branch: 'lotr-2/characters-list',
  state: 'open',
  mergedAt: undefined,
  draft: false,
  labels: [],
  gates: 'passing',
  hasConflicts: false,
  url: 'https://github.com/kiss-my-code/lotr-lore-poc/pull/14',
  ...overrides,
});

const session = (overrides: Partial<Session> = {}): Session => ({
  id: 'sesn_1',
  ticket: 'LOTR-2',
  step: 'revise-plan',
  status: 'idle',
  createdAt: minutesAgo(30),
  costInCents: 40,
  budgetInCents: 500,
  ...overrides,
});

const snapshot = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  tickets: [ticket()],
  pullRequests: [],
  sessions: [],
  mainGates: 'passing',
  ...overrides,
});

describe('Peer review', () => {
  test('starts the Coach on a ticket it has not seen', () => {
    expect(decideActions(snapshot(), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'revise-plan', message: 'Run the Revise plan step for LOTR-2.' },
    ]);
  });

  test('waits for the Assigned Engineer after the Coach asked questions', () => {
    const tickets = [ticket({ comments: [agentComment('Coach', 20, 'Questions before Build: 1. ...')] })];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([]);
  });

  test('starts the Coach again when the Assigned Engineer changed the description after its questions', () => {
    const tickets = [
      ticket({ comments: [agentComment('Coach', 60, 'Questions before Build: 1. ...')], descriptionChangedAt: minutesAgo(10) }),
    ];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'revise-plan', message: 'Run the Revise plan step for LOTR-2.' },
    ]);
  });

  test('ignores a comment from a person, because only the description is the plan', () => {
    const tickets = [ticket({ comments: [agentComment('Coach', 60, 'Questions before Build: 1. ...'), personComment(10)] })];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([]);
  });

  test('moves the ticket to Building when the Coach says the plan is ready', () => {
    const tickets = [ticket({ comments: [agentComment('Coach', 20, 'Plan ready for Build.\n1. PR one')] })];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([{ kind: 'move-ticket', ticket: 'LOTR-2', to: 'Building' }]);
  });

  test('starts the Coach on a ticket blocked by a ticket that is not done', () => {
    const tickets = [ticket({ blockedBy: [{ key: 'LOTR-6', status: 'Building' }] })];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'revise-plan', message: 'Run the Revise plan step for LOTR-2.' },
    ]);
  });

  test('moves a ticket blocked by a ticket that is not done to Building when the plan is ready', () => {
    const tickets = [
      ticket({
        blockedBy: [{ key: 'LOTR-6', status: 'Building' }],
        comments: [agentComment('Coach', 20, 'Plan ready for Build.\n1. PR one')],
      }),
    ];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([{ kind: 'move-ticket', ticket: 'LOTR-2', to: 'Building' }]);
  });

  test('starts the Coach again when the Assigned Engineer changed the description after a ready plan', () => {
    const tickets = [
      ticket({ comments: [agentComment('Coach', 60, 'Plan ready for Build.\n1. PR one')], descriptionChangedAt: minutesAgo(10) }),
    ];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'revise-plan', message: 'Run the Revise plan step for LOTR-2.' },
    ]);
  });
});

describe('Building', () => {
  const building = (overrides: Partial<Ticket> = {}) => ticket({ status: 'Building', ...overrides });

  test('starts a Build session when the ticket has no open PR', () => {
    expect(decideActions(snapshot({ tickets: [building()] }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'build', message: 'Run the Build step for LOTR-2.' },
    ]);
  });

  test('starts a Build session to fix failing gates', () => {
    const pullRequests = [pullRequest({ gates: 'failing', labels: ['risk:low'] })];

    expect(decideActions(snapshot({ tickets: [building()], pullRequests }), now)).toEqual([
      {
        kind: 'start-session',
        ticket: 'LOTR-2',
        step: 'build',
        message: 'Run the Build step for LOTR-2. Fix the failing PR gates on PR #14.',
      },
    ]);
  });

  test.each(['risk:low', 'risk:medium'])('waits for a person to review and merge a %s PR whose gates pass', (label) => {
    const pullRequests = [pullRequest({ labels: [label] })];

    expect(decideActions(snapshot({ tickets: [building()], pullRequests }), now)).toEqual([]);
  });

  test('waits while the gates of a low-risk PR run', () => {
    const pullRequests = [pullRequest({ labels: ['risk:low'], gates: 'pending' })];

    expect(decideActions(snapshot({ tickets: [building()], pullRequests }), now)).toEqual([]);
  });

  test('never waits on a PR of another ticket whose key starts the same way', () => {
    const pullRequests = [pullRequest({ labels: ['risk:low'], branch: 'lotr-20/books' })];

    expect(decideActions(snapshot({ tickets: [building()], pullRequests }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'build', message: 'Run the Build step for LOTR-2.' },
    ]);
  });

  test.each(['passing', 'failing', 'pending'] as const)('marks the ticket stuck on a risk:high PR whose gates are %s', (gates) => {
    const pullRequests = [pullRequest({ labels: ['risk:high'], gates })];

    expect(decideActions(snapshot({ tickets: [building()], pullRequests }), now)).toEqual([
      {
        kind: 'mark-stuck',
        ticket: 'LOTR-2',
        reason: 'PR #14 is rated risk:high. A person reviews it closely, then merges or closes it.',
      },
    ]);
  });

  test('starts the Feature flag step once the first PR of the ticket is merged', () => {
    const pullRequests = [pullRequest({ state: 'merged', mergedAt: minutesAgo(10), labels: ['risk:medium'] })];

    expect(decideActions(snapshot({ tickets: [building()], pullRequests }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'create-flag', message: 'Run the Feature flag step for LOTR-2.' },
    ]);
  });

  test('starts a Build session for the next PR of the plan once a person merged the PR', () => {
    const flagStepDone = agentComment('Releaser', 5, 'Feature flag step done: characters-list is created and off.');
    const pullRequests = [pullRequest({ state: 'merged', mergedAt: minutesAgo(10), labels: ['risk:medium'] })];
    const sessions = [session({ step: 'build', createdAt: minutesAgo(120) }), session({ id: 'sesn_2', step: 'build', createdAt: minutesAgo(60) })];

    expect(decideActions(snapshot({ tickets: [building({ comments: [flagStepDone] })], pullRequests, sessions }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'build', message: 'Run the Build step for LOTR-2.' },
    ]);
  });

  test('starts a Build session to finish a draft PR that an ended session left behind', () => {
    const pullRequests = [pullRequest({ draft: true })];
    const sessions = [session({ step: 'build', createdAt: minutesAgo(20) })];

    expect(decideActions(snapshot({ tickets: [building()], pullRequests, sessions }), now)).toEqual([
      {
        kind: 'start-session',
        ticket: 'LOTR-2',
        step: 'build',
        message: 'Run the Build step for LOTR-2. The last Build session stopped before PR #14 was ready: finish that PR.',
      },
    ]);
  });

  test('marks the ticket stuck when two Build sessions ended with the PR still a draft', () => {
    const pullRequests = [pullRequest({ draft: true })];
    const sessions = [
      session({ step: 'build', createdAt: minutesAgo(40) }),
      session({ id: 'sesn_2', step: 'build', createdAt: minutesAgo(20) }),
    ];

    expect(decideActions(snapshot({ tickets: [building()], pullRequests, sessions }), now)).toEqual([
      { kind: 'mark-stuck', ticket: 'LOTR-2', reason: 'The build step already ran twice without moving the ticket.' },
    ]);
  });

  test('ignores PRs of other tickets', () => {
    const pullRequests = [pullRequest({ branch: 'lotr-3/books', labels: ['risk:low'] })];

    expect(decideActions(snapshot({ tickets: [building()], pullRequests }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'build', message: 'Run the Build step for LOTR-2.' },
    ]);
  });

  describe('when the Build lead says all PRs of the plan are merged', () => {
    const flagStepDone = agentComment('Releaser', 50, 'Feature flag step done: characters-list is created and off.');
    const allMerged = agentComment('Build lead', 5, 'All PRs of the plan are merged.');
    const merged = pullRequest({ state: 'merged', mergedAt: minutesAgo(60), labels: ['risk:low'] });

    test('moves the ticket to Merged when it has no open PR', () => {
      const tickets = [building({ comments: [flagStepDone, allMerged] })];

      expect(decideActions(snapshot({ tickets, pullRequests: [merged] }), now)).toEqual([
        { kind: 'move-ticket', ticket: 'LOTR-2', to: 'Merged' },
      ]);
    });

    test('moves the ticket to Merged even when a ticket it waits for is not done', () => {
      const tickets = [building({ comments: [flagStepDone, allMerged], blockedBy: [{ key: 'LOTR-6', status: 'Building' }] })];

      expect(decideActions(snapshot({ tickets, pullRequests: [merged] }), now)).toEqual([
        { kind: 'move-ticket', ticket: 'LOTR-2', to: 'Merged' },
      ]);
    });

    test('keeps working on the open PR instead of moving the ticket', () => {
      const tickets = [building({ comments: [flagStepDone, allMerged] })];
      const pullRequests = [merged, pullRequest({ number: 15, branch: 'lotr-2/pr2-detail', gates: 'failing', labels: ['risk:low'] })];

      expect(decideActions(snapshot({ tickets, pullRequests }), now)).toEqual([
        { kind: 'start-session', ticket: 'LOTR-2', step: 'build', message: 'Run the Build step for LOTR-2. Fix the failing PR gates on PR #15.' },
      ]);
    });

    test('starts a Build session when the Build lead commented something else after it', () => {
      const tickets = [building({ comments: [flagStepDone, allMerged, agentComment('Build lead', 2, 'PR #15 is open for the empty state.')] })];

      expect(decideActions(snapshot({ tickets, pullRequests: [merged] }), now)).toEqual([
        { kind: 'start-session', ticket: 'LOTR-2', step: 'build', message: 'Run the Build step for LOTR-2.' },
      ]);
    });
  });
});

describe('Building, blocked by another ticket', () => {
  const blocked = (status: string, overrides: Partial<Ticket> = {}) =>
    ticket({ status: 'Building', blockedBy: [{ key: 'LOTR-1', status: 'Done' }, { key: 'LOTR-6', status }], ...overrides });

  test.each(['To Do', 'Peer review', 'Building'])('starts no Build session while a blocker is in %s', (status) => {
    expect(decideActions(snapshot({ tickets: [blocked(status)] }), now)).toEqual([]);
  });

  test.each(['Merged', 'On Production', 'Done'])('starts the Build session once every blocker is done, here in %s', (status) => {
    expect(decideActions(snapshot({ tickets: [blocked(status)] }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'build', message: 'Run the Build step for LOTR-2.' },
    ]);
  });

  test('starts no Feature flag step while a blocker is open', () => {
    const pullRequests = [pullRequest({ state: 'merged', mergedAt: minutesAgo(10), labels: ['risk:medium'] })];

    expect(decideActions(snapshot({ tickets: [blocked('Building')], pullRequests }), now)).toEqual([]);
  });

  test('starts no session to fix the failing gates of its PR while a blocker is open', () => {
    const pullRequests = [pullRequest({ gates: 'failing', labels: ['risk:low'] })];

    expect(decideActions(snapshot({ tickets: [blocked('Building')], pullRequests }), now)).toEqual([]);
  });

  test('starts no session to resolve the conflicts of its PR while a blocker is open', () => {
    const pullRequests = [pullRequest({ labels: ['risk:medium'], hasConflicts: true })];

    expect(decideActions(snapshot({ tickets: [blocked('Building')], pullRequests }), now)).toEqual([]);
  });

  test('never marks a blocked ticket stuck for its earlier Build tries while it waits', () => {
    const sessions = [
      session({ id: 'sesn_1', step: 'build', createdAt: minutesAgo(200) }),
      session({ id: 'sesn_2', step: 'build', createdAt: minutesAgo(100) }),
    ];

    expect(decideActions(snapshot({ tickets: [blocked('Building')], sessions }), now)).toEqual([]);
  });
});

describe('Building, PR with merge conflicts', () => {
  const building = ticket({ status: 'Building' });
  const conflictMessage = 'Run the Build step for LOTR-2. PR #14 has merge conflicts with main: merge main into its branch and resolve them.';

  test.each([[['risk:low']], [['risk:medium']], [['risk:high']], [[]]])(
    'starts a Build session to resolve the conflicts of a PR with the labels %j',
    (labels) => {
      const pullRequests = [pullRequest({ labels, hasConflicts: true })];

      expect(decideActions(snapshot({ tickets: [building], pullRequests }), now)).toEqual([
        { kind: 'start-session', ticket: 'LOTR-2', step: 'build', message: conflictMessage },
      ]);
    },
  );

  test('resolves the conflicts before it fixes the failing gates', () => {
    const pullRequests = [pullRequest({ labels: ['risk:low'], gates: 'failing', hasConflicts: true })];

    expect(decideActions(snapshot({ tickets: [building], pullRequests }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'build', message: conflictMessage },
    ]);
  });

  test('finishes a draft PR with conflicts as a draft first', () => {
    const pullRequests = [pullRequest({ draft: true, hasConflicts: true })];

    expect(decideActions(snapshot({ tickets: [building], pullRequests }), now)).toEqual([
      {
        kind: 'start-session',
        ticket: 'LOTR-2',
        step: 'build',
        message: 'Run the Build step for LOTR-2. The last Build session stopped before PR #14 was ready: finish that PR.',
      },
    ]);
  });

  test('starts nothing while a session runs for the ticket', () => {
    const pullRequests = [pullRequest({ labels: ['risk:medium'], hasConflicts: true })];
    const sessions = [session({ step: 'build', status: 'running', createdAt: minutesAgo(10) })];

    expect(decideActions(snapshot({ tickets: [building], pullRequests, sessions }), now)).toEqual([]);
  });

  test('waits for main to change, without marking the ticket stuck, when two Build sessions already tried', () => {
    const pullRequests = [pullRequest({ labels: ['risk:medium'], hasConflicts: true })];
    const sessions = [
      session({ id: 'sesn_1', step: 'build', createdAt: minutesAgo(200) }),
      session({ id: 'sesn_2', step: 'build', createdAt: minutesAgo(100) }),
    ];

    expect(decideActions(snapshot({ tickets: [building], pullRequests, sessions }), now)).toEqual([]);
  });

  test('tries again to resolve the conflicts once another PR merged into main', () => {
    const pullRequests = [
      pullRequest({ labels: ['risk:medium'], hasConflicts: true }),
      pullRequest({ number: 20, branch: 'lotr-3/books', state: 'merged', mergedAt: minutesAgo(30) }),
    ];
    const sessions = [
      session({ id: 'sesn_1', step: 'build', createdAt: minutesAgo(200) }),
      session({ id: 'sesn_2', step: 'build', createdAt: minutesAgo(100) }),
    ];

    expect(decideActions(snapshot({ tickets: [building], pullRequests, sessions }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'build', message: conflictMessage },
    ]);
  });
});

describe('release steps', () => {
  test('starts the Releaser on a merged ticket', () => {
    const tickets = [ticket({ status: 'Merged' })];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'release-merged', message: 'Run the Merged step for LOTR-2.' },
    ]);
  });

  test('waits for Go for release once the Releaser prepared the release', () => {
    const tickets = [ticket({ status: 'Merged', comments: [agentComment('Releaser', 30, 'Ready for Go for release.')] })];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([]);
  });

  test('moves a silent ticket to On Production once the Releaser commented the Merged step', () => {
    const tickets = [
      ticket({
        status: 'Merged',
        labels: ['work-type:feature', 'silent'],
        comments: [agentComment('Releaser', 10, 'Merged step for LOTR-2. Brief CS and Go for release are skipped.')],
      }),
    ];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([{ kind: 'move-ticket', ticket: 'LOTR-2', to: 'On Production' }]);
  });

  test('starts the Merged step on a silent ticket the Releaser did not comment on yet', () => {
    const tickets = [ticket({ status: 'Merged', labels: ['work-type:feature', 'silent'] })];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'release-merged', message: 'Run the Merged step for LOTR-2.' },
    ]);
  });

  test('never moves an announced ticket to On Production, because a person gives the Go for release', () => {
    const tickets = [
      ticket({
        status: 'Merged',
        comments: [agentComment('Releaser', 10, 'Merged step for LOTR-2.\nReady for Go for release: move the ticket to On Production when users may see it.')],
      }),
    ];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([]);
  });

  test('moves the ticket to Done once the Releaser commented the measure and full release, before any rollout check', () => {
    const comments = [
      agentComment('Releaser', 300, 'Merged step for LOTR-2.'),
      agentComment('Releaser', 200, 'Gradual release started: 10%, 50%, 100%.'),
      agentComment('Releaser', 70, 'Gradual release at 100%.'),
      agentComment('Releaser', 61, 'Measure and Full release: crashes did not change.\nFlag cleanup: characters-list, removal date 2027-01-15.'),
    ];

    expect(decideActions(snapshot({ tickets: [ticket({ status: 'On Production', comments })] }), now)).toEqual([
      { kind: 'move-ticket', ticket: 'LOTR-2', to: 'Done' },
    ]);
  });

  test('moves a ticket without a flag to Done when the Releaser measured it in the session that started the release', () => {
    const comments = [
      agentComment('Releaser', 300, 'Merged step for LOTR-2.'),
      agentComment('Releaser', 6, 'Gradual release started: LOTR-2 has no feature flag.'),
      agentComment('Releaser', 5, 'Measure and Full release: the PR gates passed.'),
    ];

    expect(decideActions(snapshot({ tickets: [ticket({ status: 'On Production', comments })] }), now)).toEqual([
      { kind: 'move-ticket', ticket: 'LOTR-2', to: 'Done' },
    ]);
  });

  test('runs the Merged step first when a person moved the ticket to On Production before it ran', () => {
    const tickets = [ticket({ status: 'On Production', comments: [agentComment('Build lead', 300, 'All PRs of the plan are merged.')] })];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'release-merged', message: 'Run the Merged step for LOTR-2.' },
    ]);
  });

  test('starts the rollout when a person moved the ticket to On Production', () => {
    const tickets = [
      ticket({ status: 'On Production', comments: [agentComment('Releaser', 300, 'Merged step for LOTR-2. Ready for Go for release.')] }),
    ];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'start-rollout', message: 'Start the gradual release for LOTR-2.' },
    ]);
  });

  test('checks the rollout at most once an hour after it started', () => {
    const started = agentComment('Releaser', 120, 'Gradual release started: 10%, 50%, 100%.');
    const recent = [ticket({ status: 'On Production', comments: [started, agentComment('Releaser', 30, 'Gradual release at 10%.')] })];
    const old = [ticket({ status: 'On Production', comments: [started, agentComment('Releaser', 61, 'Gradual release at 10%.')] })];

    expect(decideActions(snapshot({ tickets: recent }), now)).toEqual([]);
    expect(decideActions(snapshot({ tickets: old }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'check-rollout', message: 'Check the gradual release for LOTR-2.' },
    ]);
  });

  test('keeps checking the rollout every hour, because each check comments its progress', () => {
    const comments = [
      agentComment('Releaser', 200, 'Gradual release started: 10%, 50%, 100%.'),
      agentComment('Releaser', 125, 'Gradual release at 10%.'),
      agentComment('Releaser', 61, 'Gradual release at 50%.'),
    ];
    const sessions = [
      session({ id: 'sesn_1', step: 'check-rollout', createdAt: minutesAgo(130) }),
      session({ id: 'sesn_2', step: 'check-rollout', createdAt: minutesAgo(66) }),
    ];

    expect(decideActions(snapshot({ tickets: [ticket({ status: 'On Production', comments })], sessions }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'check-rollout', message: 'Check the gradual release for LOTR-2.' },
    ]);
  });

  test('marks the ticket stuck when two rollout checks in a row ended without a Releaser comment', () => {
    const comments = [agentComment('Releaser', 200, 'Gradual release started: 10%, 50%, 100%.')];
    const sessions = [
      session({ id: 'sesn_1', step: 'check-rollout', createdAt: minutesAgo(130) }),
      session({ id: 'sesn_2', step: 'check-rollout', createdAt: minutesAgo(66) }),
    ];

    expect(decideActions(snapshot({ tickets: [ticket({ status: 'On Production', comments })], sessions }), now)).toEqual([
      { kind: 'mark-stuck', ticket: 'LOTR-2', reason: 'The check-rollout step already ran twice without moving the ticket.' },
    ]);
  });
});

describe('safety', () => {
  test.each(['To Do', 'Done'])('leaves %s tickets alone', (status) => {
    expect(decideActions(snapshot({ tickets: [ticket({ status })] }), now)).toEqual([]);
  });

  test('leaves stuck tickets alone until a person removes the label', () => {
    const tickets = [ticket({ labels: ['agent-stuck'] })];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([]);
  });

  test.each([
    ['Building', 'Build lead', 'All PRs of the plan are merged.'],
    ['Merged', 'Releaser', 'Merged step for LOTR-2.'],
    ['On Production', 'Releaser', 'Measure and Full release: the PR gates passed.'],
  ])('never moves a stuck ticket out of %s', (status, agentName, body) => {
    const tickets = [ticket({ status, labels: ['silent', 'agent-stuck'], comments: [agentComment(agentName, 5, body)] })];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([]);
  });

  test.each([
    ['On Production', 'Releaser', 'Stuck: rollout stopped, because errors on works went from 0 to 12.'],
    ['Merged', 'Releaser', 'Stuck: the smoke run did not pass for LOTR-2.'],
    ['Building', 'Build lead', 'Stuck: which list order does the Product Owner want?'],
  ])('marks a %s ticket stuck when the last comment is the %s saying it is stuck', (status, agentName, body) => {
    const tickets = [ticket({ status, comments: [agentComment(agentName, 2, body)] })];

    expect(decideActions(snapshot({ tickets }), now)).toEqual([
      { kind: 'mark-stuck', ticket: 'LOTR-2', reason: `The ${agentName} is stuck: see its comment above.` },
    ]);
  });

  test.each(['Merged PR #14 (risk:low).', 'Moved to Merged.'])(
    'marks the ticket stuck when a Dispatcher comment "%s" came after the agent stuck comment',
    (dispatcherNote) => {
      const comments = [agentComment('Build lead', 3, 'Stuck: the gates keep failing.'), agentComment('Dispatcher', 2, dispatcherNote)];

      expect(decideActions(snapshot({ tickets: [ticket({ status: 'Building', comments })] }), now)).toEqual([
        { kind: 'mark-stuck', ticket: 'LOTR-2', reason: 'The Build lead is stuck: see its comment above.' },
      ]);
    },
  );

  test('marks the ticket stuck while the agent session that said so still runs', () => {
    const tickets = [ticket({ status: 'On Production', comments: [agentComment('Releaser', 1, 'Stuck: rollout stopped.')] })];
    const sessions = [session({ status: 'running', step: 'check-rollout', createdAt: minutesAgo(4) })];

    expect(decideActions(snapshot({ tickets, sessions }), now)).toEqual([
      { kind: 'mark-stuck', ticket: 'LOTR-2', reason: 'The Releaser is stuck: see its comment above.' },
    ]);
  });

  test.each([
    ['a person answered it', personComment(10, 'Fixed the RUM query, try again.')],
    ['the Dispatcher already marked it', agentComment('Dispatcher', 10, 'Stuck: The Releaser is stuck: see its comment above.')],
    ['another agent commented after it', agentComment('Build lead', 10, 'PR #15 is open for the empty state.')],
  ])('does not mark the ticket stuck again from an agent stuck comment when %s', (_, laterComment) => {
    const stuck = agentComment('Releaser', 20, 'Stuck: the flag home-hero differs from the ticket.');
    const tickets = [ticket({ status: 'Building', comments: [stuck, laterComment] })];

    expect(decideActions(snapshot({ tickets }), now)).not.toContainEqual(expect.objectContaining({ kind: 'mark-stuck' }));
  });

  test('never starts a second session while one runs for the ticket', () => {
    const sessions = [session({ status: 'running', createdAt: minutesAgo(10) })];

    expect(decideActions(snapshot({ sessions }), now)).toEqual([]);
  });

  test('marks a ticket stuck when its session runs longer than 90 minutes', () => {
    const sessions = [session({ status: 'running', step: 'build', createdAt: minutesAgo(91) })];

    expect(decideActions(snapshot({ tickets: [ticket({ status: 'Building' })], sessions }), now)).toEqual([
      { kind: 'mark-stuck', ticket: 'LOTR-2', reason: 'The build session sesn_1 has run for more than 90 minutes.' },
    ]);
  });

  test('marks a ticket stuck when its last session reached its budget', () => {
    const sessions = [session({ step: 'build', costInCents: 503, createdAt: minutesAgo(40) })];

    expect(decideActions(snapshot({ tickets: [ticket({ status: 'Building' })], sessions }), now)).toEqual([
      { kind: 'mark-stuck', ticket: 'LOTR-2', reason: 'The build session sesn_1 reached its $5.00 budget.' },
    ]);
  });

  test('ignores a session that reached its budget before the last person comment', () => {
    const tickets = [ticket({ status: 'Building', comments: [personComment(5, 'Raised the budget, try again.')] })];
    const sessions = [session({ step: 'build', costInCents: 503, createdAt: minutesAgo(40) })];

    expect(decideActions(snapshot({ tickets, sessions }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'build', message: 'Run the Build step for LOTR-2.' },
    ]);
  });

  test('marks a ticket stuck instead of starting the same step a third time', () => {
    const sessions = [
      session({ id: 'sesn_1', step: 'build', createdAt: minutesAgo(200) }),
      session({ id: 'sesn_2', step: 'build', createdAt: minutesAgo(100) }),
    ];

    expect(decideActions(snapshot({ tickets: [ticket({ status: 'Building' })], sessions }), now)).toEqual([
      { kind: 'mark-stuck', ticket: 'LOTR-2', reason: 'The build step already ran twice without moving the ticket.' },
    ]);
  });

  test('gives each PR of the plan its own attempts', () => {
    const flagStepDone = agentComment('Releaser', 110, 'Feature flag step done: characters-list is created and off.');
    const tickets = [ticket({ status: 'Building', comments: [flagStepDone] })];
    const pullRequests = [
      pullRequest({ number: 14, state: 'merged', mergedAt: minutesAgo(120) }),
      pullRequest({ number: 15, branch: 'lotr-2/pr2-detail', state: 'merged', mergedAt: minutesAgo(20) }),
    ];
    const sessions = [
      session({ id: 'sesn_1', step: 'build', createdAt: minutesAgo(200) }),
      session({ id: 'sesn_2', step: 'build', createdAt: minutesAgo(100) }),
    ];

    expect(decideActions(snapshot({ tickets, pullRequests, sessions }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'build', message: 'Run the Build step for LOTR-2.' },
    ]);
  });

  test('gives fresh attempts after a person comments on the ticket', () => {
    const tickets = [ticket({ status: 'Building', comments: [personComment(5, 'Fixed the Expo token, try again.')] })];
    const sessions = [
      session({ id: 'sesn_1', step: 'build', createdAt: minutesAgo(200) }),
      session({ id: 'sesn_2', step: 'build', createdAt: minutesAgo(100) }),
    ];

    expect(decideActions(snapshot({ tickets, sessions }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'build', message: 'Run the Build step for LOTR-2.' },
    ]);
  });

  test('counts Coach attempts only since the last change to the description', () => {
    const tickets = [ticket({ comments: [agentComment('Coach', 120, 'Questions')], descriptionChangedAt: minutesAgo(10) })];
    const sessions = [
      session({ id: 'sesn_1', createdAt: minutesAgo(300) }),
      session({ id: 'sesn_2', createdAt: minutesAgo(130) }),
    ];

    expect(decideActions(snapshot({ tickets, sessions }), now)).toEqual([
      { kind: 'start-session', ticket: 'LOTR-2', step: 'revise-plan', message: 'Run the Revise plan step for LOTR-2.' },
    ]);
  });
});

describe('flag cleanup tasks', () => {
  const measured = agentComment(
    'Releaser',
    30,
    'Measure and Full release: crashes 0, errors 0.\nFlag cleanup: characters-list, removal date 2027-01-31.',
  );
  const loaded = (tickets: ReadonlyArray<Ticket>): Result<ReadonlyArray<Ticket>> => ({ ok: true, value: tickets });
  const cleanupTask = { kind: 'create-cleanup-task', ticket: 'LOTR-2', flagKey: 'characters-list', removalDate: '2027-01-31' };

  test('creates the cleanup task of a Done ticket from the Releaser line', () => {
    const done = ticket({ status: 'Done', comments: [measured] });

    expect(decideCleanupTasks([], loaded([done]))).toEqual([cleanupTask]);
  });

  test('creates the cleanup task of a ticket still in On Production', () => {
    const onProduction = ticket({ status: 'On Production', comments: [measured] });

    expect(decideCleanupTasks([onProduction], loaded([]))).toEqual([cleanupTask]);
  });

  test('uses the latest Releaser line', () => {
    const older = agentComment('Releaser', 90, 'Measure and Full release:\nFlag cleanup: old-key, removal date 2026-12-31.');
    const done = ticket({ status: 'Done', comments: [older, measured] });

    expect(decideCleanupTasks([], loaded([done]))).toEqual([cleanupTask]);
  });

  test('creates nothing once the Dispatcher created the task', () => {
    const created = agentComment(
      'Dispatcher',
      20,
      'Created flag cleanup task LOTR-12: https://your-site.atlassian.net/browse/LOTR-12.',
    );
    const done = ticket({ status: 'Done', comments: [measured, created] });

    expect(decideCleanupTasks([], loaded([done]))).toEqual([]);
  });

  test('still creates the task of a stuck ticket', () => {
    const stuck = ticket({ status: 'On Production', labels: ['agent-stuck'], comments: [measured] });

    expect(decideCleanupTasks([stuck], loaded([]))).toEqual([cleanupTask]);
  });

  test('does not try again while the ticket is stuck because Jira could not create the task', () => {
    const failed = agentComment('Dispatcher', 20, 'Stuck: Jira could not create the flag cleanup task: HTTP 400.');
    const stuck = ticket({ status: 'Done', labels: ['agent-stuck'], comments: [measured, failed] });
    const unstuck = ticket({ status: 'Done', labels: [], comments: [measured, failed] });

    expect(decideCleanupTasks([], loaded([stuck]))).toEqual([]);
    expect(decideCleanupTasks([], loaded([unstuck]))).toEqual([cleanupTask]);
  });

  test('skips the Done tickets when Jira could not list them', () => {
    const onProduction = ticket({ key: 'LOTR-3', status: 'On Production', comments: [measured] });

    expect(decideCleanupTasks([onProduction], { ok: false, error: 'Jira down' })).toEqual([{ ...cleanupTask, ticket: 'LOTR-3' }]);
  });

  test('ignores the line in a comment from someone other than the Releaser', () => {
    const done = ticket({ status: 'Done', comments: [personComment(30, 'Flag cleanup: characters-list, removal date 2027-01-31.')] });

    expect(decideCleanupTasks([], loaded([done]))).toEqual([]);
  });

  test('ignores tickets that are not in On Production or Done', () => {
    const merged = ticket({ status: 'Merged', comments: [measured] });

    expect(decideCleanupTasks([merged], loaded([]))).toEqual([]);
  });

  test('creates nothing for a ticket without a flag', () => {
    const done = ticket({ status: 'Done', comments: [agentComment('Releaser', 30, 'Measure and Full release: no feature flag.')] });

    expect(decideCleanupTasks([], loaded([done]))).toEqual([]);
  });
});

describe('moving to Done', () => {
  test('ignores a Releaser comment that only mentions the measure words', () => {
    const comments = [
      agentComment('Releaser', 120, 'Gradual release started: 50%, 100%.'),
      agentComment('Releaser', 30, 'Gradual release at 100%. Measure and Full release can run at 17:36 UTC.'),
    ];

    expect(decideActions(snapshot({ tickets: [ticket({ status: 'On Production', comments })] }), now)).toEqual([]);
  });
});
