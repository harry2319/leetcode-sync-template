# Setup Guide

Follow these steps to set up your own autonomous nightly LeetCode sync repository in under 3 minutes.

## 1. Create Your Repository
1. Click **Use this template** -> **Create a new repository** on GitHub.
2. Clone it locally only if you want to inspect files—everything runs directly in GitHub Actions.

## 2. Grab Your LeetCode Cookies
1. Log in to [leetcode.com](https://leetcode.com) in your browser.
2. Open Developer Tools (`F12` or `Cmd+Opt+I` on macOS).
3. Go to **Application** (Chrome/Edge) or **Storage** (Firefox) -> **Cookies** -> `https://leetcode.com`.
4. Copy the values of:
   - `LEETCODE_SESSION`
   - `csrftoken`

## 3. Add GitHub Repository Secrets
1. In your new GitHub repository, open **Settings** -> **Secrets and variables** -> **Actions**.
2. Under **Repository secrets**, click **New repository secret** and add:
   - Name: `LEETCODE_SESSION` -> Value: `<your LEETCODE_SESSION cookie>`
   - Name: `LEETCODE_CSRF` -> Value: `<your csrftoken cookie>`
3. *(Optional)* Under the **Variables** tab, add `DAILY_LIMIT` (defaults to `5` if omitted).

## 4. Enable Workflow Write Permissions
1. Go to **Settings** -> **Actions** -> **General**.
2. Scroll down to **Workflow permissions**.
3. Select **Read and write permissions** and click **Save**.

## 5. Bootstrap & Run
1. Open the **Actions** tab in your repository.
2. Select **Nightly LeetCode Sync** -> **Run workflow** to trigger your initial history bootstrap.
3. On the first run, the tool fetches all your past accepted submissions, queues them in `data/queue.json`, and syncs the first 5 problems.
4. Every night at **11:30 PM IST (18:00 UTC)**, it automatically syncs up to 5 problems—always prioritizing problems you solved today ahead of older backlog items.

> **Note:** LeetCode session cookies expire periodically. If the workflow fails with an authentication error, refresh `LEETCODE_SESSION` and `LEETCODE_CSRF` in your Repository Secrets.
