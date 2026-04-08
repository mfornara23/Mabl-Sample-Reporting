const { getPlanRunSummary, getTestRunSummary } = require("./mablApi");

function toArray(value) {
  return Array.isArray(value) ? value : [];
}

function firstTruthy(values) {
  return values.find(Boolean);
}

function pickFailedStepNumber(testRun) {
  const fromSummary = firstTruthy([
    testRun?.failure_summary?.step_number,
    testRun?.failure_summary?.stepNumber
  ]);
  if (fromSummary != null && fromSummary !== "") {
    const n = Number(fromSummary);
    return Number.isFinite(n) ? n : null;
  }

  const stepCandidates = toArray(testRun?.steps).filter((step) =>
    String(step?.status || "").toUpperCase().includes("FAIL")
  );
  const first = stepCandidates[0];
  if (!first) return null;
  const fromStep = firstTruthy([
    first.step_number,
    first.stepNumber,
    first.index,
    first.stepIndex
  ]);
  if (fromStep == null || fromStep === "") return null;
  const n = Number(fromStep);
  return Number.isFinite(n) ? n : null;
}

function pickFailureInfo(testRun) {
  if (testRun?.failure_analysis?.headline) {
    return {
      reason: String(testRun.failure_analysis.headline),
      tooltip: testRun?.failure_analysis?.summary ? String(testRun.failure_analysis.summary) : null
    };
  }

  const direct = firstTruthy([
    testRun?.failureReason,
    testRun?.failure_message,
    testRun?.failure_summary?.error,
    testRun?.failure_summary?.assert_failure?.reason,
    testRun?.errorMessage,
    testRun?.error,
    testRun?.message,
    testRun?.outcomeMessage
  ]);
  if (direct) return { reason: String(direct), tooltip: null };

  const stepCandidates = toArray(testRun?.steps).filter((step) =>
    String(step?.status || "").toUpperCase().includes("FAIL")
  );
  const stepReason = stepCandidates
    .map((step) =>
      firstTruthy([step?.failureReason, step?.errorMessage, step?.message, step?.error])
    )
    .find(Boolean);

  return stepReason
    ? { reason: String(stepReason), tooltip: null }
    : { reason: "No explicit failure reason was returned by the API.", tooltip: null };
}

function normalizeTestRun(testRun, parentPlanRunId) {
  const derivedStatus = testRun?.success === false ? "FAILED" : testRun?.success === true ? "PASSED" : null;
  const status = String(
    firstTruthy([testRun?.status, testRun?.result, testRun?.outcome, testRun?.state, derivedStatus]) || "UNKNOWN"
  ).toUpperCase();

  const isPassedStatus = status.includes("PASS") || status === "COMPLETED";
  const failureInfo = isPassedStatus ? null : pickFailureInfo(testRun);
  const failedStepNumber = isPassedStatus ? null : pickFailedStepNumber(testRun);
  const scenarioId = firstTruthy([
    testRun?.scenarioId,
    testRun?.scenario_id,
    testRun?.dataTableScenarioId,
    testRun?.data_table_scenario_id,
    testRun?.dataTableScenario?.id,
    testRun?.data_table_scenario?.id
  ]);
  const scenarioName = firstTruthy([
    testRun?.scenarioName,
    testRun?.scenario_name,
    testRun?.dataTableScenarioName,
    testRun?.data_table_scenario_name,
    testRun?.dataTableScenario?.name,
    testRun?.data_table_scenario?.name
  ]);

  return {
    planRunId: parentPlanRunId || testRun?.planRunId || testRun?.plan_run_id || null,
    testRunId:
      firstTruthy([testRun?.id, testRun?.testRunId, testRun?.test_run_id, testRun?.runId]) || null,
    testId: firstTruthy([testRun?.testId, testRun?.test_id]) || null,
    testName: firstTruthy([testRun?.testName, testRun?.test_name, testRun?.name, testRun?.test?.name]) || "Unnamed test",
    testRunUrl: firstTruthy([testRun?.testRunAppUrl, testRun?.test_run_app_url]) || null,
    status,
    scenarioId: scenarioId || null,
    scenarioName: scenarioName || null,
    failedStepNumber,
    failureReason: failureInfo?.reason || null,
    failureReasonTooltip: failureInfo?.tooltip || null,
    startedAt:
      firstTruthy([testRun?.startedAt, testRun?.startTime, testRun?.start_time, testRun?.createdTime]) ||
      null,
    endedAt:
      firstTruthy([testRun?.endedAt, testRun?.endTime, testRun?.end_time, testRun?.completedTime]) || null
  };
}

function extractTestRunsFromPlanRun(planRunPayload) {
  const candidates = [
    ...toArray(planRunPayload?.testRuns),
    ...toArray(planRunPayload?.test_runs),
    ...toArray(planRunPayload?.test_results),
    ...toArray(planRunPayload?.runs),
    ...toArray(planRunPayload?.results)
  ];
  return candidates;
}

async function buildPlanRunFailureReport(planRunId) {
  const planRun = await getPlanRunSummary(planRunId);
  const baseTestRuns = extractTestRunsFromPlanRun(planRun);

  // Enrich each test run with detailed run data when test_run_id exists.
  const detailedRuns = await Promise.all(
    baseTestRuns.map(async (baseRun) => {
      const id = firstTruthy([baseRun?.test_run_id, baseRun?.testRunId, baseRun?.id]);
      if (!id) return baseRun;
      try {
        const detailed = await getTestRunSummary(id);
        return { ...baseRun, ...detailed };
      } catch {
        return baseRun;
      }
    })
  );

  const normalized = detailedRuns.map((run) => normalizeTestRun(run, planRunId));
  const failed = normalized.filter((run) => run.status.includes("FAIL"));

  return {
    reportType: "planRun",
    inputId: planRunId,
    generatedAt: new Date().toISOString(),
    totalTests: normalized.length,
    failedTests: failed.length,
    tests: normalized
  };
}

async function buildTestRunFailureReport(testRunId) {
  const testRun = await getTestRunSummary(testRunId);
  const normalized = normalizeTestRun(testRun, testRun?.planRunId || null);

  return {
    reportType: "testRun",
    inputId: testRunId,
    generatedAt: new Date().toISOString(),
    totalTests: 1,
    failedTests: normalized.status.includes("FAIL") ? 1 : 0,
    tests: [normalized]
  };
}

async function buildFailureReport({ planRunId, testRunId }) {
  if (!planRunId && !testRunId) {
    throw new Error("Provide either planRunId or testRunId.");
  }
  if (planRunId) return buildPlanRunFailureReport(planRunId);
  return buildTestRunFailureReport(testRunId);
}

module.exports = {
  buildFailureReport,
  buildPlanRunFailureReport,
  buildTestRunFailureReport
};
