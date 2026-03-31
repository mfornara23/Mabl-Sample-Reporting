const express = require("express");
const path = require("path");
const { buildFailureReport } = require("./reportUtils");

const app = express();
const port = Number(process.env.PORT || 3000);

app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));

app.get("/api/report", async (req, res) => {
  const planRunId = req.query.planRunId ? String(req.query.planRunId) : null;
  const testRunId = req.query.testRunId ? String(req.query.testRunId) : null;

  try {
    const report = await buildFailureReport({ planRunId, testRunId });
    res.json(report);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.listen(port, () => {
  console.log(`Mabl reporting UI running on http://localhost:${port}`);
});
