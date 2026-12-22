import { branchesOfTickets } from './cost';
import type {
  ActionsJob,
  CostSources,
  EasBuild,
  GatesState,
  MaestroJob,
  PullRequest,
  Result,
  Session,
  SimulatorSession,
  Snapshot,
  Ticket,
} from './model';

export type Readers = Readonly<{
  listActiveTickets: () => Promise<ReadonlyArray<Ticket>>;
  listRecentlyDoneTickets: () => Promise<ReadonlyArray<Ticket>>;
  listPullRequests: () => Promise<ReadonlyArray<PullRequest>>;
  readMainGates: () => Promise<GatesState>;
  listSessions: () => Promise<ReadonlyArray<Session>>;
  listActionsJobs: (branches: ReadonlyArray<string>) => Promise<ReadonlyArray<ActionsJob>>;
  listSimulatorSessions: (tickets: ReadonlyArray<string>) => Promise<ReadonlyArray<SimulatorSession>>;
  listEasBuilds: () => Promise<ReadonlyArray<EasBuild>>;
  listMaestroJobs: () => Promise<ReadonlyArray<MaestroJob>>;
}>;

const settle = <T>(read: () => Promise<T>): Promise<Result<T>> =>
  read().then(
    (value): Result<T> => ({ ok: true, value }),
    (error: unknown): Result<T> => ({ ok: false, error: error instanceof Error ? error.message : String(error) }),
  );

export const readSnapshot = async (
  readers: Readers,
): Promise<Readonly<{ snapshot: Snapshot; costSources: CostSources }>> => {
  const [tickets, pullRequests, sessions, mainGates, recentlyDone, easBuilds, maestroJobs] = await Promise.all([
    readers.listActiveTickets(),
    readers.listPullRequests(),
    readers.listSessions(),
    readers.readMainGates(),
    settle(readers.listRecentlyDoneTickets),
    settle(readers.listEasBuilds),
    settle(readers.listMaestroJobs),
  ]);
  const listedTicketKeys = [...tickets, ...(recentlyDone.ok ? recentlyDone.value : [])].map((ticket) => ticket.key);
  const [actionsJobs, simulatorSessions] = await Promise.all([
    settle(() => readers.listActionsJobs(branchesOfTickets(pullRequests, listedTicketKeys))),
    settle(() => readers.listSimulatorSessions(listedTicketKeys)),
  ]);
  return {
    snapshot: { tickets, pullRequests, sessions, mainGates },
    costSources: { recentlyDone, actionsJobs, simulatorSessions, easBuilds, maestroJobs },
  };
};
