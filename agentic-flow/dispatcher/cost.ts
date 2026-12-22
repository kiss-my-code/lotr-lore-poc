import { ticketKeyOfBranch } from './collections';
import type { ActionsJob, CostSources, EasBuild, MaestroJob, PullRequest, Result, Session, SimulatorSession } from './model';

const ACTIONS_CENTS_PER_MINUTE = 0.6;
const SIMULATOR_CENTS_PER_MINUTE = 10;
const EAS_BUILD_CENTS: Readonly<Record<EasBuild['platform'], number>> = { IOS: 200, ANDROID: 100 };
const MAESTRO_JOB_CENTS = 5;
const WORKFLOW_CENTS_PER_MINUTE = 1.8;
const BILLED_BUILD_STATUSES: ReadonlySet<string> = new Set(['FINISHED', 'ERRORED']);
const MAX_ERROR_LENGTH = 120;

export type CostPart = 'actions' | 'simulator' | 'easBuilds' | 'workflows';

export type CostBreakdown = Readonly<{
  agentsCents: number;
  actionsCents: number;
  simulatorMinutes: number;
  simulatorCents: number;
  easBuildsCents: number;
  workflowsCents: number;
}>;

export const NO_COST: CostBreakdown = {
  agentsCents: 0,
  actionsCents: 0,
  simulatorMinutes: 0,
  simulatorCents: 0,
  easBuildsCents: 0,
  workflowsCents: 0,
};

const minutesBetween = (start: Date, end: Date) => (end.getTime() - start.getTime()) / 60_000;

export const actionsJobMinutes = (job: ActionsJob) => Math.ceil(minutesBetween(job.startedAt, job.completedAt));

export const simulatorSessionMinutes = (session: SimulatorSession) => minutesBetween(session.startedAt, session.finishedAt);

export const easBuildCents = (build: EasBuild) =>
  BILLED_BUILD_STATUSES.has(build.status) ? EAS_BUILD_CENTS[build.platform] : 0;

export const maestroJobCents = (job: MaestroJob) =>
  MAESTRO_JOB_CENTS + minutesBetween(job.startedAt, job.endedAt) * WORKFLOW_CENTS_PER_MINUTE;

export const addCosts = (left: CostBreakdown, right: CostBreakdown): CostBreakdown => ({
  agentsCents: left.agentsCents + right.agentsCents,
  actionsCents: left.actionsCents + right.actionsCents,
  simulatorMinutes: left.simulatorMinutes + right.simulatorMinutes,
  simulatorCents: left.simulatorCents + right.simulatorCents,
  easBuildsCents: left.easBuildsCents + right.easBuildsCents,
  workflowsCents: left.workflowsCents + right.workflowsCents,
});

const totalCents = (cost: CostBreakdown) =>
  cost.agentsCents + cost.actionsCents + cost.simulatorCents + cost.easBuildsCents + cost.workflowsCents;

export const formatDollars = (cents: number) => (cents > 0 && cents < 1 ? '< $0.01' : `$${(cents / 100).toFixed(2)}`);

export const formatCostBreakdown = (cost: CostBreakdown, unavailable: ReadonlySet<CostPart>) => {
  const amount = (part: CostPart, loaded: string) => (unavailable.has(part) ? 'unavailable' : loaded);
  const missing = unavailable.size === 0 ? '' : ' + unavailable parts';
  return [
    `Agents ${formatDollars(cost.agentsCents)}`,
    `GitHub Actions ${amount('actions', formatDollars(cost.actionsCents))}`,
    `Expo Simulator ${amount('simulator', `${formatDollars(cost.simulatorCents)} (${cost.simulatorMinutes.toFixed(1)} min)`)}`,
    `EAS builds ${amount('easBuilds', formatDollars(cost.easBuildsCents))}`,
    `Expo Workflows ${amount('workflows', formatDollars(cost.workflowsCents))}`,
    `Datadog < $0.01 = ${formatDollars(totalCents(cost))}${missing}`,
  ].join(', ');
};

const failedPart = (part: CostPart, result: Result<unknown>): ReadonlyArray<CostPart> => (result.ok ? [] : [part]);

export const unavailableParts = (sources: CostSources): ReadonlySet<CostPart> =>
  new Set([
    ...failedPart('actions', sources.actionsJobs),
    ...failedPart('simulator', sources.simulatorSessions),
    ...failedPart('easBuilds', sources.easBuilds),
    ...failedPart('workflows', sources.maestroJobs),
  ]);

const shortError = (error: string) => {
  const oneLine = error.replace(/\s+/g, ' ').trim();
  return oneLine.length <= MAX_ERROR_LENGTH ? oneLine : `${oneLine.slice(0, MAX_ERROR_LENGTH - 3)}...`;
};

const failureOf = (source: string, result: Result<unknown>) =>
  result.ok ? [] : [{ source, error: shortError(result.error) }];

export const failedCostSources = (sources: CostSources): ReadonlyArray<Readonly<{ source: string; error: string }>> => [
  ...failureOf('Jira Recently done', sources.recentlyDone),
  ...failureOf('GitHub Actions', sources.actionsJobs),
  ...failureOf('Expo Simulator', sources.simulatorSessions),
  ...failureOf('EAS builds', sources.easBuilds),
  ...failureOf('Expo Workflows', sources.maestroJobs),
];

const loadedItems = <T>(result: Result<ReadonlyArray<T>>): ReadonlyArray<T> => (result.ok ? result.value : []);

type TicketCostPart = Readonly<{ ticket: string | undefined; cost: CostBreakdown }>;

const costPart = (ticket: string | undefined, cost: Partial<CostBreakdown>): TicketCostPart => ({
  ticket,
  cost: { ...NO_COST, ...cost },
});

export const costsByTicket = (sessions: ReadonlyArray<Session>, sources: CostSources): ReadonlyMap<string, CostBreakdown> => {
  const parts = [
    ...sessions.map((session) => costPart(session.ticket, { agentsCents: session.costInCents })),
    ...loadedItems(sources.actionsJobs).map((job) =>
      costPart(ticketKeyOfBranch(job.branch), { actionsCents: actionsJobMinutes(job) * ACTIONS_CENTS_PER_MINUTE }),
    ),
    ...loadedItems(sources.simulatorSessions).map((session) => {
      const minutes = simulatorSessionMinutes(session);
      return costPart(session.ticket, { simulatorMinutes: minutes, simulatorCents: minutes * SIMULATOR_CENTS_PER_MINUTE });
    }),
    ...loadedItems(sources.easBuilds).map((build) => costPart(build.ticket, { easBuildsCents: easBuildCents(build) })),
    ...loadedItems(sources.maestroJobs).map((job) => costPart(job.ticket, { workflowsCents: maestroJobCents(job) })),
  ];
  const costs = new Map<string, CostBreakdown>();
  parts.forEach(({ ticket, cost }) => {
    if (ticket !== undefined) {
      costs.set(ticket, addCosts(costs.get(ticket) ?? NO_COST, cost));
    }
  });
  return costs;
};

export const branchesOfTickets = (pullRequests: ReadonlyArray<PullRequest>, ticketKeys: ReadonlyArray<string>) => {
  const keys = new Set(ticketKeys);
  return [
    ...new Set(
      pullRequests.flatMap((pullRequest) => {
        const key = ticketKeyOfBranch(pullRequest.branch);
        return key !== undefined && keys.has(key) ? [pullRequest.branch] : [];
      }),
    ),
  ];
};
