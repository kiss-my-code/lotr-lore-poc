import { requestJson, send, type Fetch } from './http';
import type { Blocker, Comment, JiraStatus, StatusChange, Ticket } from './model';

const BASE_URL = 'https://api.atlassian.com/ex/jira/8bf8a389-cabe-48d1-99b7-c88b15b3b382';
const BROWSE_URL = 'https://your-site.atlassian.net/browse';
const AGENT_MARKER = /^\[([^\]]+)\]/;

type RawComment = Readonly<{ body: string; created: string }>;

type RawHistory = Readonly<{ created: string; items: ReadonlyArray<Readonly<{ field: string; toString?: string | null }>> }>;

type RawLinkedIssue = Readonly<{ key: string; fields: Readonly<{ status: Readonly<{ name: string }> }> }>;

type RawIssueLink = Readonly<{
  type: Readonly<{ name: string }>;
  inwardIssue?: RawLinkedIssue;
  outwardIssue?: RawLinkedIssue;
}>;

export type RawJiraIssue = Readonly<{
  key: string;
  fields: Readonly<{
    summary: string;
    status: Readonly<{ name: string }>;
    labels: ReadonlyArray<string>;
    created: string;
    comment: Readonly<{ comments: ReadonlyArray<RawComment> }>;
    issuelinks: ReadonlyArray<RawIssueLink>;
  }>;
  changelog?: Readonly<{ histories: ReadonlyArray<RawHistory>; total?: number }>;
}>;

const toComment = (comment: RawComment): Comment => {
  const agentName = AGENT_MARKER.exec(comment.body)?.[1];
  return {
    author: agentName === undefined ? 'person' : 'agent',
    agentName,
    body: comment.body,
    createdAt: new Date(comment.created),
  };
};

const lastDescriptionChange = (histories: ReadonlyArray<RawHistory>) =>
  histories
    .filter((history) => history.items.some((item) => item.field === 'description'))
    .map((history) => new Date(history.created))
    .reduce<Date | undefined>((latest, date) => (latest === undefined || date > latest ? date : latest), undefined);

const statusChangesOf = (changelog: RawJiraIssue['changelog']): ReadonlyArray<StatusChange> => {
  const histories = changelog?.histories ?? [];
  if (changelog?.total !== undefined && changelog.total > histories.length) {
    return [];
  }
  return histories
    .flatMap((history) =>
      history.items.flatMap((item) =>
        item.field === 'status' && typeof item.toString === 'string' ? [{ to: item.toString, at: new Date(history.created) }] : [],
      ),
    )
    .sort((first, second) => first.at.getTime() - second.at.getTime());
};

const blockersOf = (links: ReadonlyArray<RawIssueLink>): ReadonlyArray<Blocker> =>
  links.flatMap((link) =>
    link.type.name === 'Blocks' && link.inwardIssue !== undefined
      ? [{ key: link.inwardIssue.key, status: link.inwardIssue.fields.status.name }]
      : [],
  );

export const toTicket = (issue: RawJiraIssue): Ticket => ({
  key: issue.key,
  summary: issue.fields.summary,
  status: issue.fields.status.name,
  labels: issue.fields.labels,
  createdAt: new Date(issue.fields.created),
  descriptionChangedAt: lastDescriptionChange(issue.changelog?.histories ?? []),
  blockedBy: blockersOf(issue.fields.issuelinks),
  statusChanges: statusChangesOf(issue.changelog),
  comments: issue.fields.comment.comments.map(toComment),
});

export type CleanupTask = Readonly<{ ticket: string; flagKey: string; removalDate: string }>;

export const ticketUrl = (key: string) => `${BROWSE_URL}/${key}`;

const adfText = (text: string) => ({ type: 'text', text });

const adfHeading = (text: string) => ({ type: 'heading', attrs: { level: 2 }, content: [adfText(text)] });

const adfParagraph = (text: string) => ({ type: 'paragraph', content: [adfText(text)] });

const adfBulletList = (items: ReadonlyArray<string>) => ({
  type: 'bulletList',
  content: items.map((item) => ({ type: 'listItem', content: [adfParagraph(item)] })),
});

