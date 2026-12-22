import { requestJson, send, type Fetch } from './http';
import type { ActionsJob, GatesState, PullRequest } from './model';

const REPOSITORY_URL = 'https://api.github.com/repos/kiss-my-code/lotr-lore-poc';
const DASHBOARD_LABEL = 'flow-dashboard';

export type RawPullRequest = Readonly<{
  number: number;
  state: 'open' | 'closed';
  merged_at: string | null;
  draft: boolean;
  head: Readonly<{ ref: string; sha: string }>;
  labels: ReadonlyArray<Readonly<{ name: string }>>;
  html_url: string;
}>;

export type RawWorkflowRun = Readonly<{ name: string; status: string; conclusion: string | null }>;

type RawPullRequestDetail = Readonly<{ mergeable_state: string }>;

type RawBranchRun = Readonly<{ id: number; status: string }>;

export type RawActionsJob = Readonly<{ started_at: string | null; completed_at: string | null }>;

export const toActionsJob = (branch: string, raw: RawActionsJob): ActionsJob | undefined =>
  raw.started_at === null || raw.completed_at === null
    ? undefined
    : { branch, startedAt: new Date(raw.started_at), completedAt: new Date(raw.completed_at) };

const UNDECIDED_CONCLUSIONS: ReadonlySet<string> = new Set(['cancelled', 'skipped']);

export const toMainGatesState = (runs: ReadonlyArray<RawWorkflowRun>): GatesState => {
  const latest = runs.find(
    (run) => run.name === 'PR gates' && run.status === 'completed' && !UNDECIDED_CONCLUSIONS.has(run.conclusion ?? ''),
  );
  if (latest === undefined) {
    return 'pending';
  }
  return latest.conclusion === 'success' ? 'passing' : 'failing';
};

export const toGatesState = (runs: ReadonlyArray<RawWorkflowRun>): GatesState => {
  const latest = runs.find((run) => run.name === 'PR gates');
  if (latest === undefined || latest.status !== 'completed') {
    return 'pending';
  }
  return latest.conclusion === 'success' ? 'passing' : 'failing';
};

export const toPullRequest = (
  raw: RawPullRequest,
  gates: GatesState,
  mergeableState: string | undefined,
): PullRequest => ({
  number: raw.number,
  branch: raw.head.ref,
  state: raw.state === 'open' ? 'open' : raw.merged_at === null ? 'closed' : 'merged',
  mergedAt: raw.merged_at === null ? undefined : new Date(raw.merged_at),
  draft: raw.draft,
  labels: raw.labels.map((label) => label.name),
  gates,
  hasConflicts: mergeableState === 'dirty',
  url: raw.html_url,
});

export const makeGitHub = (fetchFn: Fetch, token: string) => {
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  const gatesOf = async (raw: RawPullRequest): Promise<GatesState> => {
    if (raw.state !== 'open') {
      return 'pending';
    }
    const { workflow_runs } = await requestJson<{ workflow_runs: ReadonlyArray<RawWorkflowRun> }>(
      fetchFn,
      `${REPOSITORY_URL}/actions/runs?head_sha=${raw.head.sha}&per_page=20`,
      { headers },
    );
    return toGatesState(workflow_runs);
  };

  const detailOf = async (raw: RawPullRequest): Promise<RawPullRequestDetail | undefined> =>
    raw.state === 'open'
      ? requestJson<RawPullRequestDetail>(fetchFn, `${REPOSITORY_URL}/pulls/${raw.number}`, { headers })
      : undefined;

  const listJobsOfBranch = async (branch: string): Promise<ReadonlyArray<ActionsJob>> => {
    const { workflow_runs } = await requestJson<{ workflow_runs: ReadonlyArray<RawBranchRun> }>(
      fetchFn,
      `${REPOSITORY_URL}/actions/runs?branch=${encodeURIComponent(branch)}&per_page=100`,
      { headers },
    );
    const jobsOfRuns = await Promise.all(
      workflow_runs
        .filter((run) => run.status === 'completed')
        .map((run) =>
          requestJson<{ jobs: ReadonlyArray<RawActionsJob> }>(
            fetchFn,
            `${REPOSITORY_URL}/actions/runs/${run.id}/jobs?filter=all&per_page=100`,
            { headers },
          ),
        ),
    );
    return jobsOfRuns.flatMap(({ jobs }) =>
      jobs.flatMap((raw) => {
        const job = toActionsJob(branch, raw);
        return job === undefined ? [] : [job];
      }),
    );
  };

  return {
    listActionsJobs: async (branches: ReadonlyArray<string>): Promise<ReadonlyArray<ActionsJob>> =>
      (await Promise.all(branches.map(listJobsOfBranch))).flat(),

    readMainGates: async (): Promise<GatesState> => {
      const { workflow_runs } = await requestJson<{ workflow_runs: ReadonlyArray<RawWorkflowRun> }>(
        fetchFn,
        `${REPOSITORY_URL}/actions/runs?branch=main&event=push&per_page=20`,
        { headers },
      );
      return toMainGatesState(workflow_runs);
    },

    listPullRequests: async (): Promise<ReadonlyArray<PullRequest>> => {
      const raws = await requestJson<ReadonlyArray<RawPullRequest>>(
        fetchFn,
        `${REPOSITORY_URL}/pulls?state=all&sort=updated&direction=desc&per_page=50`,
        { headers },
      );
      const [gates, details] = await Promise.all([Promise.all(raws.map(gatesOf)), Promise.all(raws.map(detailOf))]);
      return raws.map((raw, index) => toPullRequest(raw, gates[index] ?? 'pending', details[index]?.mergeable_state));
    },

    updateDashboard: async (body: string): Promise<string> => {
      const existing = await requestJson<ReadonlyArray<{ number: number; body: string | null; html_url: string }>>(
        fetchFn,
        `${REPOSITORY_URL}/issues?labels=${DASHBOARD_LABEL}&state=open&per_page=1`,
        { headers },
      );
      const dashboard = existing[0];
      if (dashboard === undefined) {
        const created = await requestJson<{ html_url: string }>(fetchFn, `${REPOSITORY_URL}/issues`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ title: 'Flow dashboard', body, labels: [DASHBOARD_LABEL] }),
        });
        return created.html_url;
      }
      if (dashboard.body !== body) {
        await send(fetchFn, `${REPOSITORY_URL}/issues/${dashboard.number}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ body }),
        });
      }
      return dashboard.html_url;
    },
  };
};
