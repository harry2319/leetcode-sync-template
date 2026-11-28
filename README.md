# leetcode-ai-sync

Zero-dependency Node.js (ES Modules) + GitHub Actions tool that automatically syncs accepted LeetCode submissions every night at **11:30 PM IST (18:00 UTC)**, strictly capped at **5 problems per day**.

## Sync Status

<!-- SYNC_STATS_START -->

| Metric | Count |
| :--- | :--- |
| Total Synced Problems | **12** |
| Remaining Queued Problems | **93** |

<!-- SYNC_STATS_END -->

## How It Works

1. **Initial History Bootstrap**: On the first run, all past accepted submissions are fetched via LeetCode's GraphQL API, deduplicated (keeping the most recent accepted submission per problem), and stored in [`data/queue.json`](data/queue.json).
2. **Nightly Drip (5/day)**: Every night at 11:30 PM IST (`0 18 * * *` UTC), newly solved problems from today are placed at the **front** of the queue ahead of older backlog items, and up to `DAILY_LIMIT` (default `5`) problems are committed individually.
3. **Zero External APIs**: Uses only Node.js built-ins and LeetCode's GraphQL endpoint.

See [SETUP.md](SETUP.md) to deploy your own copy in 3 minutes.
