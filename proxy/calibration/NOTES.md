# Calibration notes (09.12.2026, night)

| Run | As expected | Changes before the run |
|---|---|---|
| 1 | 52/60 | — |
| 2 | 56/60 | liquidity = sum of pools against SOL/USDC/USDT; mint/freeze authority from Solana RPC when CoinGecko has none |
| 3 | 56/60 | correct Token-2022 program id; dead pools (zero 24h volume) no longer count as liquidity |

Results per run: `results-run1.md`, `results-run2.md`, `results-run3.md` (= `results.md`).

## Fixed by the runs
- DRIFT, WEN, STEP, SEND (busiest pool was a tiny one) → now judged on all traded SOL/USDC/USDT pools.
- LIBRA (known rug) went green in run 2 because dead pools kept $20M stale reserves → red again in run 3.
- Wrong Token-2022 program id in backend (fixed) and in the app's wallet scan (→ FRONTEND-REQUESTS #6).

## Open for 10.12.
1. **Chain lookup for mint/freeze authority has no effect yet in the local worker** (PYUSD, USDS, NOS, SLERF stay
   `unknown` → medium). The reader works against the RPC (fixed id), so suspect: local workerd fetch to the public RPC
   (blocked/403?) or a stale null in the authority cache. Next: log the RPC status in the worker once, test on the
   deployed worker, consider `SOLANA_RPC_URL` with a private RPC.
2. **MOBILE** turned red in run 3 ($5.5k in traded SOL/USDC/USDT pools). Check its pools: genuinely thin on-chain
   liquidity (then "high" is defensible) or a deep pool with zero 24h volume (then consider "traded in the last 7 days").
3. **QUANT** (expected rug, rated low): likely a wrong expectation — today a normally traded memecoin. Decide and
   relabel instead of bending the engine.
4. New frontend request **H** (docs/API-REQUESTS.md): `headline` field, one sentence ≤ 70 chars with the 1–2 main reasons.
5. Then: deploy, `npm run smoke`, independent final review, request E once the Analyst key exists.
