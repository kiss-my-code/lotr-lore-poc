import { makeGitHub } from '../github';
import type { Fetch } from '../http';

const REPOSITORY_URL = 'https://api.github.com/repos/kiss-my-code/lotr-lore-poc';

const responses: Readonly<Record<string, unknown>> = {
  [`${REPOSITORY_URL}/actions/runs?branch=lotr-2%2Fcharacters-list&per_page=100`]: {
    workflow_runs: [
      { id: 1, status: 'completed' },
      { id: 2, status: 'in_progress' },
    ],
  },
  [`${REPOSITORY_URL}/actions/runs/1/jobs?filter=all&per_page=100`]: {
    jobs: [
      { started_at: '2026-12-05T10:00:00Z', completed_at: '2026-12-05T10:04:20Z' },
      { started_at: null, completed_at: null },
    ],
  },
};

test('reads the runs of each branch once, and the jobs of its completed runs only', async () => {
  const requested: Array<string> = [];
  const fakeFetch: Fetch = async (input) => {
    const url = String(input);
    requested.push(url);
    if (!(url in responses)) {
      throw new Error(`Unexpected request ${url}`);
    }
    return new Response(JSON.stringify(responses[url]));
  };

  const jobs = await makeGitHub(fakeFetch, 'token').listActionsJobs(['lotr-2/characters-list']);

  expect(jobs).toEqual([
    {
      branch: 'lotr-2/characters-list',
      startedAt: new Date('2026-12-05T10:00:00Z'),
      completedAt: new Date('2026-12-05T10:04:20Z'),
    },
  ]);
  expect(requested).toHaveLength(2);
});

test('reads whether each open PR has conflicts with main from the merge state it already reads', async () => {
  const pulls = [
    { number: 36, state: 'open', merged_at: null, draft: false, head: { ref: 'lotr-2/detail', sha: 'def' }, labels: [], html_url: 'u36' },
    { number: 37, state: 'open', merged_at: null, draft: false, head: { ref: 'lotr-3/books', sha: 'ghi' }, labels: [], html_url: 'u37' },
  ];
  const pullResponses: Readonly<Record<string, unknown>> = {
    [`${REPOSITORY_URL}/pulls?state=all&sort=updated&direction=desc&per_page=50`]: pulls,
    [`${REPOSITORY_URL}/actions/runs?head_sha=def&per_page=20`]: { workflow_runs: [] },
    [`${REPOSITORY_URL}/actions/runs?head_sha=ghi&per_page=20`]: { workflow_runs: [] },
    [`${REPOSITORY_URL}/pulls/36`]: { mergeable_state: 'dirty' },
    [`${REPOSITORY_URL}/pulls/37`]: { mergeable_state: 'unknown' },
  };
  const requested: Array<string> = [];
  const fakeFetch: Fetch = async (input) => {
    const url = String(input);
    requested.push(url);
    if (!(url in pullResponses)) {
      throw new Error(`Unexpected request ${url}`);
    }
    return new Response(JSON.stringify(pullResponses[url]));
  };

  const pullRequests = await makeGitHub(fakeFetch, 'token').listPullRequests();

  expect(pullRequests.map(({ number, hasConflicts }) => ({ number, hasConflicts }))).toEqual([
    { number: 36, hasConflicts: true },
    { number: 37, hasConflicts: false },
  ]);
  expect(requested).toHaveLength(5);
});
