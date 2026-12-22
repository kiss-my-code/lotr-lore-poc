import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { makeAnthropic } from './anthropic';
import { failedCostSources } from './cost';
import { renderDashboard } from './dashboard';
import { CLEANUP_TASK_CREATED_MARKER, CLEANUP_TASK_FAILED_MARKER, decideActions, decideCleanupTasks } from './decide';
import { makeExpo } from './expo';
import { makeGitHub } from './github';
import { makeJira, ticketUrl } from './jira';
import type { Action, Result, Step } from './model';
import { readSnapshot } from './snapshot';

type StepResources = Readonly<{ agent: string; environment: string; vault: string; budgetInCents: number }>;

const RELEASER: StepResources = {
  agent: './agents/releaser.md',
  environment: './environments/releaser.yaml',
  vault: './vaults/releaser.yaml',
  budgetInCents: 100,
};

const STEP_RESOURCES: Readonly<Record<Step, StepResources>> = {
  'revise-plan': {
    agent: './agents/coach.md',
    environment: './environments/coach.yaml',
    vault: './vaults/coach.yaml',
    budgetInCents: 100,
  },
  build: {
    agent: './agents/build-lead.md',
    environment: './environments/build.yaml',
    vault: './vaults/build.yaml',
    budgetInCents: 600,
  },
  merge: RELEASER,
  'create-flag': RELEASER,
  'release-merged': RELEASER,
  'start-rollout': RELEASER,
  'check-rollout': RELEASER,
};

type LockFile = Readonly<{ resources: Readonly<Record<string, Readonly<{ id: string }>>> }>;

const requireEnvironment = (name: string) => {
  const value = process.env[name];
  if (value === undefined || value === '') {
    throw new Error(`${name} is not set`);
  }
  return value;
};

const loadedCount = (result: Result<ReadonlyArray<unknown>>) => (result.ok ? result.value.length : 'failed');

const main = async () => {
  const dryRun = process.argv.includes('--dry-run');
  const now = new Date();
  const lockFile: LockFile = JSON.parse(readFileSync(join(process.cwd(), 'agentic-flow', 'claude-lock.json'), 'utf8'));
  const resourceId = (path: string) => lockFile.resources[path]?.id;
  const stepAgentIds = [...new Set(Object.values(STEP_RESOURCES).map((resources) => resources.agent))].flatMap((path) => {
    const id = resourceId(path);
    return id === undefined ? [] : [id];
  });

  const jira = makeJira(fetch, requireEnvironment('JIRA_BASIC_AUTH'));
  const github = makeGitHub(fetch, requireEnvironment('GH_TOKEN'));
  const anthropic = makeAnthropic(fetch, requireEnvironment('ANTHROPIC_API_KEY'));
  const expo = makeExpo(fetch, requireEnvironment('EXPO_TOKEN'));

  const { snapshot, costSources } = await readSnapshot({
    listActiveTickets: jira.listActiveTickets,
    listRecentlyDoneTickets: jira.listRecentlyDoneTickets,
    listPullRequests: github.listPullRequests,
    readMainGates: github.readMainGates,
    listSessions: () => anthropic.listSessions(stepAgentIds),
    listActionsJobs: github.listActionsJobs,
    listSimulatorSessions: expo.listSimulatorSessions,
    listEasBuilds: expo.listEasBuilds,
    listMaestroJobs: expo.listMaestroJobs,
  });
  const costSourceFailures = failedCostSources(costSources);
  const actions = [...decideActions(snapshot, now), ...decideCleanupTasks(snapshot.tickets, costSources.recentlyDone)];

  const execute = async (action: Action): Promise<string> => {
    switch (action.kind) {
      case 'move-ticket':
        await jira.moveTicket(action.ticket, action.to);
        return `moved ${action.ticket} to ${action.to}`;
      case 'mark-stuck':
        await jira.markStuck(action.ticket, action.reason);
        return `marked ${action.ticket} as stuck`;
      case 'create-cleanup-task': {
        const created = await jira.createCleanupTask(action).then(
          (key): Result<string> => ({ ok: true, value: key }),
          (error: unknown): Result<string> => ({ ok: false, error: String(error) }),
        );
        if (!created.ok) {
          await jira.markStuck(action.ticket, `${CLEANUP_TASK_FAILED_MARKER} for ${action.flagKey}: ${created.error}`);
          return `marked ${action.ticket} as stuck: the flag cleanup task could not be created`;
        }
        await jira.comment(action.ticket, `${CLEANUP_TASK_CREATED_MARKER} ${created.value}: ${ticketUrl(created.value)}.`);
        return `created flag cleanup task ${created.value} for ${action.ticket}`;
      }
      case 'start-session': {
        const resources = STEP_RESOURCES[action.step];
        const agentId = resourceId(resources.agent);
        const environmentId = resourceId(resources.environment);
        const vaultId = resourceId(resources.vault);
        if (agentId === undefined || environmentId === undefined || vaultId === undefined) {
          return `skipped ${action.step} for ${action.ticket}: its agent is not applied yet`;
        }
        const sessionId = await anthropic.startSession({
          agentId,
          environmentId,
          vaultId,
          ticket: action.ticket,
          step: action.step,
          message: action.message,
          budgetInCents: resources.budgetInCents,
        });
        return `started ${action.step} for ${action.ticket}: ${sessionId}`;
      }
    }
  };

  const dashboard = renderDashboard(snapshot, costSources, actions, now);
  if (dryRun) {
    console.log(
      JSON.stringify(
        {
          dryRun,
          tickets: snapshot.tickets.length,
          pullRequests: snapshot.pullRequests.length,
          sessions: snapshot.sessions.length,
          recentlyDone: loadedCount(costSources.recentlyDone),
          actionsJobs: loadedCount(costSources.actionsJobs),
          simulatorSessions: loadedCount(costSources.simulatorSessions),
          easBuilds: loadedCount(costSources.easBuilds),
          maestroJobs: loadedCount(costSources.maestroJobs),
          costSourceFailures,
          actions,
        },
        null,
        2,
      ),
    );
    console.log(dashboard);
    return;
  }

  const results = await Promise.allSettled(actions.map(execute));
  const dashboardUrl = await github.updateDashboard(dashboard);
  const failures = results.flatMap((result) => (result.status === 'rejected' ? [String(result.reason)] : []));
  const done = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
  console.log(JSON.stringify({ done, failures, costSourceFailures, dashboardUrl }, null, 2));
  if (failures.length > 0) {
    process.exitCode = 1;
  }
};

void main();
