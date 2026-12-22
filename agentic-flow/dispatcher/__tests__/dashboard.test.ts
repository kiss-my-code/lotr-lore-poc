import { renderDashboard } from '../dashboard';
import type { Action, CostSources, Result, Snapshot, Ticket } from '../model';

const now = new Date('2026-12-05T12:00:00Z');

const loaded = <T>(value: T): Result<T> => ({ ok: true, value });

const failed = (error: string): Result<never> => ({ ok: false, error });

const snapshot: Snapshot = {
  tickets: [
    {
      key: 'LOTR-2',
      summary: 'Characters list',
      status: 'Building',
      labels: ['agent-ready'],
      comments: [],
      createdAt: new Date('2026-12-05T08:00:00Z'),
      descriptionChangedAt: undefined,
      statusChanges: [],
      blockedBy: [],
    },
    {
      key: 'LOTR-3',
      summary: 'Books and screen',
      status: 'Peer review',
      labels: ['agent-stuck'],
      comments: [
        {
          author: 'agent',
          agentName: 'Dispatcher',
          body: '[Dispatcher] Stuck: The revise-plan step already ran twice without moving the ticket.',
          createdAt: new Date('2026-12-05T11:00:00Z'),
        },
      ],
      createdAt: new Date('2026-12-05T08:00:00Z'),
      descriptionChangedAt: undefined,
      statusChanges: [],
      blockedBy: [],
    },
  ],
  pullRequests: [
    {
      number: 14,
      branch: 'lotr-2/characters-list',
      state: 'open',
      mergedAt: undefined,
      draft: false,
      labels: ['risk:low'],
      gates: 'pending',
      hasConflicts: false,
      url: 'https://github.com/kiss-my-code/lotr-lore-poc/pull/14',
    },
  ],
  sessions: [
    {
      id: 'sesn_1',
      ticket: 'LOTR-2',
      step: 'build',
      status: 'running',
      createdAt: new Date('2026-12-05T11:48:00Z'),
      costInCents: 812,
      budgetInCents: 500,
    },
    {
      id: 'sesn_0',
      ticket: 'LOTR-2',
      step: 'revise-plan',
      status: 'idle',
      createdAt: new Date('2026-12-05T09:00:00Z'),
      costInCents: 45,
      budgetInCents: 100,
    },
    {
      id: 'sesn_2',
      ticket: 'LOTR-1',
      step: 'revise-plan',
      status: 'idle',
      createdAt: new Date('2026-12-01T09:00:00Z'),
      costInCents: 30,
      budgetInCents: 100,
    },
    {
      id: 'sesn_3',
      ticket: 'LOTR-9',
      step: 'build',
      status: 'idle',
      createdAt: new Date('2026-11-01T09:00:00Z'),
      costInCents: 500,
      budgetInCents: 600,
    },
  ],
  mainGates: 'passing',
};

const doneTicket: Ticket = {
  key: 'LOTR-1',
  summary: 'Movies list',
  status: 'Done',
  labels: [],
  comments: [],
  createdAt: new Date('2026-12-01T08:00:00Z'),
  descriptionChangedAt: undefined,
  statusChanges: [],
  blockedBy: [],
};

const costSources: CostSources = {
  recentlyDone: loaded([doneTicket]),
  actionsJobs: loaded([
    {
      branch: 'lotr-2/characters-list',
      startedAt: new Date('2026-12-05T10:00:00Z'),
      completedAt: new Date('2026-12-05T10:01:01Z'),
    },
    {
      branch: 'lotr-2/characters-list',
      startedAt: new Date('2026-12-05T10:00:00Z'),
      completedAt: new Date('2026-12-05T10:00:30Z'),
    },
    {
      branch: 'lotr-1/movies-list',
      startedAt: new Date('2026-12-01T10:00:00Z'),
      completedAt: new Date('2026-12-01T10:00:20Z'),
    },
  ]),
  simulatorSessions: loaded([
    { ticket: 'LOTR-2', startedAt: new Date('2026-12-05T10:00:00Z'), finishedAt: new Date('2026-12-05T10:08:30Z') },
  ]),
  easBuilds: loaded([
    { ticket: 'LOTR-2', platform: 'IOS', status: 'FINISHED' },
    { ticket: 'LOTR-1', platform: 'ANDROID', status: 'ERRORED' },
    { ticket: 'LOTR-1', platform: 'IOS', status: 'CANCELED' },
  ]),
  maestroJobs: loaded([]),
};

