import {
  actionsJobMinutes,
  branchesOfTickets,
  costsByTicket,
  easBuildCents,
  failedCostSources,
  formatCostBreakdown,
  formatDollars,
  maestroJobCents,
  simulatorSessionMinutes,
  unavailableParts,
} from '../cost';
import type { ActionsJob, CostSources, EasBuild, MaestroJob, PullRequest, Result, Session } from '../model';

const at = (time: string) => new Date(`2026-12-05T${time}Z`);

const job = (branch: string, startedAt: string, completedAt: string): ActionsJob => ({
  branch,
  startedAt: at(startedAt),
  completedAt: at(completedAt),
});

const session = (ticket: string, costInCents: number): Session => ({
  id: `sesn_${ticket}`,
  ticket,
  step: 'build',
  status: 'idle',
  createdAt: at('10:00:00'),
  costInCents,
  budgetInCents: 600,
});

const loaded = <T>(value: T): Result<T> => ({ ok: true, value });

const failed = (error: string): Result<never> => ({ ok: false, error });

const allLoaded: CostSources = {
  recentlyDone: loaded([]),
  actionsJobs: loaded([]),
  simulatorSessions: loaded([]),
  easBuilds: loaded([]),
  maestroJobs: loaded([]),
};

const breakdown = {
  agentsCents: 857,
  actionsCents: 1.8,
  simulatorMinutes: 8.5,
  simulatorCents: 85,
  easBuildsCents: 200,
  workflowsCents: 7,
};

const pullRequest = (number: number, branch: string): PullRequest => ({
  number,
  branch,
  state: 'merged',
  mergedAt: at('11:00:00'),
  draft: false,
  labels: [],
  gates: 'pending',
  hasConflicts: false,
  url: `https://github.com/kiss-my-code/lotr-lore-poc/pull/${number}`,
});

describe('formatDollars', () => {
  test.each([
    [0, '$0.00'],
    [0.01, '< $0.01'],
    [0.99, '< $0.01'],
    [1, '$0.01'],
    [1143.8, '$11.44'],
  ])('shows %p cents as %s', (cents, expected) => {
    expect(formatDollars(cents)).toBe(expected);
  });
});

describe('actionsJobMinutes', () => {
  test.each([
    ['10:00:00', 0],
    ['10:00:01', 1],
    ['10:01:00', 1],
    ['10:01:01', 2],
    ['10:12:30', 13],
  ])('bills a job that ended at %s, after starting at 10:00:00, as %p minutes', (completedAt, minutes) => {
    expect(actionsJobMinutes(job('lotr-2/a', '10:00:00', completedAt))).toBe(minutes);
  });
});

test('counts the exact simulator minutes, not rounded', () => {
  expect(simulatorSessionMinutes({ ticket: 'LOTR-2', startedAt: at('10:00:00'), finishedAt: at('10:08:30') })).toBe(8.5);
});

describe('easBuildCents', () => {
  const build = (platform: EasBuild['platform'], status: string): EasBuild => ({ ticket: 'LOTR-2', platform, status });

  test.each([
    ['IOS', 'FINISHED', 200],
    ['ANDROID', 'FINISHED', 100],
    ['IOS', 'ERRORED', 200],
    ['ANDROID', 'ERRORED', 100],
    ['IOS', 'CANCELED', 0],
    ['IOS', 'IN_PROGRESS', 0],
    ['ANDROID', 'IN_QUEUE', 0],
  ] satisfies ReadonlyArray<[EasBuild['platform'], string, number]>)('bills a %s build that is %s %p cents', (platform, status, cents) => {
    expect(easBuildCents(build(platform, status))).toBe(cents);
  });
});

test('bills a Maestro job 5 cents, plus 1.8 cents per minute of the job', () => {
  expect(maestroJobCents({ ticket: 'LOTR-2', startedAt: at('10:00:00'), endedAt: at('10:01:06') })).toBeCloseTo(6.98);
});

test('writes the breakdown in a fixed order, with Datadog outside the total', () => {
  expect(formatCostBreakdown(breakdown, new Set())).toBe(
    'Agents $8.57, GitHub Actions $0.02, Expo Simulator $0.85 (8.5 min), EAS builds $2.00, Expo Workflows $0.07, Datadog < $0.01 = $11.51',
  );
});

