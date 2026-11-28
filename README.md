cat << 'EOF' > README.md
# LeetCode Auto-Sync (Smart Daily Drip)

> **🚀 READY TO START? READ THE [COMPLETE STEP-BY-STEP SETUP GUIDE (SETUP.md)](./SETUP.md) TO CONFIGURE YOUR ACCOUNT IN 2 MINUTES!**

A zero-dependency, completely autonomous GitHub Actions tool that syncs your accepted LeetCode submissions directly to GitHub every night—no browser extensions, no external API keys, and zero manual effort after setup.

## Why Use This?

* **100% Hands-Free Automation:** Runs silently on GitHub's cloud servers every night at **11:30 PM IST (18:00 UTC)**. Your laptop doesn't even need to be turned on.
* **Smart Daily Drip Queue (Even Consistency):** Already solved hundreds of problems? Instead of dumping all 500+ solutions in one massive commit, it queues your past history and drips a fixed number per day (`DAILY_LIMIT`, default `5`), prioritizing any new problems you solved that day.
* **Clean, Portfolio-Ready Structure:** Every problem gets its own zero-padded folder containing your raw accepted code and a formatted `README.md` with the official problem statement, examples, and constraints.
* **Runtime & Memory Stats in Commits:** Each problem is committed individually with your exact LeetCode performance metrics (e.g., `Time: 3 ms (85.91%), Space: 13.6 MB (75.00%) - LeetSync`).
* **Zero External Dependencies:** Built with pure Node.js (`>=20`, ES Modules) and native `fetch`—fast execution (~10 seconds per run) with zero `node_modules` bloat.

## Repository Structure

```text
├── .github/workflows/nightly-sync.yml   # Automated nightly scheduler
├── src/                                 # Sync engine, GraphQL client, queue & formatter
├── data/
│   ├── queue.json                         # Remaining backlog problems waiting to drip
│   └── synced.json                        # Tracks already-synced problems to prevent duplicates
├── 0001-two-sum/                          # Auto-generated problem folder
│   ├── 0001-two-sum.cpp                   # Your raw accepted source code
│   └── README.md                          # Official problem description, examples & constraints
├── SETUP.md                               # Step-by-step setup guide
└── README.md                              # Project overview
