import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLeetCodeClient } from './leetcode.js';
import { loadState, saveState, enqueueNewSubmissions, popDailyBatch } from './queue.js';
import { writeProblemFiles, formatCommitMessage } from './formatter.js';
import { stageAndCommit } from './git.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');
const SYNCED_PATH = join(REPO_ROOT, 'data', 'synced.json');
const QUEUE_PATH = join(REPO_ROOT, 'data', 'queue.json');
const README_PATH = join(REPO_ROOT, 'README.md');

const STATS_START = '<!-- SYNC_STATS_START -->';
const STATS_END = '<!-- SYNC_STATS_END -->';

export function parseDailyLimit(rawValue = process.env.DAILY_LIMIT) {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return 5;
  }
  const parsed = Number.parseInt(String(rawValue).trim(), 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    throw new Error(`Invalid DAILY_LIMIT "${rawValue}". Expected a positive integer.`);
  }
  return parsed;
}

export async function updateRootReadmeStats(readmePath, syncedCount, queuedCount) {
  let content = '';
  try {
    content = await readFile(readmePath, 'utf8');
  } catch {
    return;
  }

  const startIdx = content.indexOf(STATS_START);
  const endIdx = content.indexOf(STATS_END);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    return;
  }

  const statsBlock = [
    STATS_START,
    '',
    '| Metric | Count |',
    '| :--- | :--- |',
    `| Total Synced Problems | **${syncedCount}** |`,
    `| Remaining Queued Problems | **${queuedCount}** |`,
    '',
    STATS_END,
  ].join('\n');

  const updated =
    content.slice(0, startIdx) + statsBlock + content.slice(endIdx + STATS_END.length);

  if (updated !== content) {
    await writeFile(readmePath, updated, 'utf8');
  }
}

export async function runSync({ repoRoot = REPO_ROOT } = {}) {
  const dailyLimit = parseDailyLimit();
  const client = createLeetCodeClient();

  console.log('Verifying LeetCode authentication...');
  const username = await client.verifyAuth();
  console.log(`Authenticated as ${username}.`);

  const syncedPath = join(repoRoot, 'data', 'synced.json');
  const queuePath = join(repoRoot, 'data', 'queue.json');
  const readmePath = join(repoRoot, 'README.md');

  const { syncedState, queue } = await loadState({ syncedPath, queuePath });

  let candidates = [];
  if (!syncedState.historyBootstrapped) {
    console.log('Initial run detected: bootstrapping full accepted submission history...');
    candidates = await client.fetchAllAcceptedSubmissions();
    syncedState.historyBootstrapped = true;
    console.log(`Fetched ${candidates.length} unique accepted problems from history.`);
  } else {
    console.log('Fetching recent accepted submissions...');
    candidates = await client.fetchRecentAcceptedSubmissions(username, 20);
    console.log(`Fetched ${candidates.length} recent accepted problems.`);
  }

  const updatedQueue = enqueueNewSubmissions(queue, syncedState, candidates);
  const { batch, remaining } = popDailyBatch(updatedQueue, dailyLimit);

  console.log(
    `Queue size: ${updatedQueue.length}. Processing ${batch.length} problem(s) (limit: ${dailyLimit}).`
  );

  for (const item of batch) {
    const details = await client.fetchSubmissionDetails(item.submissionId, item.titleSlug);
    const { folderName } = await writeProblemFiles(repoRoot, details);
    const commitMsg = formatCommitMessage(details);
    stageAndCommit(repoRoot, [folderName], commitMsg);

    syncedState.synced[item.titleSlug] = {
      questionFrontendId: details.question.questionFrontendId,
      submissionId: details.submissionId,
      syncedAt: new Date().toISOString(),
    };
    console.log(`Synced ${folderName}: ${commitMsg}`);
  }

  await saveState({ syncedPath, queuePath, syncedState, queue: remaining });

  const totalSynced = Object.keys(syncedState.synced).length;
  await updateRootReadmeStats(readmePath, totalSynced, remaining.length);

  const stateCommitted = stageAndCommit(
    repoRoot,
    ['data/synced.json', 'data/queue.json', 'README.md'],
    `chore: update LeetSync state (${totalSynced} synced, ${remaining.length} queued)`
  );

  if (stateCommitted) {
    console.log('Committed updated state and README counters.');
  } else {
    console.log('No state changes to commit.');
  }
}

const isMainModule =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  runSync().catch((err) => {
    console.error(`\n[LeetSync Error] ${err.message}`);
    process.exitCode = 1;
  });
}
