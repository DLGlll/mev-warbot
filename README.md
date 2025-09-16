# MEV Warbot (24h ship) — All Coins, Jared-Style Sandwiches

**Goal:** Land a real **sandwich** or **backrun** on mainnet across *any* token where the victim pays with a base asset you hold (WETH/USDC/USDT/DAI). No mocks.

## 0) Prereqs
- Node 20+, `corepack enable`
- Local geth with WS+HTTP and txpool APIs
- EOA funded with ETH **and** base assets (e.g., WETH/USDC) and **pre-approvals** to Uniswap routers recommended

## 1) Setup
```bash
cp .env.example .env
# Edit PRIVATE_KEY, RPCs, BUILDER_URLS, and BASE_ASSETS as desired
make setup && make build
```

## 2) Smoke test
```bash
make smoke
```

## 3) Live backrun (any token)
```bash
npm run live
```

## 4) Live sandwich (token-agnostic, base-asset funded)
```bash
npm run sandwich
```
This attempts a bundle with your front-run and back-run around a pending victim swap via your builder(s).

### Important
- **Approvals:** For sandwiches, the bot includes an approval for the token bought in the FR before the BR. You should also pre-approve base assets (e.g., WETH/USDC) to the routers to reduce FR failures.
- **Risk:** Fee-on-transfer, honeypots, and exotic tokens may revert or drain value. Use `TOKEN_BLOCKLIST` and start with low `SANDWICH_FRAC` (e.g., 0.05).
- **Budget:** Set `MAX_DAILY_GAS_ETH` and `MAX_TIP_GWEI`. Start tiny.
- **Builders differ:** Some expect `eth_sendBundle`, others `mev_sendBundle`. Set `BUILDER_METHOD` accordingly.
