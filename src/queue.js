import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const IST_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Returns true if the given Unix timestamp (seconds) falls on today's IST date.
 */
export function isSolvedToday(timestampSeconds, now = new Date()) {
  if (!timestampSeconds) return false;
  const subDate = IST_DATE_FORMATTER.format(new Date(Number(timestampSeconds) * 1000));
  const todayDate = IST_DATE_FORMATTER.format(now);
  return subDate === todayDate;
}

/**
 * Loads synced.json and queue.json from disk.
 */
export async function loadState({ syncedPath, queuePath }) {
  const [syncedRaw, queueRaw] = await Promise.all([
    readFile(syncedPath, 'utf8'),
    readFile(queuePath, 'utf8'),
  ]);

  const syncedState = JSON.parse(syncedRaw);
  const queue = JSON.parse(queueRaw);

  return {
    syncedState: {
      historyBootstrapped: Boolean(syncedState.historyBootstrapped),
      synced: syncedState.synced || {},
    },
    queue: Array.isArray(queue) ? queue : [],
  };
}

/**
 * Persists synced.json and queue.json to disk.
 */
export async function saveState({ syncedPath, queuePath, syncedState, queue }) {
  await Promise.all([
    mkdir(dirname(syncedPath), { recursive: true }),
    mkdir(dirname(queuePath), { recursive: true }),
  ]);

  await Promise.all([
    writeFile(syncedPath, `${JSON.stringify(syncedState, null, 2)}\n`, 'utf8'),
    writeFile(queuePath, `${JSON.stringify(queue, null, 2)}\n`, 'utf8'),
  ]);
}

/**
 * Merges newly fetched accepted submissions into the pending queue.
 * - Skips problems already in syncedState.synced.
 * - Inserts newly solved problems from today at the FRONT of the queue.
 * - Keeps older backlog problems behind them.
 */
export function enqueueNewSubmissions(queue, syncedState, candidates, now = new Date()) {
  const syncedMap = syncedState?.synced || {};
  const existingIndexBySlug = new Map(queue.map((item, idx) => [item.titleSlug, idx]));

  const updatedQueue = queue.map((item) => ({ ...item }));
  const frontAdditions = [];
  const backlogAdditions = [];
  const promotedSlugs = new Set();

  for (const candidate of candidates) {
    const { titleSlug, submissionId, timestamp } = candidate;
    if (!titleSlug || syncedMap[titleSlug]) continue;

    const today = isSolvedToday(timestamp, now);
    const existingIdx = existingIndexBySlug.get(titleSlug);

    if (existingIdx !== undefined) {
      const existing = updatedQueue[existingIdx];
      if (Number(timestamp) > Number(existing.timestamp || 0)) {
        existing.submissionId = String(submissionId);
        existing.timestamp = Number(timestamp);
        existing.isToday = today;
        if (today) {
          promotedSlugs.add(titleSlug);
        }
      }
      continue;
    }

    const entry = {
      titleSlug,
      submissionId: String(submissionId),
      timestamp: Number(timestamp),
      isToday: today,
    };

    if (today) {
      frontAdditions.push(entry);
    } else {
      backlogAdditions.push(entry);
    }
  }

  const promoted = updatedQueue.filter((item) => promotedSlugs.has(item.titleSlug));
  const remainingExisting = updatedQueue.filter((item) => !promotedSlugs.has(item.titleSlug));

  frontAdditions.sort((a, b) => Number(b.timestamp) - Number(a.timestamp));
  backlogAdditions.sort((a, b) => Number(b.timestamp) - Number(a.timestamp));

  return [...frontAdditions, ...promoted, ...remainingExisting, ...backlogAdditions];
}

/**
 * Pops up to `limit` items from the front of the queue.
 */
export function popDailyBatch(queue, limit = 5) {
  const count = Math.max(0, Number(limit) || 0);
  return {
    batch: queue.slice(0, count),
    remaining: queue.slice(count),
  };
}
