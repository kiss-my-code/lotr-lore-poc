import { makeAnthropic, type RawSession } from '../anthropic';
import type { Fetch } from '../http';

const rawSession = (id: string, ticket: string): RawSession => ({
  id,
  status: 'idle',
  created_at: '2026-12-05T11:00:00Z',
  metadata: { ticket, step: 'build' },
  usage: { list_cost: { amount: '100' } },
  budget: { max_list_cost: { amount: '600' } },
});

const pages: Readonly<Record<string, Readonly<{ data: ReadonlyArray<RawSession>; next_page?: string | null }>>> = {
  'agent_id=agent_build&limit=100': { data: [rawSession('sesn_1', 'LOTR-1')], next_page: 'cursor_2' },
  'agent_id=agent_build&limit=100&page=cursor_2': { data: [rawSession('sesn_2', 'LOTR-2')], next_page: null },
  'agent_id=agent_coach&limit=100': { data: [rawSession('sesn_3', 'LOTR-3')] },
  'agent_id=agent_releaser&limit=100': { data: [] },
};

const fakeFetch: Fetch = async (input) => {
  const query = new URL(String(input)).search.slice(1);
  const page = pages[query];
  if (page === undefined) {
    throw new Error(`Unexpected request ${query}`);
  }
  return new Response(JSON.stringify(page));
};

test('reads every page of sessions for each step agent, whether the last page has a null cursor or none', async () => {
  const sessions = await makeAnthropic(fakeFetch, 'key').listSessions(['agent_build', 'agent_coach', 'agent_releaser']);

  expect(sessions.map((session) => session.id)).toEqual(['sesn_1', 'sesn_2', 'sesn_3']);
});
