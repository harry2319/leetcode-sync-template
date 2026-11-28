import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createLeetCodeClient } from '../src/leetcode.js';

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('leetcode client', () => {
  it('throws a loud error when cookies are missing', () => {
    assert.throws(
      () => createLeetCodeClient({ session: '', csrf: '' }),
      /AUTHENTICATION ERROR: Missing LEETCODE_SESSION or LEETCODE_CSRF/
    );
  });

  it('throws a loud error when userStatus reports not signed in', async () => {
    const client = createLeetCodeClient({
      session: 'expired',
      csrf: 'expired',
      fetchImpl: async () =>
        jsonResponse({ data: { userStatus: { isSignedIn: false, username: null } } }),
    });

    await assert.rejects(() => client.verifyAuth(), /AUTHENTICATION FAILED/);
  });

  it('paginates submissionList and deduplicates keeping most recent AC per problem', async () => {
    let callCount = 0;
    const client = createLeetCodeClient({
      session: 'valid',
      csrf: 'valid',
      pageDelayMs: 0,
      fetchImpl: async () => {
        callCount += 1;
        if (callCount === 1) {
          return jsonResponse({
            data: {
              submissionList: {
                hasNext: true,
                submissions: [
                  {
                    id: '200',
                    title: 'Two Sum',
                    titleSlug: 'two-sum',
                    statusDisplay: 'Accepted',
                    timestamp: '1700000200',
                  },
                  {
                    id: '199',
                    title: 'Two Sum',
                    titleSlug: 'two-sum',
                    statusDisplay: 'Wrong Answer',
                    timestamp: '1700000150',
                  },
                ],
              },
            },
          });
        }
        return jsonResponse({
          data: {
            submissionList: {
              hasNext: false,
              submissions: [
                {
                  id: '150',
                  title: 'Two Sum',
                  titleSlug: 'two-sum',
                  statusDisplay: 'Accepted',
                  timestamp: '1700000100',
                },
                {
                  id: '140',
                  title: 'Add Two Numbers',
                  titleSlug: 'add-two-numbers',
                  statusDisplay: 'Accepted',
                  timestamp: '1700000050',
                },
              ],
            },
          },
        });
      },
    });

    const results = await client.fetchAllAcceptedSubmissions();
    assert.equal(callCount, 2);
    assert.equal(results.length, 2);
    const twoSum = results.find((r) => r.titleSlug === 'two-sum');
    assert.equal(twoSum.submissionId, '200');
  });
});
