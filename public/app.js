const form = document.getElementById("reportForm");
const summaryEl = document.getElementById("summary");
const controlsEl = document.getElementById("controls");
const groupingEl = document.getElementById("grouping");
const resultsEl = document.getElementById("results");
const errorEl = document.getElementById("error");
const detailModal = document.getElementById("detailModal");
const detailModalClose = document.getElementById("detailModalClose");
const detailBody = document.getElementById("detailBody");
let currentReport = null;
let currentFilter = "all";

function show(el) {
  el.classList.remove("hidden");
}

function hide(el) {
  el.classList.add("hidden");
}

function openDetailModal(message) {
  detailBody.textContent = message || "No additional detail available.";
  show(detailModal);
}

function closeDetailModal() {
  hide(detailModal);
}

// Ensure modal is closed on initial load and page refreshes.
closeDetailModal();

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function toCsvValue(value) {
  const stringValue = String(value ?? "");
  if (stringValue.includes(",") || stringValue.includes('"') || stringValue.includes("\n")) {
    return `"${stringValue.replaceAll('"', '""')}"`;
  }
  return stringValue;
}

function downloadCsv(filename, rows) {
  const csv = rows.map((row) => row.map(toCsvValue).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function renderSummary(report) {
  summaryEl.innerHTML = `
    <h2>Summary</h2>
    <p><strong>Type:</strong> ${report.reportType}</p>
    <p><strong>Input ID:</strong> ${report.inputId}</p>
    <p><strong>Total tests:</strong> ${report.totalTests}</p>
    <p><strong>Failed tests:</strong> ${report.failedTests}</p>
    <p><strong>Generated at:</strong> ${report.generatedAt}</p>
  `;
  show(summaryEl);
}

function getFilteredTests(tests, filter) {
  const isFailed = (test) => {
    const status = String(test.status || "").toUpperCase();
    return status.includes("FAIL") || status === "SKIPPED";
  };
  const isPassed = (test) => {
    const status = String(test.status || "").toUpperCase();
    return status.includes("PASS") || status === "COMPLETED";
  };
  if (filter === "failed") return tests.filter((test) => isFailed(test));
  if (filter === "passed") return tests.filter((test) => isPassed(test));
  return tests;
}

function isPassedStatus(statusValue) {
  const status = String(statusValue || "").toUpperCase();
  return status.includes("PASS") || status === "COMPLETED";
}

function renderControls() {
  controlsEl.innerHTML = `
    <h2>Controls</h2>
    <div class="controls-row">
      <label for="statusFilter">Status filter</label>
      <select id="statusFilter">
        <option value="all" ${currentFilter === "all" ? "selected" : ""}>All</option>
        <option value="failed" ${currentFilter === "failed" ? "selected" : ""}>Failed only</option>
        <option value="passed" ${currentFilter === "passed" ? "selected" : ""}>Passed only</option>
      </select>
      <button id="downloadCsvButton" type="button">Export CSV</button>
    </div>
  `;
  show(controlsEl);

  document.getElementById("statusFilter").addEventListener("change", (event) => {
    currentFilter = event.target.value;
    renderResults(currentReport);
    renderGrouping(currentReport);
  });

  document.getElementById("downloadCsvButton").addEventListener("click", () => {
    const tests = getFilteredTests(currentReport.tests, currentFilter);
    const rows = [
      [
        "testName",
        "status",
        "scenarioId",
        "scenarioName",
        "failedStepNumber",
        "failureReason",
        "failureReasonTooltip",
        "testRunUrl",
        "testRunId",
        "testId",
        "planRunId",
        "startedAt",
        "endedAt"
      ],
      ...tests.map((test) => [
        test.testName || "",
        test.status || "",
        test.scenarioId || "",
        test.scenarioName || "",
        test.failedStepNumber != null ? String(test.failedStepNumber) : "",
        test.failureReason || "",
        test.failureReasonTooltip || "",
        test.testRunUrl || "",
        test.testRunId || "",
        test.testId || "",
        test.planRunId || "",
        test.startedAt || "",
        test.endedAt || ""
      ])
    ];
    downloadCsv(`mabl-report-${currentReport.inputId}-${currentFilter}.csv`, rows);
  });
}

function renderGrouping(report) {
  const tests = getFilteredTests(report.tests, currentFilter);
  const groups = tests.reduce((acc, test) => {
    const key = (test.failureReason || "No failure reason").trim();
    if (!acc[key]) acc[key] = { count: 0, tests: [] };
    acc[key].count += 1;
    acc[key].tests.push(test.testName || "Unnamed test");
    return acc;
  }, {});

  const items = Object.entries(groups)
    .sort((a, b) => b[1].count - a[1].count)
    .map(
      ([reason, info]) => `
      <tr>
        <td>${reason}</td>
        <td>${info.count}</td>
        <td>${info.tests.join(", ")}</td>
      </tr>
    `
    )
    .join("");

  groupingEl.innerHTML = `
    <h2>Grouped by root cause</h2>
    <table>
      <thead>
        <tr>
          <th>Failure reason</th>
          <th>Count</th>
          <th>Tests</th>
        </tr>
      </thead>
      <tbody>${items || "<tr><td>-</td><td>0</td><td>-</td></tr>"}</tbody>
    </table>
  `;
  show(groupingEl);
}

function renderResults(report) {
  const tests = getFilteredTests(report.tests, currentFilter);
  const rows = tests
    .map(
      (test, index) => {
        const statusText = escapeHtml(test.status || "-");
        const reasonText = isPassedStatus(test.status) ? "&#10003;" : escapeHtml(test.failureReason || "-");
        const linkHtml = test.testRunUrl
          ? `<a href="${escapeHtml(test.testRunUrl)}" target="_blank" rel="noopener noreferrer">Open</a>`
          : "-";
        const detailText = test.failureReasonTooltip || "";
        const detailButton = detailText
          ? `<button type="button" class="detail-btn" data-row="${index}" aria-label="Show detail">View</button>`
          : "-";
        const stepCell =
          test.failedStepNumber != null ? escapeHtml(String(test.failedStepNumber)) : "—";
        return `
      <tr>
        <td>${escapeHtml(test.testName || "-")}</td>
        <td>${statusText}</td>
        <td>${escapeHtml(test.scenarioName || test.scenarioId || "-")}</td>
        <td>${stepCell}</td>
        <td>${linkHtml}</td>
        <td>${reasonText}</td>
        <td>${detailButton}</td>
      </tr>
    `;
      }
    )
    .join("");

  resultsEl.innerHTML = `
    <h2>Tests</h2>
    <table>
      <thead>
        <tr>
          <th>Test</th>
          <th>Status</th>
          <th>Scenario</th>
          <th>Failed step</th>
          <th>Link</th>
          <th>Failure reason</th>
          <th>Detail</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
  show(resultsEl);
}

resultsEl.addEventListener("click", (event) => {
  const button = event.target.closest(".detail-btn");
  if (!button || !currentReport) return;
  const tests = getFilteredTests(currentReport.tests, currentFilter);
  const index = Number(button.dataset.row);
  const selected = tests[index];
  openDetailModal(selected?.failureReasonTooltip || "No additional detail available.");
});

detailModalClose.addEventListener("click", () => {
  closeDetailModal();
});

detailModal.addEventListener("click", (event) => {
  if (event.target === detailModal) closeDetailModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeDetailModal();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  hide(errorEl);
  hide(summaryEl);
  hide(controlsEl);
  hide(groupingEl);
  hide(resultsEl);

  const planRunId = document.getElementById("planRunId").value.trim();

  if (!planRunId) {
    errorEl.textContent = "Provide a Plan Run ID.";
    show(errorEl);
    return;
  }

  const params = new URLSearchParams();
  if (planRunId) params.set("planRunId", planRunId);

  try {
    const response = await fetch(`/api/report?${params.toString()}`);
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Unknown error");
    currentReport = payload;
    currentFilter = "all";
    renderSummary(payload);
    renderControls();
    renderGrouping(payload);
    renderResults(payload);
  } catch (error) {
    errorEl.textContent = error.message;
    show(errorEl);
  }
});
