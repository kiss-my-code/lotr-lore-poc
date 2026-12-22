import { toSession } from '../anthropic';
import { toEasBuild, toSimulatorSession } from '../expo';
import { toActionsJob, toGatesState, toMainGatesState, toPullRequest } from '../github';
import { toTicket } from '../jira';

test('reads a Jira issue, with agent comments told apart by their marker, the last description change and the status changes in order', () => {
  const ticket = toTicket({
    key: 'LOTR-2',
    fields: {
      summary: 'Characters list',
      status: { name: 'Peer review' },
      labels: ['agent-ready'],
      created: '2026-12-05T08:00:00.000+0000',
      comment: {
        comments: [
          { body: '[Coach] Plan ready for Build.', created: '2026-12-05T09:00:00.000+0000' },
          { body: 'Looks good to me.', created: '2026-12-05T10:00:00.000+0000' },
        ],
      },
      issuelinks: [],
    },
    changelog: {
      histories: [
        { created: '2026-12-05T11:00:00.000+0000', items: [{ field: 'labels', toString: null }] },
        { created: '2026-12-05T10:45:00.000+0000', items: [{ field: 'status', toString: 'Building' }] },
        { created: '2026-12-05T10:30:00.000+0000', items: [{ field: 'description', toString: null }] },
        { created: '2026-12-05T09:30:00.000+0000', items: [{ field: 'description', toString: null }] },
        { created: '2026-12-05T08:10:00.000+0000', items: [{ field: 'status', toString: 'Peer review' }] },
      ],
    },
  });

  expect(ticket).toEqual({
    key: 'LOTR-2',
    summary: 'Characters list',
    status: 'Peer review',
    labels: ['agent-ready'],
    createdAt: new Date('2026-12-05T08:00:00Z'),
    descriptionChangedAt: new Date('2026-12-05T10:30:00Z'),
    blockedBy: [],
    statusChanges: [
      { to: 'Peer review', at: new Date('2026-12-05T08:10:00Z') },
      { to: 'Building', at: new Date('2026-12-05T10:45:00Z') },
    ],
    comments: [
      {
        author: 'agent',
        agentName: 'Coach',
        body: '[Coach] Plan ready for Build.',
        createdAt: new Date('2026-12-05T09:00:00Z'),
      },
      { author: 'person', agentName: undefined, body: 'Looks good to me.', createdAt: new Date('2026-12-05T10:00:00Z') },
    ],
  });
});

test('reads no status changes when Jira returned only part of the changelog, so the lead time is never wrong', () => {
  const ticket = toTicket({
    key: 'LOTR-2',
    fields: {
      summary: 'Characters list',
      status: { name: 'Building' },
      labels: [],
      created: '2026-12-05T08:00:00.000+0000',
      comment: { comments: [] },
      issuelinks: [],
    },
    changelog: {
      total: 120,
      histories: [{ created: '2026-12-05T10:45:00.000+0000', items: [{ field: 'status', toString: 'Building' }] }],
    },
  });

  expect(ticket.statusChanges).toEqual([]);
});

test('reads the tickets that block a Jira issue from its "is blocked by" links, with their status', () => {
  const linked = (key: string, status: string) => ({ key, fields: { status: { name: status } } });
  const ticket = toTicket({
    key: 'LOTR-3',
    fields: {
      summary: 'Books and screen',
      status: { name: 'Building' },
      labels: [],
      created: '2026-12-05T08:00:00.000+0000',
      comment: { comments: [] },
      issuelinks: [
        { type: { name: 'Blocks' }, inwardIssue: linked('LOTR-6', 'Building') },
        { type: { name: 'Blocks' }, outwardIssue: linked('LOTR-9', 'To Do') },
        { type: { name: 'Relates' }, inwardIssue: linked('LOTR-7', 'To Do') },
        { type: { name: 'Blocks' }, inwardIssue: linked('LOTR-1', 'Done') },
      ],
    },
  });

  expect(ticket.blockedBy).toEqual([
    { key: 'LOTR-6', status: 'Building' },
    { key: 'LOTR-1', status: 'Done' },
  ]);
});

test('reads a GitHub PR as merged, open or closed', () => {
  const base = {
    number: 14,
    head: { ref: 'lotr-2/characters-list', sha: 'abc' },
    draft: false,
    labels: [{ name: 'risk:low' }],
    html_url: 'https://github.com/kiss-my-code/lotr-lore-poc/pull/14',
  };

  expect(toPullRequest({ ...base, state: 'closed', merged_at: '2026-12-05T10:00:00Z' }, 'passing', undefined).state).toBe('merged');
  expect(toPullRequest({ ...base, state: 'closed', merged_at: null }, 'passing', undefined).state).toBe('closed');
  expect(toPullRequest({ ...base, state: 'closed', merged_at: '2026-12-05T10:00:00Z' }, 'passing', undefined).mergedAt).toEqual(
    new Date('2026-12-05T10:00:00Z'),
  );
  expect(toPullRequest({ ...base, state: 'open', merged_at: null }, 'failing', 'clean')).toEqual({
    number: 14,
    branch: 'lotr-2/characters-list',
    state: 'open',
    mergedAt: undefined,
    draft: false,
    labels: ['risk:low'],
    gates: 'failing',
    hasConflicts: false,
    url: 'https://github.com/kiss-my-code/lotr-lore-poc/pull/14',
  });
});

