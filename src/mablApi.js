require("dotenv").config();

const DEFAULT_BASE_URL = process.env.MABL_BASE_URL || "https://api.mabl.com";

function getBasicAuthHeader() {
  const username = process.env.MABL_USERNAME;
  const apiKey = process.env.MABL_API_KEY;

  if (!username || !apiKey) {
    throw new Error("Missing MABL_USERNAME or MABL_API_KEY in environment.");
  }

  const encoded = Buffer.from(`${username}:${apiKey}`).toString("base64");
  return `Basic ${encoded}`;
}

async function mablGet(pathname) {
  const url = `${DEFAULT_BASE_URL}${pathname}`;
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: getBasicAuthHeader(),
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Mabl API ${response.status} ${response.statusText}: ${body}`);
  }

  return response.json();
}

async function getPlanRunSummary(planRunId) {
  if (!planRunId) throw new Error("planRunId is required.");
  return mablGet(`/results/planRun/${encodeURIComponent(planRunId)}`);
}

async function getTestRunSummary(testRunId) {
  if (!testRunId) throw new Error("testRunId is required.");
  return mablGet(`/results/testRun/${encodeURIComponent(testRunId)}`);
}

module.exports = {
  getPlanRunSummary,
  getTestRunSummary
};
