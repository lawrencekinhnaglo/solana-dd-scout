export type DataMode = "live" | "fixture";

function env(name: string, fallback = ""): string {
  return (process.env[name] ?? fallback).trim();
}

export const config = {
  dataMode: (env("DATA_MODE", "live").toLowerCase() === "fixture" ? "fixture" : "live") as DataMode,
  coingeckoBaseUrl: env("COINGECKO_BASE_URL", "https://api.coingecko.com/api/v3").replace(/\/$/, ""),
  coingeckoApiKey: env("COINGECKO_API_KEY", ""),
  coingeckoMinIntervalMs: Number(env("COINGECKO_MIN_INTERVAL_MS", "1500")) || 1500,
  solanaRpcUrl: env("SOLANA_RPC_URL", "https://api.mainnet-beta.solana.com"),
  port: Number(env("PORT", "8787")) || 8787,
  fixturesDir: new URL("../fixtures/", import.meta.url),
};

export function modeBanner(): string {
  if (config.dataMode === "fixture") {
    return "DATA MODE: FIXTURE (cached/offline JSON — not live market data)";
  }
  return "DATA MODE: LIVE (CoinGecko public API + Solana RPC — no paid key required)";
}
