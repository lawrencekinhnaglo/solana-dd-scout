#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { modeBanner } from "./config.js";
import { reportToJson, runDueDiligence } from "./agent.js";

function usage(): never {
  console.log(`Solana DD Scout — CoinGecko + Solana due-diligence agent

Usage:
  npm run dd -- <query> [--json] [--out <dir>]
  npm run demo:fixture
  npm run demo:live

Examples:
  DATA_MODE=live npm run dd -- BONK
  DATA_MODE=fixture npm run dd -- BONK --json
  npm run dd -- DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263

${modeBanner()}
`);
  process.exit(1);
}

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  if (!cmd || cmd === "-h" || cmd === "--help") usage();

  if (cmd === "due-diligence" || cmd === "dd") {
    const args = argv.slice(1);
    const json = args.includes("--json");
    const outIdx = args.indexOf("--out");
    const outDir = outIdx >= 0 ? args[outIdx + 1] : undefined;
    const query = args
      .filter((a, i) => a !== "--json" && a !== "--out" && !(outIdx >= 0 && i === outIdx + 1))
      .join(" ")
      .trim();
    if (!query) usage();

    console.error(modeBanner());
    console.error(`Running due diligence for: ${query}`);
    const report = await runDueDiligence(query);

    if (outDir) {
      await mkdir(outDir, { recursive: true });
      const stamp = report.generatedAt.replace(/[:.]/g, "-");
      const base = path.join(outDir, `dd-${report.coin.id}-${stamp}`);
      await writeFile(`${base}.md`, report.memoMarkdown);
      await writeFile(`${base}.json`, reportToJson(report));
      console.error(`Wrote ${base}.md and .json`);
    }

    if (json) {
      console.log(reportToJson(report));
    } else {
      console.log(report.memoMarkdown);
    }
    return;
  }

  if (cmd === "watch") {
    const query = argv.slice(1).join(" ").trim() || "BONK";
    const everyMs = Number(process.env.WATCH_EVERY_MS ?? "60000");
    console.error(modeBanner());
    console.error(`Watching ${query} every ${everyMs}ms (Ctrl+C to stop)`);
    for (;;) {
      try {
        const report = await runDueDiligence(query);
        console.log(`\n===== ${new Date().toISOString()} score=${report.riskScore} (${report.riskLabel}) price=${report.coin.currentPriceUsd} =====`);
        console.log(report.flags.map((f) => `${f.severity}:${f.code}`).join(" | ") || "(no flags)");
      } catch (err) {
        console.error("watch iteration failed:", err);
      }
      await new Promise((r) => setTimeout(r, everyMs));
    }
  }

  usage();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
