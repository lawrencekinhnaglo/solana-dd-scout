import { modeBanner } from "./config.js";
import type { DueDiligenceReport } from "./types.js";

function usd(n?: number | null): string {
  if (n == null || Number.isNaN(n)) return "n/a";
  if (Math.abs(n) >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (Math.abs(n) >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (Math.abs(n) >= 1) return `$${n.toLocaleString("en-US", { maximumFractionDigits: 4 })}`;
  return `$${n.toPrecision(4)}`;
}

function pct(n?: number | null): string {
  if (n == null || Number.isNaN(n)) return "n/a";
  return `${n.toFixed(2)}%`;
}

export function buildMemo(report: Omit<DueDiligenceReport, "memoMarkdown">): string {
  const { coin, solana, flags, riskScore, riskLabel, sources, dataMode, query, generatedAt, attribution } = report;
  const lines: string[] = [];
  lines.push(`# Due diligence memo: ${coin.name} (${coin.symbol.toUpperCase()})`);
  lines.push("");
  lines.push(`Query: \`${query}\`  `);
  lines.push(`Generated: ${generatedAt}  `);
  lines.push(`${modeBanner()}  `);
  lines.push(`Risk score: **${riskScore}/100 (${riskLabel})**`);
  lines.push("");
  lines.push("## Market snapshot (CoinGecko)");
  lines.push("");
  lines.push(`| Field | Value | Source |`);
  lines.push(`| --- | --- | --- |`);
  lines.push(`| Price | ${usd(coin.currentPriceUsd)} | CoinGecko market_data.current_price.usd |`);
  lines.push(`| Market cap | ${usd(coin.marketCapUsd)} | CoinGecko market_data.market_cap.usd |`);
  lines.push(`| FDV | ${usd(coin.fullyDilutedValuationUsd)} | CoinGecko market_data.fully_diluted_valuation.usd |`);
  lines.push(`| 24h volume | ${usd(coin.totalVolumeUsd)} | CoinGecko market_data.total_volume.usd |`);
  lines.push(`| 24h change | ${pct(coin.priceChangePercentage24h)} | CoinGecko market_data.price_change_percentage_24h |`);
  lines.push(`| 7d change | ${pct(coin.priceChangePercentage7d)} | CoinGecko market_data.price_change_percentage_7d |`);
  lines.push(`| ATH | ${usd(coin.athUsd)} (${pct(coin.athChangePercentage)} from ATH) | CoinGecko ATH fields |`);
  lines.push(`| Circulating / total / max supply | ${coin.circulatingSupply ?? "n/a"} / ${coin.totalSupply ?? "n/a"} / ${coin.maxSupply ?? "n/a"} | CoinGecko supply fields |`);
  lines.push(`| Categories | ${coin.categories.slice(0, 8).join(", ") || "n/a"} | CoinGecko categories |`);
  lines.push(`| Solana mint (CoinGecko platforms) | \`${coin.solanaMint ?? "n/a"}\` | CoinGecko platforms.solana |`);
  lines.push("");

  if (solana) {
    lines.push("## Solana on-chain checks");
    lines.push("");
    lines.push(`| Field | Value | Source |`);
    lines.push(`| --- | --- | --- |`);
    lines.push(`| Mint | \`${solana.mint}\` | input / CoinGecko platforms.solana |`);
    lines.push(`| Decimals | ${solana.decimals ?? "n/a"} | Solana getTokenSupply / getAccountInfo |`);
    lines.push(`| Supply (UI) | ${solana.supplyUi ?? "n/a"} | Solana getTokenSupply |`);
    lines.push(`| Mint authority | ${solana.mintAuthority ?? "null"} | Solana getAccountInfo (jsonParsed) |`);
    lines.push(`| Freeze authority | ${solana.freezeAuthority ?? "null"} | Solana getAccountInfo (jsonParsed) |`);
    lines.push(`| Top-10 account share | ${solana.top10SharePct != null ? pct(solana.top10SharePct) : "n/a"} | Solana getTokenLargestAccounts |`);
    lines.push(`| Holders data live? | ${solana.holdersLive ? "yes" : "no"} | ${solana.holdersNote ?? "—"} |`);
    lines.push("");
    if (solana.largestAccounts?.length) {
      lines.push("### Largest token accounts (sample)");
      lines.push("");
      for (const row of solana.largestAccounts.slice(0, 5)) {
        lines.push(
          `- \`${row.address}\` — uiAmount=${row.uiAmount ?? "n/a"} — share=${row.shareOfSupplyPct != null ? pct(row.shareOfSupplyPct) : "n/a"}`,
        );
      }
      lines.push("");
    }
  } else {
    lines.push("## Solana on-chain checks");
    lines.push("");
    lines.push("_No Solana mint available to inspect in this run._");
    lines.push("");
  }

  lines.push("## Flags");
  lines.push("");
  for (const f of flags) {
    lines.push(`- **${f.severity.toUpperCase()}** \`${f.code}\` — ${f.message} (evidence: ${f.evidence})`);
  }
  lines.push("");
  lines.push("## Agent decision");
  lines.push("");
  lines.push(
    riskLabel === "HIGH"
      ? "Decision: **Do not treat as low-risk.** High score from mint/freeze/liquidity/holder signals above. Manual review required before any action."
      : riskLabel === "ELEVATED"
        ? "Decision: **Proceed only with caution.** Elevated score — verify liquidity venues and holder distribution before acting."
        : riskLabel === "MODERATE"
          ? "Decision: **Watchlist candidate.** Core Solana authority checks look acceptable relative to peers, but this is not investment advice."
          : "Decision: **Lower relative risk on checked axes.** Still not investment advice; data can lag and RPC views are incomplete.",
  );
  lines.push("");
  lines.push("## Sources");
  lines.push("");
  for (const s of sources) {
    lines.push(`- [${s.live ? "LIVE" : "FIXTURE"}][${s.kind}] ${s.label} — ${s.endpoint}${s.note ? ` (${s.note})` : ""}`);
  }
  lines.push("");
  lines.push(attribution);
  lines.push("");
  lines.push(`_dataMode=${dataMode}_`);
  return lines.join("\n");
}
