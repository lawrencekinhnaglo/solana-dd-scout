# Solana fixtures

- `bonk_mint.json`, `bonk_supply.json`, `jup_mint.json`, `jup_supply.json`: captured from live Solana mainnet public RPC on 2026-12-14 (Asia/Hong_Kong).
- `bonk_holders.json` / `jup_holders.json`: may contain RPC 429 errors from capture time.
- `bonk_holders.FIXTURE_ONLY.json`: **synthetic** largest-accounts sample for offline demos. Never treat as live.

Live mode prefers a real `getTokenLargestAccounts` response and clearly marks the section unavailable if the RPC refuses.