const actions: ReadonlyArray<Action> = [{ kind: 'move-ticket', ticket: 'LOTR-4', to: 'Building' }];

test('lists each ticket under its status with its PR, running session and cost breakdown', () => {
  const dashboard = renderDashboard(snapshot, costSources, actions, now);

  expect(dashboard).toContain('## Building');
  expect(dashboard).toContain(
    '- [LOTR-2](https://your-site.atlassian.net/browse/LOTR-2) Characters list: PR [#14](https://github.com/kiss-my-code/lotr-lore-poc/pull/14) (gates pending, risk:low), build session running for 12 min, Agents $8.57, GitHub Actions $0.02, Expo Simulator $0.85 (8.5 min), EAS builds $2.00, Expo Workflows $0.00, Datadog < $0.01 = $11.44',
  );
});

test('shows the lead time from Peer review, before the cost', () => {
  const [building, ...others] = snapshot.tickets;
  const statusChanges = [
    { to: 'Peer review', at: new Date('2026-12-05T09:00:00Z') },
    { to: 'Building', at: new Date('2026-12-05T09:20:00Z') },
  ];
  const tickets = building === undefined ? others : [{ ...building, statusChanges }, ...others];

  expect(renderDashboard({ ...snapshot, tickets }, costSources, actions, now)).toContain(
    'build session running for 12 min, lead time 3 h so far (Peer review 20 min, Building 2 h 40 min), Agents $8.57',
  );
});

test('shows the cost breakdown of a ticket that has no cost yet', () => {
  expect(renderDashboard(snapshot, costSources, actions, now)).toContain(
    '- [LOTR-3](https://your-site.atlassian.net/browse/LOTR-3) Books and screen: Agents $0.00, GitHub Actions $0.00, Expo Simulator $0.00 (0.0 min), EAS builds $0.00, Expo Workflows $0.00, Datadog < $0.01 = $0.00',
  );
});

test('lists the tickets done in the last 14 days with their cost, after the status sections', () => {
  const dashboard = renderDashboard(snapshot, costSources, actions, now);

  expect(dashboard.indexOf('## Peer review')).toBeLessThan(dashboard.indexOf('## Recently done'));
  expect(dashboard.indexOf('## Recently done')).toBeLessThan(dashboard.indexOf('## This run'));
  expect(dashboard).toContain(
    [
      '## Recently done',
      '',
      '- [LOTR-1](https://your-site.atlassian.net/browse/LOTR-1) Movies list: Agents $0.30, GitHub Actions < $0.01, Expo Simulator $0.00 (0.0 min), EAS builds $1.00, Expo Workflows $0.00, Datadog < $0.01 = $1.31',
      '',
    ].join('\n'),
  );
});

test('says when no ticket was done in the last 14 days', () => {
  expect(renderDashboard(snapshot, { ...costSources, recentlyDone: loaded([]) }, actions, now)).toContain(
    '- No ticket in Done changed in the last 14 days.',
  );
});

test('says when the tickets done in the last 14 days could not be loaded', () => {
  expect(renderDashboard(snapshot, { ...costSources, recentlyDone: failed('Jira down') }, actions, now)).toContain(
    ['## Recently done', '', '- Could not load the tickets done in the last 14 days from Jira.', ''].join('\n'),
  );
});

