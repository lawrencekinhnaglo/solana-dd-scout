import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import type { SolanaMintInsight, SourceRef } from "./types.js";

type RpcEnvelope<T> = {
  jsonrpc: string;
  id: number;
  result?: T;
  error?: { code: number; message: string };
};

type CtxValue<T> = { context?: unknown; value: T };

async function readFixture(rel: string): Promise<unknown> {
  const full = path.join(fileURLToPath(config.fixturesDir), "solana", rel);
  return JSON.parse(await readFile(full, "utf8"));
}

function fixtureKey(mint: string): "bonk" | "jup" | "unknown" {
  if (mint.startsWith("DezXAZ")) return "bonk";
  if (mint.startsWith("JUPy")) return "jup";
  return "unknown";
}

async function rpcCall<T>(method: string, params: unknown[], fixtureRel?: string): Promise<{ result: T; source: SourceRef }> {
  const fetchedAt = new Date().toISOString();
  if (config.dataMode === "fixture") {
    if (!fixtureRel) throw new Error(`No Solana fixture for ${method}`);
    const raw = (await readFixture(fixtureRel)) as RpcEnvelope<T> & { _fixture_note?: string };
    if (raw.error) throw new Error(`Fixture contains RPC error for ${method}: ${raw.error.message}`);
    if (raw.result == null) throw new Error(`Fixture missing result for ${method}`);
    return {
      result: raw.result,
      source: {
        label: `Solana fixture:${fixtureRel}`,
        kind: "solana",
        endpoint: method,
        live: false,
        fetchedAt,
        note: raw._fixture_note ?? "Loaded from local fixtures — not live chain state",
      },
    };
  }

  const res = await fetch(config.solanaRpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const text = await res.text();
  let body: RpcEnvelope<T>;
  try {
    body = JSON.parse(text) as RpcEnvelope<T>;
  } catch {
    throw new Error(`Solana RPC non-JSON (${res.status}): ${text.slice(0, 200)}`);
  }
  if (body.error) throw new Error(`Solana RPC ${method} error ${body.error.code}: ${body.error.message}`);
  if (body.result == null) throw new Error(`Solana RPC ${method} returned empty result`);
  return {
    result: body.result,
    source: {
      label: `Solana ${method}`,
      kind: "solana",
      endpoint: `${config.solanaRpcUrl}#${method}`,
      live: true,
      fetchedAt,
    },
  };
}

type SupplyValue = { amount: string; decimals: number; uiAmount: number | null; uiAmountString: string };
type MintInfo = {
  decimals?: number;
  supply?: string;
  mintAuthority?: string | null;
  freezeAuthority?: string | null;
  isInitialized?: boolean;
};
type LargestRow = { address: string; amount: string; decimals: number; uiAmount: number | null; uiAmountString: string };

export async function inspectMint(mint: string): Promise<{ insight: SolanaMintInsight; sources: SourceRef[] }> {
  const sources: SourceRef[] = [];
  const key = fixtureKey(mint);
  const supplyFix = key === "bonk" ? "bonk_supply.json" : key === "jup" ? "jup_supply.json" : undefined;
  const mintFix = key === "bonk" ? "bonk_mint.json" : key === "jup" ? "jup_mint.json" : undefined;

  const supplyRes = await rpcCall<CtxValue<SupplyValue>>("getTokenSupply", [mint], supplyFix);
  sources.push(supplyRes.source);
  const supply = supplyRes.result.value;

  const acctRes = await rpcCall<CtxValue<{ data?: { parsed?: { info?: MintInfo } } } | null>>(
    "getAccountInfo",
    [mint, { encoding: "jsonParsed" }],
    mintFix,
  );
  sources.push(acctRes.source);
  const info = acctRes.result.value?.data?.parsed?.info;

  const supplyUi =
    supply.uiAmount ??
    (info?.supply && info?.decimals != null ? Number(info.supply) / 10 ** info.decimals : undefined);

  let largestAccounts: SolanaMintInsight["largestAccounts"];
  let top10SharePct: number | undefined;
  let holdersLive = false;
  let holdersNote: string | undefined;

  try {
    if (config.dataMode === "fixture") {
      const holdersFix = "bonk_holders.FIXTURE_ONLY.json";
      const holdersRes = await rpcCall<CtxValue<LargestRow[]>>("getTokenLargestAccounts", [mint], holdersFix);
      sources.push(holdersRes.source);
      const rows = holdersRes.result.value ?? [];
      const total = supplyUi || 0;
      largestAccounts = rows.slice(0, 10).map((row) => ({
        address: row.address,
        amount: row.amount,
        uiAmount: row.uiAmount,
        shareOfSupplyPct: total > 0 && row.uiAmount != null ? (row.uiAmount / total) * 100 : undefined,
      }));
      top10SharePct = largestAccounts.reduce((s, r) => s + (r.shareOfSupplyPct ?? 0), 0);
      holdersLive = false;
      holdersNote = "FIXTURE_ONLY synthetic largest accounts — not live holder data";
    } else {
      const holdersRes = await rpcCall<CtxValue<LargestRow[]>>("getTokenLargestAccounts", [mint]);
      sources.push(holdersRes.source);
      const rows = holdersRes.result.value ?? [];
      const total = supplyUi || 0;
      largestAccounts = rows.slice(0, 10).map((row) => ({
        address: row.address,
        amount: row.amount,
        uiAmount: row.uiAmount,
        shareOfSupplyPct: total > 0 && row.uiAmount != null ? (row.uiAmount / total) * 100 : undefined,
      }));
      top10SharePct = largestAccounts.reduce((s, r) => s + (r.shareOfSupplyPct ?? 0), 0);
      holdersLive = true;
    }
  } catch (err) {
    holdersLive = false;
    holdersNote = `Largest accounts unavailable: ${String(err)}`;
    sources.push({
      label: "Solana getTokenLargestAccounts unavailable",
      kind: "solana",
      endpoint: "getTokenLargestAccounts",
      live: config.dataMode === "live",
      fetchedAt: new Date().toISOString(),
      note: holdersNote,
    });
  }

  return {
    insight: {
      mint,
      decimals: supply.decimals ?? info?.decimals,
      supplyRaw: supply.amount ?? info?.supply,
      supplyUi,
      mintAuthority: info?.mintAuthority ?? null,
      freezeAuthority: info?.freezeAuthority ?? null,
      isInitialized: info?.isInitialized,
      largestAccounts,
      top10SharePct,
      holdersLive,
      holdersNote,
    },
    sources,
  };
}