const cleanupTaskDescription = ({ ticket, flagKey }: CleanupTask) => ({
  type: 'doc',
  version: 1,
  content: [
    adfHeading('Goal'),
    adfParagraph(
      `Remove the feature flag ${flagKey}. Its gradual release is done, and every user already gets its "on" behavior. Users see no change.`,
    ),
    adfHeading('Acceptance criteria'),
    adfBulletList([
      `No code reads the flag ${flagKey} anymore. Every user gets its "on" behavior.`,
      `test-utils/production-flags.ts has no entry for ${flagKey} anymore.`,
      'The code that only served the "off" behavior is removed, with its tests.',
    ]),
    adfHeading('Scope'),
    adfParagraph('One PR. No new package.'),
    adfHeading('Feature flag'),
    adfParagraph(`None. This task removes the flag ${flagKey}.`),
    adfHeading('Metrics'),
    adfParagraph(`Guardrails: errors and crashes on the screens that used the flag ${flagKey}.`),
    adfHeading('Rollback'),
    adfParagraph('Revert the PR.'),
    adfHeading('Proof'),
    adfParagraph('None if nothing changes on screen.'),
    adfHeading('Dependencies'),
    adfParagraph(`None. The original ticket ${ticket} is Done.`),
  ],
});

export const makeJira = (fetchFn: Fetch, basicAuth: string) => {
  const headers = { Authorization: `Basic ${basicAuth}`, 'Content-Type': 'application/json', Accept: 'application/json' };

  const addComment = (key: string, body: string) =>
    send(fetchFn, `${BASE_URL}/rest/api/2/issue/${key}/comment`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ body }),
    });

  const searchTickets = async (jql: string): Promise<ReadonlyArray<Ticket>> => {
    const result = await requestJson<{ issues: ReadonlyArray<RawJiraIssue> }>(fetchFn, `${BASE_URL}/rest/api/2/search/jql`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        jql,
        fields: ['summary', 'status', 'labels', 'created', 'comment', 'issuelinks'],
        expand: 'changelog',
        maxResults: 100,
      }),
    });
    return result.issues.map(toTicket);
  };

  return {
    comment: addComment,

    createCleanupTask: async (task: CleanupTask): Promise<string> => {
      const created = await requestJson<{ key: string }>(fetchFn, `${BASE_URL}/rest/api/3/issue`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          fields: {
            project: { key: 'LOTR' },
            issuetype: { name: 'Task' },
            summary: `Remove the feature flag ${task.flagKey}`,
            labels: ['work-type:refactor', 'silent'],
            duedate: task.removalDate,
            description: cleanupTaskDescription(task),
          },
        }),
      });
      return created.key;
    },

    listActiveTickets: () => searchTickets('project = LOTR AND status not in ("To Do", "Done") ORDER BY created ASC'),

    listRecentlyDoneTickets: () =>
      searchTickets('project = LOTR AND status = Done AND updated >= -14d ORDER BY updated DESC'),

    moveTicket: async (key: string, to: JiraStatus): Promise<void> => {
      const { transitions } = await requestJson<{ transitions: ReadonlyArray<{ id: string; to: { name: string } }> }>(
        fetchFn,
        `${BASE_URL}/rest/api/3/issue/${key}/transitions`,
        { headers },
      );
      const transition = transitions.find((candidate) => candidate.to.name === to);
      if (transition === undefined) {
        throw new Error(`${key} has no transition to "${to}"`);
      }
      await send(fetchFn, `${BASE_URL}/rest/api/3/issue/${key}/transitions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ transition: { id: transition.id } }),
      });
      await addComment(key, `[Dispatcher] Moved to ${to}.`);
    },

    markStuck: async (key: string, reason: string): Promise<void> => {
      await send(fetchFn, `${BASE_URL}/rest/api/3/issue/${key}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ update: { labels: [{ add: 'agent-stuck' }] } }),
      });
      await addComment(key, `[Dispatcher] Stuck: ${reason}\nFix the cause, then remove the agent-stuck label.`);
    },
  };
};