test('shows unavailable for the part whose source failed, and names the failed source under Cost', () => {
  const dashboard = renderDashboard(
    snapshot,
    { ...costSources, easBuilds: failed('The EAS builds query failed: Unauthorized') },
    actions,
    now,
  );

  expect(dashboard).toContain(
    'build session running for 12 min, Agents $8.57, GitHub Actions $0.02, Expo Simulator $0.85 (8.5 min), EAS builds unavailable, Expo Workflows $0.00, Datadog < $0.01 = $9.44 + unavailable parts',
  );
  expect(dashboard).toContain(
    '- All listed tickets: Agents $8.87, GitHub Actions $0.02, Expo Simulator $0.85 (8.5 min), EAS builds unavailable, Expo Workflows $0.00, Datadog < $0.01 = $9.74 + unavailable parts',
  );
  expect(dashboard).toContain('- Failed cost sources in this run: EAS builds (The EAS builds query failed: Unauthorized).');
});

test('names no failed cost source when every source loaded', () => {
  expect(renderDashboard(snapshot, costSources, actions, now)).not.toContain('Failed cost sources');
});

test('adds up each part of the cost across the listed tickets only', () => {
  expect(renderDashboard(snapshot, costSources, actions, now)).toContain(
    [
      '## Cost',
      '',
      '- All listed tickets: Agents $8.87, GitHub Actions $0.02, Expo Simulator $0.85 (8.5 min), EAS builds $3.00, Expo Workflows $0.00, Datadog < $0.01 = $12.74',
    ].join('\n'),
  );
});

test('lists stuck tickets with the reason first', () => {
  const dashboard = renderDashboard(snapshot, costSources, actions, now);

  expect(dashboard.indexOf('## Stuck')).toBeLessThan(dashboard.indexOf('## Peer review'));
  expect(dashboard).toContain(
    '- [LOTR-3](https://your-site.atlassian.net/browse/LOTR-3) Books and screen: The revise-plan step already ran twice without moving the ticket.',
  );
});

test('says what this run did and when', () => {
  const dashboard = renderDashboard(snapshot, costSources, actions, now);

  expect(dashboard).toContain('Updated 2026-12-05 12:00 UTC');
  expect(dashboard).toContain('- Moved LOTR-4 to Building.');
});

test('says when a run did nothing', () => {
  expect(renderDashboard(snapshot, costSources, [], now)).toContain('- Nothing to do.');
});

test('lists what waits for a person: low and medium risk PR reviews, and Go for release', () => {
  const waiting: Snapshot = {
    ...snapshot,
    tickets: [
      ...snapshot.tickets,
      {
        key: 'LOTR-5',
        summary: 'Movies list',
        status: 'Building',
        labels: [],
        comments: [],
        createdAt: new Date('2026-12-05T08:00:00Z'),
        descriptionChangedAt: undefined,
        statusChanges: [],
        blockedBy: [],
      },
      {
        key: 'LOTR-6',
        summary: 'Shows list',
        status: 'Merged',
        labels: [],
        comments: [
          {
            author: 'agent',
            agentName: 'Releaser',
            body: '[Releaser] Store review passed. Ready for Go for release: move the ticket to On Production when users may see it.',
            createdAt: new Date('2026-12-05T10:00:00Z'),
          },
        ],
        createdAt: new Date('2026-12-05T08:00:00Z'),
        descriptionChangedAt: undefined,
        statusChanges: [],
        blockedBy: [],
      },
    ],
    pullRequests: [
      ...snapshot.pullRequests,
      {
        number: 15,
        branch: 'lotr-5/movies-list',
        state: 'open',
        mergedAt: undefined,
        draft: false,
        labels: ['risk:medium'],
        gates: 'passing',
        hasConflicts: false,
        url: 'https://github.com/kiss-my-code/lotr-lore-poc/pull/15',
      },
    ],
  };

  const dashboard = renderDashboard(waiting, costSources, [], now);

  expect(dashboard.indexOf('## Waiting for a person')).toBeLessThan(dashboard.indexOf('## Peer review'));
  expect(dashboard).toContain(
    '- Review and merge PR [#15](https://github.com/kiss-my-code/lotr-lore-poc/pull/15) (risk:medium) for [LOTR-5](https://your-site.atlassian.net/browse/LOTR-5) Movies list.',
  );
  expect(dashboard).toContain(
    '- Go for release: move [LOTR-6](https://your-site.atlassian.net/browse/LOTR-6) Shows list to On Production when users may see it.',
  );
  expect(dashboard).toContain(
    '- Review and merge PR [#14](https://github.com/kiss-my-code/lotr-lore-poc/pull/14) (risk:low) for [LOTR-2](https://your-site.atlassian.net/browse/LOTR-2) Characters list.',
  );
});

