import type { Fetch } from '../http';
import { makeJira } from '../jira';

test('reads the tickets in Done that changed in the last 14 days, in one search', async () => {
  const bodies: Array<string> = [];
  const fakeFetch: Fetch = async (_input, init) => {
    bodies.push(String(init?.body));
    return new Response(
      JSON.stringify({
        issues: [
          {
            key: 'LOTR-1',
            fields: {
              summary: 'Movies list',
              status: { name: 'Done' },
              labels: [],
              created: '2026-12-01T08:00:00.000+0000',
              comment: { comments: [] },
              issuelinks: [],
            },
          },
        ],
      }),
    );
  };

  const tickets = await makeJira(fakeFetch, 'auth').listRecentlyDoneTickets();

  expect(tickets.map((ticket) => ticket.key)).toEqual(['LOTR-1']);
  expect(bodies).toHaveLength(1);
  expect(JSON.parse(bodies[0] ?? '{}').jql).toBe('project = LOTR AND status = Done AND updated >= -14d ORDER BY updated DESC');
});

test('reads the issue links in the same search as the tickets', async () => {
  const bodies: Array<string> = [];
  const fakeFetch: Fetch = async (_input, init) => {
    bodies.push(String(init?.body));
    return new Response(JSON.stringify({ issues: [] }));
  };

  await makeJira(fakeFetch, 'auth').listActiveTickets();

  expect(bodies).toHaveLength(1);
  expect(JSON.parse(bodies[0] ?? '{}').fields).toContain('issuelinks');
});

test('comments on a ticket', async () => {
  const requests: Array<Readonly<{ url: string; method: string | undefined; body: unknown }>> = [];
  const fakeFetch: Fetch = async (input, init) => {
    requests.push({ url: String(input), method: init?.method, body: JSON.parse(String(init?.body)) });
    return new Response('{}', { status: 201 });
  };

  await makeJira(fakeFetch, 'auth').comment('LOTR-2', '[Dispatcher] Merged PR #14 (risk:low).');

  expect(requests).toEqual([
    {
      url: 'https://api.atlassian.com/ex/jira/8bf8a389-cabe-48d1-99b7-c88b15b3b382/rest/api/2/issue/LOTR-2/comment',
      method: 'POST',
      body: { body: '[Dispatcher] Merged PR #14 (risk:low).' },
    },
  ]);
});

test('moves a ticket, then signs the move with a comment, so the Jira history tells it apart from a person', async () => {
  const requests: Array<Readonly<{ url: string; method: string | undefined; body: unknown }>> = [];
  const fakeFetch: Fetch = async (input, init) => {
    requests.push({ url: String(input), method: init?.method, body: init?.body === undefined ? undefined : JSON.parse(String(init.body)) });
    return new Response(JSON.stringify({ transitions: [{ id: '31', to: { name: 'Merged' } }, { id: '41', to: { name: 'Done' } }] }));
  };
  const issueUrl = 'https://api.atlassian.com/ex/jira/8bf8a389-cabe-48d1-99b7-c88b15b3b382/rest/api';

  await makeJira(fakeFetch, 'auth').moveTicket('LOTR-2', 'Done');

  expect(requests).toEqual([
    { url: `${issueUrl}/3/issue/LOTR-2/transitions`, method: undefined, body: undefined },
    { url: `${issueUrl}/3/issue/LOTR-2/transitions`, method: 'POST', body: { transition: { id: '41' } } },
    { url: `${issueUrl}/2/issue/LOTR-2/comment`, method: 'POST', body: { body: '[Dispatcher] Moved to Done.' } },
  ]);
});

test('creates the flag cleanup task in the ticket format, and returns its key', async () => {
  const requests: Array<Readonly<{ url: string; method: string | undefined; body: unknown }>> = [];
  const fakeFetch: Fetch = async (input, init) => {
    requests.push({ url: String(input), method: init?.method, body: JSON.parse(String(init?.body)) });
    return new Response(JSON.stringify({ id: '10042', key: 'LOTR-12' }), { status: 201 });
  };
  const heading = (text: string) => ({ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text }] });
  const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
  const bulletList = (items: ReadonlyArray<string>) => ({
    type: 'bulletList',
    content: items.map((item) => ({ type: 'listItem', content: [paragraph(item)] })),
  });

  const key = await makeJira(fakeFetch, 'auth').createCleanupTask({
    ticket: 'LOTR-2',
    flagKey: 'characters-list',
    removalDate: '2027-01-31',
  });

  expect(key).toBe('LOTR-12');
  expect(requests).toEqual([
    {
      url: 'https://api.atlassian.com/ex/jira/8bf8a389-cabe-48d1-99b7-c88b15b3b382/rest/api/3/issue',
      method: 'POST',
      body: {
        fields: {
          project: { key: 'LOTR' },
          issuetype: { name: 'Task' },
          summary: 'Remove the feature flag characters-list',
          labels: ['work-type:refactor', 'silent'],
          duedate: '2027-01-31',
          description: {
            type: 'doc',
            version: 1,
            content: [
              heading('Goal'),
              paragraph(
                'Remove the feature flag characters-list. Its gradual release is done, and every user already gets its "on" behavior. Users see no change.',
              ),
              heading('Acceptance criteria'),
              bulletList([
                'No code reads the flag characters-list anymore. Every user gets its "on" behavior.',
                'test-utils/production-flags.ts has no entry for characters-list anymore.',
                'The code that only served the "off" behavior is removed, with its tests.',
              ]),
              heading('Scope'),
              paragraph('One PR. No new package.'),
              heading('Feature flag'),
              paragraph('None. This task removes the flag characters-list.'),
              heading('Metrics'),
              paragraph('Guardrails: errors and crashes on the screens that used the flag characters-list.'),
              heading('Rollback'),
              paragraph('Revert the PR.'),
              heading('Proof'),
              paragraph('None if nothing changes on screen.'),
              heading('Dependencies'),
              paragraph('None. The original ticket LOTR-2 is Done.'),
            ],
          },
        },
      },
    },
  ]);
});
