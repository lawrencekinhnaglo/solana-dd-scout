import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import type { CoinGeckoMarketSnapshot, SourceRef } from "./types.js";

let lastCallAt = 0;

async function sleep(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
}

async function throttle() {
  const wait = config.coingeckoMinIntervalMs - (Date.now() - lastCallAt);
  if (wait > 0) await sleep(wait);
  lastCallAt = Date.now();
}

function fixturesRoot(): string {
  return fileURLToPath(config.fixturesDir);
}

async function readFixture(rel: string): Promise<unknown> {
  const full = path.join(fixturesRoot(), "coingecko", rel);
  const raw = await readFile(full, "utf8");
  return JSON.parse(raw);
}

async function cgFetch<T>(pathname: string, fixtureRel?: string): Promise<{ data: T; source: SourceRef }> {
  const fetchedAt = new Date().toISOString();
  if (config.dataMode === "fixture") {
    if (!fixtureRel) throw new Error(`No fixture mapping for ${pathname}`);
    const data = (await readFixture(fixtureRel)) as T;
    return {
      data,
      source: {
        label: `CoinGecko fixture:${fixtureRel}`,
        kind: "coingecko",
        endpoint: pathname,
        live: false,
        fetchedAt,
        note: "Loaded from local fixtures — not live",
      },
    };
  }

  await throttle();
  const url = `${config.coingeckoBaseUrl}${pathname}`;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (config.coingeckoApiKey) {
    // Demo/Pro header styles; public tier ignores unknown headers.
    headers["x-cg-demo-api-key"] = config.coingeckoApiKey;
    headers["x-cg-pro-api-key"] = config.coingeckoApiKey;
  }
  const res = await fetch(url, { headers });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`CoinGecko ${res.status} for ${pathname}: ${text.slice(0, 240)}`);
  }
  return {
    data: JSON.parse(text) as T,
    source: {
      label: `CoinGecko ${pathname}`,
      kind: "coingecko",
      endpoint: url,
      live: true,
      fetchedAt,
    },
  };
}

type SearchResp = {
  coins: Array<{ id: string; name: string; symbol: string; market_cap_rank?: number | null }>;
};

type CoinResp = {
  id: string;
  symbol: string;
  name: string;
  image?: { large?: string; small?: string };
  categories?: Array<string | null>;
  platforms?: Record<string, string | null | undefined>;
  links?: { homepage?: Array<string | null> };
  genesis_date?: string | null;
  last_updated?: string;
  market_data?: {
    current_price?: { usd?: number };
    market_cap?: { usd?: number };
    fully_diluted_valuation?: { usd?: number };
    total_volume?: { usd?: number };
    high_24h?: { usd?: number };
    low_24h?: { usd?: number };
    price_change_percentage_24h?: number;
    price_change_percentage_7d?: number;
    ath?: { usd?: number };
    ath_change_percentage?: { usd?: number };
    atl?: { usd?: number };
    circulating_supply?: number;
    total_supply?: number;
    max_supply?: number | null;
  };
};

const SOLANA_MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function looksLikeSolanaMint(q: string): boolean {
  return SOLANA_MINT_RE.test(q.trim());
}

export async function pingCoinGecko(): Promise<SourceRef> {
  const { source } = await cgFetch<{ gecko_says?: string }>("/ping", "ping.json");
  return source;
}

export async function resolveCoinId(query: string): Promise<{ id: string; sources: SourceRef[]; mintHint?: string }> {
  const q = query.trim();
  const sources: SourceRef[] = [];

  if (looksLikeSolanaMint(q)) {
    try {
      const { data, source } = await cgFetch<CoinResp>(
        `/coins/solana/contract/${q}`,
        q.startsWith("DezXAZ") ? "contract_bonk.json" : undefined,
      );
      sources.push(source);
      return { id: data.id, sources, mintHint: q };
    } catch (err) {
      // Fall through to search; contract endpoint is rate-limited / may 404 for obscure mints.
      sources.push({
        label: "CoinGecko contract lookup failed",
        kind: "coingecko",
        endpoint: `/coins/solana/contract/${q}`,
        live: config.dataMode === "live",
        fetchedAt: new Date().toISOString(),
        note: String(err),
      });
    }
  }

  const fixture =
    q.toLowerCase().includes("jup") ? "search_jupiter.json" :
    q.toLowerCase().includes("bonk") || config.dataMode === "fixture" ? "search_bonk.json" :
    undefined;

  // For fixture mode with unknown query, still use bonk search as demo map
  const searchPath = `/search?query=${encodeURIComponent(q)}`;
  const { data, source } = await cgFetch<SearchResp>(
    searchPath,
    fixture ?? (config.dataMode === "fixture" ? "search_bonk.json" : undefined),
  );
  sources.push(source);
  if (!data.coins?.length) throw new Error(`No CoinGecko match for "${q}"`);

  const exact = data.coins.find((c) => c.symbol.toLowerCase() === q.toLowerCase() || c.id === q.toLowerCase());
  const id = (exact ?? data.coins[0]).id;
  return { id, sources };
}

function mapCoin(data: CoinResp): CoinGeckoMarketSnapshot {
  const md = data.market_data ?? {};
  return {
    id: data.id,
    symbol: data.symbol,
    name: data.name,
    image: data.image?.large ?? data.image?.small,
    currentPriceUsd: md.current_price?.usd,
    marketCapUsd: md.market_cap?.usd,
    fullyDilutedValuationUsd: md.fully_diluted_valuation?.usd,
    totalVolumeUsd: md.total_volume?.usd,
    high24hUsd: md.high_24h?.usd,
    low24hUsd: md.low_24h?.usd,
    priceChangePercentage24h: md.price_change_percentage_24h,
    priceChangePercentage7d: md.price_change_percentage_7d,
    athUsd: md.ath?.usd,
    athChangePercentage: md.ath_change_percentage?.usd,
    atlUsd: md.atl?.usd,
    circulatingSupply: md.circulating_supply,
    totalSupply: md.total_supply,
    maxSupply: md.max_supply ?? null,
    categories: (data.categories ?? []).filter((c): c is string => Boolean(c)),
    solanaMint: data.platforms?.solana || undefined,
    homepage: data.links?.homepage?.find(Boolean) || undefined,
    genesisDate: data.genesis_date ?? null,
    lastUpdated: data.last_updated,
  };
}

export async function fetchCoin(id: string): Promise<{ coin: CoinGeckoMarketSnapshot; source: SourceRef }> {
  const fixture =
    id === "bonk" ? "coin_bonk.json" :
    id === "jupiter-exchange-solana" ? "coin_jupiter-exchange-solana.json" :
    config.dataMode === "fixture" ? "coin_bonk.json" :
    undefined;
  const { data, source } = await cgFetch<CoinResp>(
    `/coins/${encodeURIComponent(id)}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=false`,
    fixture,
  );
  return { coin: mapCoin(data), source };
}

export async function fetchSolanaEcosystemMarkets(): Promise<{ rows: unknown; source: SourceRef }> {
  const { data, source } = await cgFetch<unknown>(
    "/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=10&page=1",
    "markets_solana-ecosystem.json",
  );
  return { rows: data, source };
}
