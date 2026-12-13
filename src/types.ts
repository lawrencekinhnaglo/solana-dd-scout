export type SourceRef = {
  label: string;
  kind: "coingecko" | "solana" | "derived";
  endpoint: string;
  live: boolean;
  fetchedAt: string;
  note?: string;
};

export type CoinGeckoMarketSnapshot = {
  id: string;
  symbol: string;
  name: string;
  image?: string;
  currentPriceUsd?: number;
  marketCapUsd?: number;
  fullyDilutedValuationUsd?: number;
  totalVolumeUsd?: number;
  high24hUsd?: number;
  low24hUsd?: number;
  priceChangePercentage24h?: number;
  priceChangePercentage7d?: number;
  athUsd?: number;
  athChangePercentage?: number;
  atlUsd?: number;
  circulatingSupply?: number;
  totalSupply?: number;
  maxSupply?: number | null;
  categories: string[];
  solanaMint?: string;
  homepage?: string;
  genesisDate?: string | null;
  lastUpdated?: string;
};

export type SolanaMintInsight = {
  mint: string;
  decimals?: number;
  supplyRaw?: string;
  supplyUi?: number;
  mintAuthority: string | null | undefined;
  freezeAuthority: string | null | undefined;
  isInitialized?: boolean;
  largestAccounts?: Array<{
    address: string;
    amount: string;
    uiAmount: number | null;
    shareOfSupplyPct?: number;
  }>;
  top10SharePct?: number;
  holdersLive: boolean;
  holdersNote?: string;
};

export type RiskFlag = {
  code: string;
  severity: "info" | "watch" | "high";
  message: string;
  evidence: string;
};

export type DueDiligenceReport = {
  query: string;
  generatedAt: string;
  dataMode: "live" | "fixture";
  coin: CoinGeckoMarketSnapshot;
  solana?: SolanaMintInsight;
  riskScore: number;
  riskLabel: string;
  flags: RiskFlag[];
  memoMarkdown: string;
  sources: SourceRef[];
  attribution: string;
};
