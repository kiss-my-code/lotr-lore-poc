import { ticketKeyIn } from './collections';
import { requestJson, type Fetch } from './http';
import type { EasBuild, MaestroJob, SimulatorSession } from './model';

const API_URL = 'https://api.expo.dev';
const APP_ID = 'e363924e-ff88-419a-a824-9068e1498e08';
const RECENT_BUILDS = 50;
const RECENT_WORKFLOW_RUNS = 50;

const BUILDS_QUERY = `
  query ViewBuildsOnApp($appId: String!, $offset: Int!, $limit: Int!) {
    app {
      byId(appId: $appId) {
        id
        builds(offset: $offset, limit: $limit) {
          id
          status
          platform
          message
        }
      }
    }
  }
`;

const WORKFLOW_RUNS_QUERY = `
  query ViewWorkflowRunsOnApp($appId: String!, $first: Int!) {
    app {
      byId(appId: $appId) {
        id
        workflowRunsPaginated(first: $first) {
          edges {
            node {
              id
              inputs
              jobs {
                type
                turtleJobRun {
                  startedAt
                  endedAt
                }
              }
            }
          }
        }
      }
    }
  }
`;

export type RawWorkflowRun = Readonly<{
  inputs?: Readonly<Record<string, unknown>> | null;
  jobs: ReadonlyArray<
    Readonly<{
      type: string;
      turtleJobRun?: Readonly<{ startedAt?: string | null; endedAt?: string | null }> | null;
    }>
  >;
}>;

type WorkflowRunsResponse = Readonly<{
  data?: Readonly<{
    app: Readonly<{ byId: Readonly<{ workflowRunsPaginated: Readonly<{ edges: ReadonlyArray<Readonly<{ node: RawWorkflowRun }>> }> }> }>;
  }> | null;
  errors?: ReadonlyArray<Readonly<{ message: string }>>;
}>;

export type RawSimulatorSession = Readonly<{
  name: string;
  startedAt?: string | null;
  finishedAt?: string | null;
}>;

type SimulatorSessionPage = Readonly<{
  data: Readonly<{ sessions: ReadonlyArray<RawSimulatorSession>; nextCursor: string | null }>;
}>;

export type RawEasBuild = Readonly<{
  id: string;
  status: string;
  platform: EasBuild['platform'];
  message: string | null;
}>;

type BuildsResponse = Readonly<{
  data?: Readonly<{ app: Readonly<{ byId: Readonly<{ builds: ReadonlyArray<RawEasBuild> }> }> }> | null;
  errors?: ReadonlyArray<Readonly<{ message: string }>>;
}>;

export const toSimulatorSession = (raw: RawSimulatorSession, ticket: string): SimulatorSession | undefined =>
  !raw.startedAt || !raw.finishedAt || ticketKeyIn(raw.name) !== ticket
    ? undefined
    : { ticket, startedAt: new Date(raw.startedAt), finishedAt: new Date(raw.finishedAt) };

export const toEasBuild = (raw: RawEasBuild): EasBuild | undefined => {
  const ticket = raw.message === null ? undefined : ticketKeyIn(raw.message);
  return ticket === undefined ? undefined : { ticket, platform: raw.platform, status: raw.status };
};

export const toMaestroJobs = (raw: RawWorkflowRun): ReadonlyArray<MaestroJob> => {
  const input = raw.inputs?.ticket;
  const ticket = typeof input === 'string' ? ticketKeyIn(input) : undefined;
  if (ticket === undefined) {
    return [];
  }
  return raw.jobs.flatMap((job) => {
    const startedAt = job.turtleJobRun?.startedAt;
    const endedAt = job.turtleJobRun?.endedAt;
    return job.type === 'MAESTRO_TEST' && startedAt && endedAt
      ? [{ ticket, startedAt: new Date(startedAt), endedAt: new Date(endedAt) }]
      : [];
  });
};

export const makeExpo = (fetchFn: Fetch, token: string) => {
  const headers = { Authorization: `Bearer ${token}` };

  const listSessionsOfTicket = async (ticket: string, cursor: string | undefined): Promise<ReadonlyArray<RawSimulatorSession>> => {
    const page = cursor === undefined ? '' : `&cursor=${encodeURIComponent(cursor)}`;
    const { data } = await requestJson<SimulatorSessionPage>(
      fetchFn,
      `${API_URL}/v2/device-run-sessions?appId=${APP_ID}&name=${encodeURIComponent(ticket)}&limit=100${page}`,
      { headers },
    );
    return data.nextCursor === null ? data.sessions : [...data.sessions, ...(await listSessionsOfTicket(ticket, data.nextCursor))];
  };

  return {
    listSimulatorSessions: async (tickets: ReadonlyArray<string>): Promise<ReadonlyArray<SimulatorSession>> => {
      const sessions = await Promise.all(
        tickets.map(async (ticket) =>
          (await listSessionsOfTicket(ticket, undefined)).flatMap((raw) => {
            const session = toSimulatorSession(raw, ticket);
            return session === undefined ? [] : [session];
          }),
        ),
      );
      return sessions.flat();
    },

    listEasBuilds: async (): Promise<ReadonlyArray<EasBuild>> => {
      const { data, errors } = await requestJson<BuildsResponse>(fetchFn, `${API_URL}/graphql`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: BUILDS_QUERY, variables: { appId: APP_ID, offset: 0, limit: RECENT_BUILDS } }),
      });
      if (errors !== undefined || data === undefined || data === null) {
        throw new Error(`The EAS builds query failed: ${errors?.map((error) => error.message).join('; ') ?? 'no data'}`);
      }
      return data.app.byId.builds.flatMap((raw) => {
        const build = toEasBuild(raw);
        return build === undefined ? [] : [build];
      });
    },

    listMaestroJobs: async (): Promise<ReadonlyArray<MaestroJob>> => {
      const { data, errors } = await requestJson<WorkflowRunsResponse>(fetchFn, `${API_URL}/graphql`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: WORKFLOW_RUNS_QUERY, variables: { appId: APP_ID, first: RECENT_WORKFLOW_RUNS } }),
      });
      if (errors !== undefined || data === undefined || data === null) {
        throw new Error(`The workflow runs query failed: ${errors?.map((error) => error.message).join('; ') ?? 'no data'}`);
      }
      return data.app.byId.workflowRunsPaginated.edges.flatMap(({ node }) => toMaestroJobs(node));
    },
  };
};
