import { requestJson, send, type Fetch } from './http';
import type { Session, Step } from './model';

const API_URL = 'https://api.anthropic.com/v1';
const STEPS: ReadonlySet<string> = new Set<Step>([
  'revise-plan',
  'build',
  'merge',
  'create-flag',
  'release-merged',
  'start-rollout',
  'check-rollout',
]);
const STATUSES: ReadonlySet<string> = new Set<Session['status']>(['running', 'idle', 'terminated', 'rescheduling']);

export type RawSession = Readonly<{
  id: string;
  status: string;
  created_at: string;
  metadata: Readonly<Record<string, string>>;
  usage?: Readonly<{ list_cost?: Readonly<{ amount: string }> }>;
  budget?: Readonly<{ max_list_cost: Readonly<{ amount: string }> }>;
}>;

type SessionPage = Readonly<{ data: ReadonlyArray<RawSession>; next_page?: string | null }>;

const isStep = (value: string | undefined): value is Step => value !== undefined && STEPS.has(value);

const isSessionStatus = (value: string): value is Session['status'] => STATUSES.has(value);

export const toSession = (raw: RawSession): Session | undefined => {
  const { ticket, step } = raw.metadata;
  if (ticket === undefined || !isStep(step)) {
    return undefined;
  }
  if (!isSessionStatus(raw.status)) {
    throw new Error(`Session ${raw.id} has an unknown status "${raw.status}"`);
  }
  return {
    id: raw.id,
    ticket,
    step,
    status: raw.status,
    createdAt: new Date(raw.created_at),
    costInCents: Number(raw.usage?.list_cost?.amount ?? '0'),
    budgetInCents: raw.budget === undefined ? undefined : Number(raw.budget.max_list_cost.amount),
  };
};

export type SessionStart = Readonly<{
  agentId: string;
  environmentId: string;
  vaultId: string;
  ticket: string;
  step: Step;
  message: string;
  budgetInCents: number;
}>;

export const makeAnthropic = (fetchFn: Fetch, apiKey: string) => {
  const headers = {
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
    'anthropic-beta': 'managed-agents-2026-04-01',
    'content-type': 'application/json',
  };

  return {
    listSessions: async (agentIds: ReadonlyArray<string>): Promise<ReadonlyArray<Session>> => {
      const listForAgent = async (agentId: string, page: string | undefined): Promise<ReadonlyArray<RawSession>> => {
        const cursor = page === undefined ? '' : `&page=${encodeURIComponent(page)}`;
        const { data, next_page } = await requestJson<SessionPage>(
          fetchFn,
          `${API_URL}/sessions?agent_id=${encodeURIComponent(agentId)}&limit=100${cursor}`,
          { headers },
        );
        return next_page === null || next_page === undefined ? data : [...data, ...(await listForAgent(agentId, next_page))];
      };
      const raws = await Promise.all(agentIds.map((agentId) => listForAgent(agentId, undefined)));
      return raws.flat().flatMap((raw) => {
        const session = toSession(raw);
        return session === undefined ? [] : [session];
      });
    },

    startSession: async (start: SessionStart): Promise<string> => {
      const session = await requestJson<{ id: string }>(fetchFn, `${API_URL}/sessions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          agent: start.agentId,
          environment_id: start.environmentId,
          vault_ids: [start.vaultId],
          title: `${start.step} ${start.ticket}`,
          metadata: { ticket: start.ticket, step: start.step },
          budget: { type: 'limit', max_list_cost: { amount: String(start.budgetInCents), currency: 'USD' } },
        }),
      });
      await send(fetchFn, `${API_URL}/sessions/${session.id}/events`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ events: [{ type: 'user.message', content: [{ type: 'text', text: start.message }] }] }),
      });
      return session.id;
    },
  };
};