test('lists a ticket whose Coach questions wait for a change to the description', () => {
  const questions: Snapshot = {
    ...snapshot,
    tickets: [
      {
        key: 'LOTR-7',
        summary: 'Quiz',
        status: 'Peer review',
        labels: [],
        comments: [
          {
            author: 'agent',
            agentName: 'Coach',
            body: '[Coach] Questions before Build:\n1. Which variants?',
            createdAt: new Date('2026-12-05T10:00:00Z'),
          },
        ],
        createdAt: new Date('2026-12-05T08:00:00Z'),
        descriptionChangedAt: new Date('2026-12-05T09:00:00Z'),
        statusChanges: [],
        blockedBy: [],
      },
    ],
  };

  expect(renderDashboard(questions, costSources, [], now)).toContain(
    "- Answer the Coach's questions in the description of [LOTR-7](https://your-site.atlassian.net/browse/LOTR-7) Quiz.",
  );
});

test('shows a Building ticket that waits for its open blockers next to it, not as waiting for a person', () => {
  const blocked: Snapshot = {
    ...snapshot,
    tickets: [
      {
        key: 'LOTR-5',
        summary: 'Movies list',
        status: 'Building',
        labels: [],
        comments: [],
        createdAt: new Date('2026-12-05T08:00:00Z'),
        descriptionChangedAt: undefined,
        statusChanges: [],
        blockedBy: [
          { key: 'LOTR-1', status: 'Done' },
          { key: 'LOTR-6', status: 'Building' },
          { key: 'LOTR-7', status: 'To Do' },
        ],
      },
    ],
  };

  const dashboard = renderDashboard(blocked, costSources, [], now);

  expect(dashboard).toContain(
    '- [LOTR-5](https://your-site.atlassian.net/browse/LOTR-5) Movies list: waits for LOTR-6 (Building) and LOTR-7 (To Do), Agents $0.00,',
  );
  expect(dashboard).toContain(['## Waiting for a person', '', '- Nobody needs to act.'].join('\n'));
});

test('shows no wait for a ticket whose blockers are all done', () => {
  const unblocked: Snapshot = {
    ...snapshot,
    tickets: [
      {
        key: 'LOTR-5',
        summary: 'Movies list',
        status: 'Building',
        labels: [],
        comments: [],
        createdAt: new Date('2026-12-05T08:00:00Z'),
        descriptionChangedAt: undefined,
        statusChanges: [],
        blockedBy: [{ key: 'LOTR-1', status: 'Merged' }],
      },
    ],
  };

  expect(renderDashboard(unblocked, costSources, [], now)).not.toContain('waits for');
});

test('asks a person to fix main first when its PR gates fail', () => {
  const dashboard = renderDashboard({ ...snapshot, mainGates: 'failing' }, costSources, actions, now);

  expect(dashboard).toContain(
    '## Waiting for a person\n\n- Fix `main`: its PR gates fail on the last finished run.',
  );
});

test('says when nobody needs to act', () => {
  expect(renderDashboard({ ...snapshot, pullRequests: [] }, costSources, [], now)).toContain('- Nobody needs to act.');
});

test('lists the flag cleanup task it creates in this run', () => {
  const cleanup: Action = { kind: 'create-cleanup-task', ticket: 'LOTR-1', flagKey: 'movies-list', removalDate: '2027-01-31' };

  expect(renderDashboard(snapshot, costSources, [cleanup], now)).toContain(
    '- Created the task to remove the feature flag movies-list of LOTR-1, due 2027-01-31.',
  );
});
