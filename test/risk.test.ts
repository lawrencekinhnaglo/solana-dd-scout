import test from "node:test";
import assert from "node:assert/strict";
import { scoreRisk } from "../src/risk.js";
import type { CoinGeckoMarketSnapshot, SolanaMintInsight } from "../src/types.js";

const baseCoin: CoinGeckoMarketSnapshot = {
  id: "bonk",
  symbol: "bonk",
  name: "Bonk",
  currentPriceUsd: 0.00002,
  marketCapUsd: 1_000_000_000,
  totalVolumeUsd: 50_000_000,
  priceChangePercentage24h: -1,
  categories: ["solana-meme"],
  solanaMint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
};

test("revoked authorities score lower than live mint authority", () => {
  const clean: SolanaMintInsight = {
    mint: baseCoin.solanaMint!,
    mintAuthority: null,
    freezeAuthority: null,
    holdersLive: false,
  };
  const risky: SolanaMintInsight = {
    mint: baseCoin.solanaMint!,
    mintAuthority: "SomeAuthority1111111111111111111111111111111",
    freezeAuthority: "SomeFreeze222222222222222222222222222222",
    holdersLive: false,
  };
  const a = scoreRisk(baseCoin, clean);
  const b = scoreRisk(baseCoin, risky);
  assert.ok(b.score > a.score);
  assert.ok(b.flags.some((f) => f.code === "MINT_AUTHORITY_LIVE"));
});

test("thin liquidity adds a watch flag", () => {
  const thin = { ...baseCoin, totalVolumeUsd: 1_000, marketCapUsd: 1_000_000_000 };
  const r = scoreRisk(thin, {
    mint: baseCoin.solanaMint!,
    mintAuthority: null,
    freezeAuthority: null,
    holdersLive: false,
  });
  assert.ok(r.flags.some((f) => f.code === "THIN_LIQUIDITY"));
});
