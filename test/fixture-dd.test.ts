import test from "node:test";
import assert from "node:assert/strict";

// Force fixture mode before importing agent modules that read config at call-time.
process.env.DATA_MODE = "fixture";

test("fixture due diligence returns grounded memo for BONK", async () => {
  const { runDueDiligence } = await import("../src/agent.js");
  const report = await runDueDiligence("BONK");
  assert.equal(report.dataMode, "fixture");
  assert.equal(report.coin.id, "bonk");
  assert.ok(report.solana?.mint?.startsWith("DezXAZ"));
  assert.equal(report.solana?.mintAuthority, null);
  assert.ok(report.memoMarkdown.includes("CoinGecko"));
  assert.ok(report.memoMarkdown.includes("Solana"));
  assert.ok(report.sources.some((s) => s.kind === "coingecko"));
  assert.ok(report.sources.some((s) => s.kind === "solana"));
  assert.ok(report.memoMarkdown.includes("FIXTURE") || report.sources.some((s) => !s.live));
});
