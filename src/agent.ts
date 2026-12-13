import { config, modeBanner } from "./config.js";
import { fetchCoin, resolveCoinId } from "./coingecko.js";
import { buildMemo } from "./memo.js";
import { scoreRisk } from "./risk.js";
import { inspectMint } from "./solana.js";
import type { DueDiligenceReport, SourceRef } from "./types.js";

export const ATTRIBUTION =
  "Market data by CoinGecko API (https://www.coingecko.com/en/api). This product is not affiliated with CoinGecko. Not investment advice.";

export async function runDueDiligence(query: string): Promise<DueDiligenceReport> {
  const generatedAt = new Date().toISOString();
  const sources: SourceRef[] = [];

  const resolved = await resolveCoinId(query);
  sources.push(...resolved.sources);

  const { coin, source: coinSrc } = await fetchCoin(resolved.id);
  sources.push(coinSrc);

  const mint = resolved.mintHint || coin.solanaMint;
  let solana;
  if (mint) {
    const inspected = await inspectMint(mint);
    solana = inspected.insight;
    sources.push(...inspected.sources);
  }

  const { score, label, flags } = scoreRisk(coin, solana);
  const base = {
    query,
    generatedAt,
    dataMode: config.dataMode,
    coin,
    solana,
    riskScore: score,
    riskLabel: label,
    flags,
    sources,
    attribution: ATTRIBUTION,
  };
  const memoMarkdown = buildMemo(base);
  return { ...base, memoMarkdown };
}

export function reportToJson(report: DueDiligenceReport): string {
  return JSON.stringify(
    {
      banner: modeBanner(),
      query: report.query,
      generatedAt: report.generatedAt,
      dataMode: report.dataMode,
      riskScore: report.riskScore,
      riskLabel: report.riskLabel,
      coin: report.coin,
      solana: report.solana,
      flags: report.flags,
      sources: report.sources,
      attribution: report.attribution,
      memoMarkdown: report.memoMarkdown,
    },
    null,
    2,
  );
}
