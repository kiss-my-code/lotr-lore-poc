import { renderDashboard } from '../dashboard';
import { decideActions } from '../decide';
import type { Ticket } from '../model';
import { readSnapshot, type Readers } from '../snapshot';

const now = new Date('2026-12-05T12:00:00Z');

const ticket = (key: string, status: string): Ticket => ({
  key,
  summary: `Ticket ${key}`,
  status,
  labels: [],
  comments: [],
  createdAt: new Date('2026-12-05T08:00:00Z'),
  descriptionChangedAt: undefined,
  statusChanges: [],
  blockedBy: [],
});

const readers = (overrides: Partial<Readers> = {}): Readers => ({
  listActiveTickets: async () => [ticket('LOTR-2', 'Building')],
  listRecentlyDoneTickets: async () => [ticket('LOTR-1', 'Done')],
  readMainGates: async () => 'passing',
  listPullRequests: async () => [
    {
      number: 14,
      branch: 'lotr-1/movies-list',
      state: 'merged',
      mergedAt: new Date('2026-12-04T10:00:00Z'),
      draft: false,
      labels: ['risk:low'],
      gates: 'pending',
      hasConflicts: false,
      url: 'https://github.com/kiss-my-code/lotr-lore-poc/pull/14',
    },
  ],
  listSessions: async () => [],
  listActionsJobs: async (branches) =>
    branches.map((branch) => ({
      branch,
      startedAt: new Date('2026-12-04T10:00:00Z'),
      completedAt: new Date('2026-12-04T10:02:00Z'),
    })),
  listSimulatorSessions: async (tickets) =>
    tickets.map((key) => ({ ticket: key, startedAt: new Date('2026-12-04T10:00:00Z'), finishedAt: new Date('2026-12-04T10:05:00Z') })),
  listEasBuilds: async () => [{ ticket: 'LOTR-2', platform: 'IOS', status: 'FINISHED' }],
  listMaestroJobs: async () => [],
  ...overrides,
});

const fail = (message: string) => async (): Promise<never> => {
  throw new Error(message);
};

const buildAction = { kind: 'start-session', ticket: 'LOTR-2', step: 'build', message: 'Run the Build step for LOTR-2.' };

test('keeps the tickets done in the last 14 days out of the tickets the Dispatcher acts on', async () => {
  const { snapshot, costSources } = await readSnapshot(readers());

  expect(snapshot.tickets.map((listed) => listed.key)).toEqual(['LOTR-2']);
  expect(costSources.recentlyDone).toEqual({ ok: true, value: [ticket('LOTR-1', 'Done')] });
  expect(decideActions(snapshot, now)).toEqual([buildAction]);
});

test('reads the Actions jobs and simulator sessions of the active and recently done tickets', async () => {
  const { costSources } = await readSnapshot(readers());

  expect(costSources.actionsJobs).toMatchObject({ ok: true, value: [{ branch: 'lotr-1/movies-list' }] });
  expect(costSources.simulatorSessions).toMatchObject({ ok: true, value: [{ ticket: 'LOTR-2' }, { ticket: 'LOTR-1' }] });
});

test('still decides when the GitHub Actions read fails, and shows the part as unavailable', async () => {
  const { snapshot, costSources } = await readSnapshot(readers({ listActionsJobs: fail('GET runs failed with HTTP 502: Bad gateway') }));

  expect(decideActions(snapshot, now)).toEqual([buildAction]);
  expect(costSources.actionsJobs).toEqual({ ok: false, error: 'GET runs failed with HTTP 502: Bad gateway' });
  const dashboard = renderDashboard(snapshot, costSources, decideActions(snapshot, now), now);
  expect(dashboard).toContain('GitHub Actions unavailable');
  expect(dashboard).toContain('- Failed cost sources in this run: GitHub Actions (GET runs failed with HTTP 502: Bad gateway).');
});

test('still decides when the Expo reads fail, and shows both parts as unavailable', async () => {
  const { snapshot, costSources } = await readSnapshot(
    readers({ listSimulatorSessions: fail('GET sessions failed with HTTP 401'), listEasBuilds: fail('The EAS builds query failed: Unauthorized') }),
  );

  expect(decideActions(snapshot, now)).toEqual([buildAction]);
  const dashboard = renderDashboard(snapshot, costSources, decideActions(snapshot, now), now);
  expect(dashboard).toContain(
    'Agents $0.00, GitHub Actions $0.00, Expo Simulator unavailable, EAS builds unavailable, Expo Workflows $0.00, Datadog < $0.01 = $0.00 + unavailable parts',
  );
  expect(dashboard).toContain(
    '- Failed cost sources in this run: Expo Simulator (GET sessions failed with HTTP 401); EAS builds (The EAS builds query failed: Unauthorized).',
  );
});

test('still decides when the Recently done search fails, and reads costs for the active tickets only', async () => {
  const { snapshot, costSources } = await readSnapshot(readers({ listRecentlyDoneTickets: fail('POST search failed with HTTP 503') }));

  expect(decideActions(snapshot, now)).toEqual([buildAction]);
  expect(costSources.actionsJobs).toEqual({ ok: true, value: [] });
  expect(costSources.simulatorSessions).toMatchObject({ ok: true, value: [{ ticket: 'LOTR-2' }] });
  const dashboard = renderDashboard(snapshot, costSources, decideActions(snapshot, now), now);
  expect(dashboard).toContain('- Could not load the tickets done in the last 14 days from Jira.');
  expect(dashboard).toContain('- Failed cost sources in this run: Jira Recently done (POST search failed with HTTP 503).');
});

test('fails the run when a core read fails', async () => {
  await expect(readSnapshot(readers({ listPullRequests: fail('GET pulls failed with HTTP 500') }))).rejects.toThrow(
    'GET pulls failed with HTTP 500',
  );
});
