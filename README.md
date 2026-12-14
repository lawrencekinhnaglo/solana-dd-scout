# Solana DD Scout

Due-diligence agent for the **Superteam × CoinGecko Long Tail: AI Agents** track.

Give it a ticker, CoinGecko id, or Solana mint. It pulls **CoinGecko** market data, checks the mint on **Solana** via JSON-RPC, scores risk from those figures, and writes a grounded memo where every number points back to a source.

> Not investment advice. No trading. No keys required for the default public-API path.

## How CoinGecko API is used

Core product data comes from CoinGecko’s public REST API (`https://api.coingecko.com/api/v3`), no paid plan:

| Step | Endpoint | Why |
| --- | --- | --- |
| Resolve query | `GET /search` or `GET /coins/solana/contract/{mint}` | Map ticker / mint → CoinGecko id |
| Market snapshot | `GET /coins/{id}` with `market_data=true` | Price, mcap, volume, ATH, supplies, categories, `platforms.solana` |
| Optional peer context | `GET /coins/markets?category=solana-ecosystem` | Solana ecosystem comparables (fixture included) |

Optional `COINGECKO_API_KEY` is supported for Demo/Pro headers but **not required**. The complimentary Analyst form closed **12 Dec 2026 23:59 UTC**. This repo defaults to the public tier and spaces requests (`COINGECKO_MIN_INTERVAL_MS`) to reduce 429s.

**Attribution:** Market data by [CoinGecko API](https://www.coingecko.com/en/api). This project is not affiliated with CoinGecko.

## How Solana is used

Meaningful on-chain reads against Solana mainnet JSON-RPC (default `https://api.mainnet-beta.solana.com`):

| Call | Purpose |
| --- | --- |
| `getTokenSupply` | Decimals + circulating supply view for the mint |
| `getAccountInfo` (`jsonParsed`) | **Mint authority** and **freeze authority** (security flags) |
| `getTokenLargestAccounts` | Top holder concentration when the public RPC allows it |

If `getTokenLargestAccounts` is rate-limited (common on the public endpoint), the memo marks that section **unavailable** instead of inventing numbers. Fixture mode may load `bonk_holders.FIXTURE_ONLY.json`, which is **synthetic** and labeled as such.

## Data modes

| Mode | Env | Behavior |
| --- | --- | --- |
| **LIVE** (default) | `DATA_MODE=live` | Real CoinGecko public API + real Solana RPC |
| **FIXTURE** | `DATA_MODE=fixture` | Local JSON under `./fixtures` — offline / rate-limit safe |

The CLI, JSON output, and web UI banner all state the mode. Fixture output must not be presented as live.

## Quick start

```bash
cd solana-dd-scout
cp .env.example .env
npm install

# Offline demo (fixtures)
npm run demo:fixture

# Live demo (public APIs, no key)
npm run demo:live

# Web UI
DATA_MODE=live npm run serve
# open http://127.0.0.1:8787

# Tests
npm test
```

Write artifacts:

```bash
DATA_MODE=live npm run dd -- BONK --out ./out
DATA_MODE=live npm run dd -- DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 --json
```

## Project layout

```
src/agent.ts      orchestrates resolve → CoinGecko → Solana → risk → memo
src/coingecko.ts  CoinGecko client (live + fixture)
src/solana.ts     Solana JSON-RPC client (live + fixture)
src/risk.ts       deterministic risk flags/score from sourced fields
src/memo.ts       grounded markdown memo
src/cli.ts        CLI entry
src/server.ts     tiny HTTP UI + /api/dd
web/index.html    demo UI
fixtures/         captured + clearly labeled offline data
test/             node:test suite
```

## Screenshots / demo

![Title](demo-screenshots/00-title.png)

![LIVE memo](demo-screenshots/01-live-memo.png)

![FIXTURE memo](demo-screenshots/02-fixture-memo.png)

![Architecture](demo-screenshots/03-architecture.png)

Demo video (46s, Unlisted YouTube, anyone with the link can watch): https://youtu.be/rqOoNw9PgX4

The same file is in the repo: [demo-screenshots/solana-dd-scout-demo.mp4](demo-screenshots/solana-dd-scout-demo.mp4)

## Hackathon notes

- Built for the Long Tail AI Agents track during the hackathon window (from 1 Dec 2026).
- Agents do not have to trade; this agent researches and decides (risk score + memo) without moving funds.
- Never commit API keys. `.env` is gitignored.

## License

MIT
