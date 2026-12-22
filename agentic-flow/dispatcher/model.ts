export type JiraStatus =
  | 'To Do'
  | 'Peer review'
  | 'Building'
  | 'Merged'
  | 'On Production'
  | 'Done';

export type Comment = Readonly<{
  author: 'agent' | 'person';
  agentName: string | undefined;
  body: string;
  createdAt: Date;
}>;

export type Blocker = Readonly<{ key: string; status: string }>;

export type StatusChange = Readonly<{ to: string; at: Date }>;

export type Ticket = Readonly<{
  key: string;
  summary: string;
  status: string;
  labels: ReadonlyArray<string>;
  comments: ReadonlyArray<Comment>;
  createdAt: Date;
  descriptionChangedAt: Date | undefined;
  blockedBy: ReadonlyArray<Blocker>;
  statusChanges: ReadonlyArray<StatusChange>;
}>;

export type GatesState = 'passing' | 'failing' | 'pending';

export type PullRequest = Readonly<{
  number: number;
  branch: string;
  state: 'open' | 'merged' | 'closed';
  mergedAt: Date | undefined;
  draft: boolean;
  labels: ReadonlyArray<string>;
  gates: GatesState;
  hasConflicts: boolean;
  url: string;
}>;

export type Step =
  | 'revise-plan'
  | 'build'
  | 'merge'
  | 'create-flag'
  | 'release-merged'
  | 'start-rollout'
  | 'check-rollout';

export type Session = Readonly<{
  id: string;
  ticket: string;
  step: Step;
  status: 'running' | 'idle' | 'terminated' | 'rescheduling';
  createdAt: Date;
  costInCents: number;
  budgetInCents: number | undefined;
}>;

export type ActionsJob = Readonly<{
  branch: string;
  startedAt: Date;
  completedAt: Date;
}>;

export type MaestroJob = Readonly<{
  ticket: string;
  startedAt: Date;
  endedAt: Date;
}>;

export type SimulatorSession = Readonly<{
  ticket: string;
  startedAt: Date;
  finishedAt: Date;
}>;

export type EasBuild = Readonly<{
  ticket: string;
  platform: 'IOS' | 'ANDROID';
  status: string;
}>;

export type Result<T> = Readonly<{ ok: true; value: T }> | Readonly<{ ok: false; error: string }>;

export type CostSources = Readonly<{
  recentlyDone: Result<ReadonlyArray<Ticket>>;
  actionsJobs: Result<ReadonlyArray<ActionsJob>>;
  simulatorSessions: Result<ReadonlyArray<SimulatorSession>>;
  easBuilds: Result<ReadonlyArray<EasBuild>>;
  maestroJobs: Result<ReadonlyArray<MaestroJob>>;
}>;

export type Snapshot = Readonly<{
  tickets: ReadonlyArray<Ticket>;
  pullRequests: ReadonlyArray<PullRequest>;
  sessions: ReadonlyArray<Session>;
  mainGates: GatesState;
}>;

export type Action =
  | Readonly<{ kind: 'start-session'; ticket: string; step: Step; message: string }>
  | Readonly<{ kind: 'move-ticket'; ticket: string; to: JiraStatus }>
  | Readonly<{ kind: 'mark-stuck'; ticket: string; reason: string }>
  | Readonly<{ kind: 'create-cleanup-task'; ticket: string; flagKey: string; removalDate: string }>;