test('writes unavailable instead of the amount of each part whose source failed, and says the total misses them', () => {
  expect(formatCostBreakdown({ ...breakdown, actionsCents: 0, simulatorMinutes: 0, simulatorCents: 0 }, new Set(['actions', 'simulator']))).toBe(
    'Agents $8.57, GitHub Actions unavailable, Expo Simulator unavailable, EAS builds $2.00, Expo Workflows $0.07, Datadog < $0.01 = $10.64 + unavailable parts',
  );
  expect(formatCostBreakdown({ ...breakdown, easBuildsCents: 0 }, new Set(['easBuilds']))).toBe(
    'Agents $8.57, GitHub Actions $0.02, Expo Simulator $0.85 (8.5 min), EAS builds unavailable, Expo Workflows $0.07, Datadog < $0.01 = $9.51 + unavailable parts',
  );
});

test('names the cost parts whose source failed', () => {
  expect(unavailableParts(allLoaded)).toEqual(new Set());
  expect(
    unavailableParts({
      ...allLoaded,
      recentlyDone: failed('Jira down'),
      actionsJobs: failed('GitHub down'),
      easBuilds: failed('Expo down'),
      maestroJobs: failed('Expo down'),
    }),
  ).toEqual(new Set(['actions', 'easBuilds', 'workflows']));
});

test('lists the failed cost sources with a short error on one line', () => {
  const longError = `GET https://api.github.com/repos/kiss-my-code/lotr-lore-poc/actions/runs failed with HTTP 502:\n${'<html>'.repeat(40)}`;

  const failures = failedCostSources({
    recentlyDone: failed('POST https://api.atlassian.com failed with HTTP 503: down'),
    actionsJobs: failed(longError),
    simulatorSessions: loaded([]),
    easBuilds: failed('The EAS builds query failed: Unauthorized'),
    maestroJobs: loaded([]),
  });

  expect(failures).toEqual([
    { source: 'Jira Recently done', error: 'POST https://api.atlassian.com failed with HTTP 503: down' },
    { source: 'GitHub Actions', error: expect.stringMatching(/^GET https:\/\/api\.github\.com\S+ failed with HTTP 502: <html>.*\.\.\.$/) },
    { source: 'EAS builds', error: 'The EAS builds query failed: Unauthorized' },
  ]);
  expect(failures[1]?.error).toHaveLength(120);
  expect(failedCostSources(allLoaded)).toEqual([]);
});

test('adds up every part of each ticket, keeping fractional cents', () => {
  const costs = costsByTicket([session('LOTR-2', 812), session('LOTR-2', 45), session('LOTR-3', 10)], {
    ...allLoaded,
    actionsJobs: loaded([job('lotr-2/a', '10:00:00', '10:01:01'), job('lotr-2/b', '10:00:00', '10:00:30')]),
    simulatorSessions: loaded([{ ticket: 'LOTR-2', startedAt: at('10:00:00'), finishedAt: at('10:08:30') }]),
    easBuilds: loaded([
      { ticket: 'LOTR-2', platform: 'IOS', status: 'FINISHED' } satisfies EasBuild,
      { ticket: 'LOTR-2', platform: 'ANDROID', status: 'CANCELED' } satisfies EasBuild,
    ]),
    maestroJobs: loaded([{ ticket: 'LOTR-2', startedAt: at('10:00:00'), endedAt: at('10:01:06') } satisfies MaestroJob]),
  });

  expect(costs.get('LOTR-2')).toEqual({
    agentsCents: 857,
    actionsCents: expect.closeTo(1.8),
    simulatorMinutes: 8.5,
    simulatorCents: 85,
    easBuildsCents: 200,
    workflowsCents: expect.closeTo(6.98),
  });
  expect(costs.get('LOTR-3')).toEqual({
    agentsCents: 10,
    actionsCents: 0,
    simulatorMinutes: 0,
    simulatorCents: 0,
    easBuildsCents: 0,
    workflowsCents: 0,
  });
});

test('adds up the parts that loaded when a source failed', () => {
  const costs = costsByTicket([session('LOTR-2', 812)], {
    ...allLoaded,
    actionsJobs: failed('GitHub down'),
    easBuilds: loaded([{ ticket: 'LOTR-2', platform: 'IOS', status: 'FINISHED' } satisfies EasBuild]),
  });

  expect(costs.get('LOTR-2')).toMatchObject({ agentsCents: 812, easBuildsCents: 200 });
});

test('reads the Actions runs of each branch once, only for the listed tickets', () => {
  const pullRequests = [
    pullRequest(14, 'lotr-2/characters-list'),
    pullRequest(15, 'lotr-2/characters-list'),
    pullRequest(16, 'lotr-20/quiz'),
    pullRequest(17, 'lotr-3/books'),
  ];

  expect(branchesOfTickets(pullRequests, ['LOTR-2', 'LOTR-3'])).toEqual(['lotr-2/characters-list', 'lotr-3/books']);
});