test('reads a GitHub PR as having conflicts only when GitHub says its merge state is dirty', () => {
  const open = {
    number: 14,
    state: 'open' as const,
    merged_at: null,
    head: { ref: 'lotr-2/characters-list', sha: 'abc' },
    draft: false,
    labels: [],
    html_url: 'https://github.com/kiss-my-code/lotr-lore-poc/pull/14',
  };

  expect(toPullRequest(open, 'passing', 'dirty').hasConflicts).toBe(true);
  expect(toPullRequest(open, 'passing', 'unknown').hasConflicts).toBe(false);
  expect(toPullRequest(open, 'passing', 'clean').hasConflicts).toBe(false);
  expect(toPullRequest(open, 'passing', undefined).hasConflicts).toBe(false);
});

test('reads the PR gates from the latest PR gates run', () => {
  expect(toGatesState([])).toBe('pending');
  expect(toGatesState([{ name: 'PR gates', status: 'in_progress', conclusion: null }])).toBe('pending');
  expect(toGatesState([{ name: 'PR gates', status: 'completed', conclusion: 'success' }])).toBe('passing');
  expect(toGatesState([{ name: 'PR gates', status: 'completed', conclusion: 'failure' }])).toBe('failing');
  expect(toGatesState([{ name: 'Other', status: 'completed', conclusion: 'failure' }])).toBe('pending');
});

test('reads a session started by the Dispatcher, and skips other sessions', () => {
  expect(
    toSession({
      id: 'sesn_1',
      status: 'running',
      created_at: '2026-12-05T11:00:00Z',
      metadata: { ticket: 'LOTR-2', step: 'build' },
      usage: { list_cost: { amount: '812' } },
      budget: { max_list_cost: { amount: '2500' } },
    }),
  ).toEqual({
    id: 'sesn_1',
    ticket: 'LOTR-2',
    step: 'build',
    status: 'running',
    createdAt: new Date('2026-12-05T11:00:00Z'),
    costInCents: 812,
    budgetInCents: 2500,
  });
  expect(toSession({ id: 'sesn_2', status: 'idle', created_at: '2026-12-05T11:00:00Z', metadata: {} })).toBeUndefined();
});

test('reads a session started without a budget', () => {
  expect(
    toSession({ id: 'sesn_3', status: 'idle', created_at: '2026-12-05T11:00:00Z', metadata: { ticket: 'LOTR-1', step: 'revise-plan' } }),
  ).toMatchObject({ budgetInCents: undefined });
});

test('reads an Actions job only when it has both a start and an end time', () => {
  expect(
    toActionsJob('lotr-2/characters-list', { started_at: '2026-12-05T10:00:00Z', completed_at: '2026-12-05T10:03:10Z' }),
  ).toEqual({
    branch: 'lotr-2/characters-list',
    startedAt: new Date('2026-12-05T10:00:00Z'),
    completedAt: new Date('2026-12-05T10:03:10Z'),
  });
  expect(toActionsJob('lotr-2/characters-list', { started_at: '2026-12-05T10:00:00Z', completed_at: null })).toBeUndefined();
  expect(toActionsJob('lotr-2/characters-list', { started_at: null, completed_at: null })).toBeUndefined();
});

test('reads a finished simulator session whose name has the exact ticket key', () => {
  const times = { startedAt: '2026-12-05T10:00:00Z', finishedAt: '2026-12-05T10:08:30Z' };

  expect(toSimulatorSession({ name: 'LOTR-2 characters demo', ...times }, 'LOTR-2')).toEqual({
    ticket: 'LOTR-2',
    startedAt: new Date('2026-12-05T10:00:00Z'),
    finishedAt: new Date('2026-12-05T10:08:30Z'),
  });
  expect(toSimulatorSession({ name: 'qa-LOTR-2', ...times }, 'LOTR-2')).toMatchObject({ ticket: 'LOTR-2' });
  expect(toSimulatorSession({ name: 'LOTR-20 quiz demo', ...times }, 'LOTR-2')).toBeUndefined();
  expect(toSimulatorSession({ name: 'LOTR-2', startedAt: times.startedAt, finishedAt: null }, 'LOTR-2')).toBeUndefined();
});

test('reads an EAS build for the ticket key in its message', () => {
  expect(toEasBuild({ id: 'b1', platform: 'IOS', status: 'FINISHED', message: 'LOTR-20: add expo-image' })).toEqual({
    ticket: 'LOTR-20',
    platform: 'IOS',
    status: 'FINISHED',
  });
  expect(toEasBuild({ id: 'b2', platform: 'ANDROID', status: 'FINISHED', message: 'Rebuild the dev client' })).toBeUndefined();
  expect(toEasBuild({ id: 'b3', platform: 'IOS', status: 'FINISHED', message: null })).toBeUndefined();
});

describe('the PR gates on main', () => {
  const run = (status: string, conclusion: string | null) => ({ name: 'PR gates', status, conclusion });

  test('fail when the last finished run failed, even while a newer run is still in progress', () => {
    expect(toMainGatesState([run('in_progress', null), run('completed', 'failure'), run('completed', 'success')])).toBe('failing');
  });

  test('ignore cancelled and skipped runs, and use the last run that finished', () => {
    expect(toMainGatesState([run('completed', 'cancelled'), run('completed', 'skipped'), run('completed', 'success')])).toBe('passing');
  });

  test('are pending before the first run on main finishes', () => {
    expect(toMainGatesState([run('queued', null)])).toBe('pending');
  });
});
