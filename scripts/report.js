#!/usr/bin/env node
const { buildFailureReport } = require("../src/reportUtils");

function parseArgs(argv) {
  const args = { planRunId: null, testRunId: null };

  for (let i = 2; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--plan-run-id") args.planRunId = argv[i + 1];
    if (token === "--test-run-id") args.testRunId = argv[i + 1];
  }

  return args;
}

async function main() {
  const { planRunId, testRunId } = parseArgs(process.argv);

  if (!planRunId && !testRunId) {
    console.error("Usage:");
    console.error("  npm run report -- --plan-run-id <planRunId>");
    console.error("  npm run report -- --test-run-id <testRunId>");
    process.exit(1);
  }

  try {
    const report = await buildFailureReport({ planRunId, testRunId });
    const concise = report.tests.map((test) => ({
      testName: test.testName,
      status: test.status,
      failureReason: test.failureReason || "-"
    }));

    console.log(JSON.stringify({ ...report, concise }, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

main();
