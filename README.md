# Mabl Reporting

Simple utility + script + UI to get concise failure reasons for mabl plan runs and test runs.

## What this project includes

- Utilities to call mabl reporting endpoints:
  - `GET /results/planRun/{plan_run_id}`
  - `GET /results/testRun/{test_run_id}`
- A CLI script to generate a concise report in one place.
- A minimal web UI to search by plan run id and display test failures.
- UI features:
  - Status filter (`All`, `Failed only`, `Passed only`)
  - CSV export for the current filtered view
  - Grouping by root cause (failure reason frequency + impacted tests)

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create env file:

```bash
cp .env.example .env
```

3. Fill values in `.env`:

- `MABL_USERNAME`
- `MABL_API_KEY`
- `MABL_BASE_URL` (default: `https://api.mabl.com`)
- `PORT` (default: `3000`)

## Run web interface

```bash
npm start
```

Open `http://localhost:3000`.

## Run CLI report

By plan run:

```bash
npm run report -- --plan-run-id <PLAN_RUN_ID>
```

How to get `PLAN_RUN_ID` in mabl:

1. Go to **Test Plans** in your mabl workspace.
2. Open the specific plan run you want to analyze.
3. Copy the ID from the URL segment after `/output/plan-runs/`.

Example:

- Plan run URL: [mabl dashboard](https://app.mabl.com/workspaces/BNwKT5QIIpPNd5z5Enqo6Q-w/output/plan-runs/PVUD88LMCaNYg7VEi6iSPQ-pr)
- Extracted `PLAN_RUN_ID`: `PVUD88LMCaNYg7VEi6iSPQ-pr`

By test run:

```bash
npm run report -- --test-run-id <TEST_RUN_ID>
```

Note: the web UI supports Plan Run ID only. Test Run ID is still available through the CLI/API utility.

## Notes

- The mabl docs site content is dynamic, so this project uses the confirmed documented endpoints and robust field extraction logic to build concise failure reasons.
