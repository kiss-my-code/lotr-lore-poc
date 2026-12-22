import { makeExpo, type RawEasBuild, type RawSimulatorSession, type RawWorkflowRun } from '../expo';
import type { Fetch } from '../http';

const APP_ID = 'e363924e-ff88-419a-a824-9068e1498e08';

const rawSession = (name: string, finishedAt: string | null = '2026-12-05T10:05:00Z'): RawSimulatorSession => ({
  name,
  startedAt: '2026-12-05T10:00:00Z',
  finishedAt,
});

const sessionPages: Readonly<
  Record<string, Readonly<{ data: Readonly<{ sessions: ReadonlyArray<RawSimulatorSession>; nextCursor: string | null }> }>>
> = {
  [`appId=${APP_ID}&name=LOTR-2&limit=100`]: {
    data: { sessions: [rawSession('LOTR-2 demo'), rawSession('LOTR-20 demo')], nextCursor: 'cursor_2' },
  },
  [`appId=${APP_ID}&name=LOTR-2&limit=100&cursor=cursor_2`]: {
    data: { sessions: [rawSession('LOTR-2 qa'), rawSession('LOTR-2 running', null)], nextCursor: null },
  },
  [`appId=${APP_ID}&name=LOTR-3&limit=100`]: { data: { sessions: [], nextCursor: null } },
};

const rawBuild = (id: string, message: string | null): RawEasBuild => ({ id, platform: 'IOS', status: 'FINISHED', message });

type Request = Readonly<{ url: string; init: RequestInit | undefined }>;

const recordingFetch = (builds: unknown) => {
  const requests: Array<Request> = [];
  const fetchFn: Fetch = async (input, init) => {
    const url = String(input);
    requests.push({ url, init });
    if (url === 'https://api.expo.dev/graphql') {
      return new Response(JSON.stringify(builds));
    }
    const page = sessionPages[new URL(url).search.slice(1)];
    if (page === undefined) {
      throw new Error(`Unexpected request ${url}`);
    }
    return new Response(JSON.stringify(page));
  };
  return { fetchFn, requests };
};

test('reads every page of simulator sessions of each ticket, and keeps the finished ones of that exact ticket', async () => {
  const { fetchFn, requests } = recordingFetch({});

  const sessions = await makeExpo(fetchFn, 'token').listSimulatorSessions(['LOTR-2', 'LOTR-3']);

  expect(sessions).toEqual([
    { ticket: 'LOTR-2', startedAt: new Date('2026-12-05T10:00:00Z'), finishedAt: new Date('2026-12-05T10:05:00Z') },
    { ticket: 'LOTR-2', startedAt: new Date('2026-12-05T10:00:00Z'), finishedAt: new Date('2026-12-05T10:05:00Z') },
  ]);
  expect(requests).toHaveLength(3);
  expect(requests[0]?.init?.headers).toEqual({ Authorization: 'Bearer token' });
});

test('reads the last 50 EAS builds of the app in one GraphQL query, and keeps those with a ticket key', async () => {
  const { fetchFn, requests } = recordingFetch({
    data: { app: { byId: { builds: [rawBuild('b1', 'LOTR-2: add expo-image'), rawBuild('b2', null)] } } },
  });

  const builds = await makeExpo(fetchFn, 'token').listEasBuilds();

  expect(builds).toEqual([{ ticket: 'LOTR-2', platform: 'IOS', status: 'FINISHED' }]);
  expect(requests).toHaveLength(1);
  expect(JSON.parse(String(requests[0]?.init?.body)).variables).toEqual({ appId: APP_ID, offset: 0, limit: 50 });
});

const maestroJob = (startedAt: string | null, endedAt: string | null) => ({
  type: 'MAESTRO_TEST',
  turtleJobRun: { startedAt, endedAt },
});

const workflowRun = (inputs: RawWorkflowRun['inputs'], jobs: RawWorkflowRun['jobs']): RawWorkflowRun => ({ inputs, jobs });

test('reads the last 50 workflow runs of the app in one GraphQL query, and keeps the finished Maestro jobs of runs with a ticket', async () => {
  const { fetchFn, requests } = recordingFetch({
    data: {
      app: {
        byId: {
          workflowRunsPaginated: {
            edges: [
              {
                node: workflowRun({ ticket: 'LOTR-7' }, [
                  { type: 'BUILD', turtleJobRun: null },
                  maestroJob('2026-12-05T17:37:15Z', '2026-12-05T17:38:21Z'),
                ]),
              },
              { node: workflowRun({ ticket: 'LOTR-8' }, [maestroJob('2026-12-05T18:00:00Z', null)]) },
              { node: workflowRun({ ticket: 'setup-check' }, [maestroJob('2026-12-05T17:37:15Z', '2026-12-05T17:38:21Z')]) },
              { node: workflowRun(null, [maestroJob('2026-12-05T17:37:15Z', '2026-12-05T17:38:21Z')]) },
            ],
          },
        },
      },
    },
  });

  const jobs = await makeExpo(fetchFn, 'token').listMaestroJobs();

  expect(jobs).toEqual([{ ticket: 'LOTR-7', startedAt: new Date('2026-12-05T17:37:15Z'), endedAt: new Date('2026-12-05T17:38:21Z') }]);
  expect(requests).toHaveLength(1);
  expect(JSON.parse(String(requests[0]?.init?.body)).variables).toEqual({ appId: APP_ID, first: 50 });
});

test('fails when the workflow runs query returns errors', async () => {
  const { fetchFn } = recordingFetch({ data: null, errors: [{ message: 'Unauthorized' }] });

  await expect(makeExpo(fetchFn, 'token').listMaestroJobs()).rejects.toThrow('The workflow runs query failed: Unauthorized');
});

test('fails when the GraphQL API returns errors', async () => {
  const { fetchFn } = recordingFetch({ data: null, errors: [{ message: 'Unauthorized' }] });

  await expect(makeExpo(fetchFn, 'token').listEasBuilds()).rejects.toThrow('Unauthorized');
});
