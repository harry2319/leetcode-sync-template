import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isSolvedToday, enqueueNewSubmissions, popDailyBatch } from '../src/queue.js';

describe('queue', () => {
  it('identifies IST calendar day correctly', () => {
    // 2026-11-28T18:00:00Z is 2026-11-28T23:30:00+05:30 (same IST day)
    const now = new Date('2026-11-28T18:00:00Z');
    const sameDayTs = Math.floor(new Date('2026-11-28T10:00:00Z').getTime() / 1000);
    const prevDayTs = Math.floor(new Date('2026-11-27T10:00:00Z').getTime() / 1000);

    assert.equal(isSolvedToday(sameDayTs, now), true);
    assert.equal(isSolvedToday(prevDayTs, now), false);
  });

  it('prepends today solves to front of queue ahead of backlog', () => {
    const now = new Date('2026-11-28T18:00:00Z');
    const todayTs = Math.floor(new Date('2026-11-28T12:00:00Z').getTime() / 1000);
    const oldTs = Math.floor(new Date('2026-11-20T12:00:00Z').getTime() / 1000);

    const existingQueue = [
      { titleSlug: 'backlog-1', submissionId: '10', timestamp: oldTs, isToday: false },
      { titleSlug: 'backlog-2', submissionId: '11', timestamp: oldTs - 100, isToday: false },
    ];
    const syncedState = {
      historyBootstrapped: true,
      synced: { 'already-synced': { questionFrontendId: '1' } },
    };
    const candidates = [
      { titleSlug: 'already-synced', submissionId: '99', timestamp: todayTs },
      { titleSlug: 'today-problem', submissionId: '20', timestamp: todayTs },
      { titleSlug: 'older-new', submissionId: '15', timestamp: oldTs - 200 },
    ];

    const result = enqueueNewSubmissions(existingQueue, syncedState, candidates, now);
    assert.deepEqual(
      result.map((item) => item.titleSlug),
      ['today-problem', 'backlog-1', 'backlog-2', 'older-new']
    );
    assert.equal(result[0].isToday, true);
    assert.equal(result[3].isToday, false);
  });

  it('caps daily batch at DAILY_LIMIT', () => {
    const queue = Array.from({ length: 8 }, (_, idx) => ({
      titleSlug: `prob-${idx + 1}`,
      submissionId: String(idx + 1),
      timestamp: 1000 + idx,
      isToday: false,
    }));

    const { batch, remaining } = popDailyBatch(queue, 5);
    assert.equal(batch.length, 5);
    assert.equal(remaining.length, 3);
    assert.equal(batch[0].titleSlug, 'prob-1');
    assert.equal(remaining[0].titleSlug, 'prob-6');
  });
});
