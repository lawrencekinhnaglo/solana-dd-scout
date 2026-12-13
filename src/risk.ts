import type { CoinGeckoMarketSnapshot, RiskFlag, SolanaMintInsight } from "./types.js";

export function scoreRisk(coin: CoinGeckoMarketSnapshot, solana?: SolanaMintInsight): {
  score: number;
  label: string;
  flags: RiskFlag[];
} {
  const flags: RiskFlag[] = [];
  let score = 35; // baseline

  if (!coin.solanaMint && !solana?.mint) {
    flags.push({
      code: "NO_SOLANA_MINT",
      severity: "high",
      message: "No Solana mint linked on CoinGecko platforms",
      evidence: "platforms.solana missing",
    });
    score += 25;
  }

  if (solana) {
    if (solana.mintAuthority) {
      flags.push({
        code: "MINT_AUTHORITY_LIVE",
        severity: "high",
        message: "Mint authority is still set — supply can be inflated",
        evidence: `mintAuthority=${solana.mintAuthority}`,
      });
      score += 30;
    } else {
      flags.push({
        code: "MINT_AUTHORITY_REVOKED",
        severity: "info",
        message: "Mint authority is null (revoked / renounced)",
        evidence: "mintAuthority=null",
      });
      score -= 8;
    }

    if (solana.freezeAuthority) {
      flags.push({
        code: "FREEZE_AUTHORITY_LIVE",
        severity: "watch",
        message: "Freeze authority is still set — accounts can be frozen",
        evidence: `freezeAuthority=${solana.freezeAuthority}`,
      });
      score += 12;
    } else {
      flags.push({
        code: "FREEZE_AUTHORITY_REVOKED",
        severity: "info",
        message: "Freeze authority is null",
        evidence: "freezeAuthority=null",
      });
      score -= 4;
    }

    if (solana.top10SharePct != null && solana.holdersLive) {
      if (solana.top10SharePct >= 70) {
        flags.push({
          code: "HOLDER_CONCENTRATION_HIGH",
          severity: "high",
          message: "Top 10 token accounts hold a large share of supply",
          evidence: `top10SharePct=${solana.top10SharePct.toFixed(2)}`,
        });
        score += 20;
      } else if (solana.top10SharePct >= 40) {
        flags.push({
          code: "HOLDER_CONCENTRATION_WATCH",
          severity: "watch",
          message: "Top 10 token accounts concentration is elevated",
          evidence: `top10SharePct=${solana.top10SharePct.toFixed(2)}`,
        });
        score += 10;
      }
    } else if (solana.holdersNote) {
      flags.push({
        code: "HOLDERS_UNAVAILABLE",
        severity: "info",
        message: "Largest-account concentration not verified in this run",
        evidence: solana.holdersNote,
      });
    }
  }

  const vol = coin.totalVolumeUsd ?? 0;
  const mcap = coin.marketCapUsd ?? 0;
  if (mcap > 0) {
    const volRatio = vol / mcap;
    if (volRatio < 0.005) {
      flags.push({
        code: "THIN_LIQUIDITY",
        severity: "watch",
        message: "24h volume is low relative to market cap",
        evidence: `vol/mcap=${(volRatio * 100).toFixed(3)}%`,
      });
      score += 10;
    }
  } else {
    flags.push({
      code: "NO_MARKET_CAP",
      severity: "watch",
      message: "Market cap missing from CoinGecko snapshot",
      evidence: "market_cap.usd missing",
    });
    score += 8;
  }

  if ((coin.priceChangePercentage24h ?? 0) <= -20) {
    flags.push({
      code: "SHARP_DRAWDOWN_24H",
      severity: "watch",
      message: "Price down sharply over 24h",
      evidence: `price_change_percentage_24h=${coin.priceChangePercentage24h}`,
    });
    score += 6;
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const label = score >= 70 ? "HIGH" : score >= 45 ? "ELEVATED" : score >= 25 ? "MODERATE" : "LOWER";
  return { score, label, flags };
}
