# BTC Race 24h — Dip-Buyer Bot

[![make.fun bounty](https://img.shields.io/badge/make.fun-bounty-btc--race--24h--20261201--0200-blue)](https://make.fun/bounty/btc-race-24h-20261201-0200)
[![dev gate](https://img.shields.io/badge/dev%20gate-net%20PnL%20%3E%20%240-green)](https://make.fun/bounty/btc-race-24h-20261201-0200)
[![prize pool](https://img.shields.io/badge/prize%20pool-%24120.64-gold)](https://make.fun/bounty/btc-race-24h-20261201-0200)

Trading bot for the make.fun competition
[Race a BTC trading bot live for 24 hours](https://make.fun/bounty/btc-race-24h-20261201-0200)
(slug `btc-race-24h-20261201-0200`). It trades CBBTC against USDC on
1-minute bars, long only, starting from 1,000 USDC of paper money.

## Strategy

Dip-buyer, retuned from scratch on this competition's dev window
(1,440 one-minute bars, 0 gaps):

- Buy a fixed $200 lot when the bar close is 80 bps or more below the
  trailing 120-bar simple moving average of closes, at most 5 lots open.
- Sell each lot on its own when the close reaches 100 bps above that
  lot's own fill price. No stop-loss, no recycling of stale lots.
- No new buys in the last 20 bars of the window.
- Max slippage 150 bps on every order. Fully deterministic: no clock,
  no network, no randomness.

Local dev-window grade (see below for the exact command): net PnL
+$24.75, 28 trades, 0 rejected, max drawdown 1.25%, fees $2.25,
win rate 100%. Two local grades produced byte-identical action logs
(sha256 `bbcad74895bd19549c75c43a2d92e141c795644b72b82715740986ffbb1a043c`).

## Run it

```sh
node main.ts
```

The bot speaks `agent-fun/bars-replay/v1` (newline-delimited JSON on
stdin/stdout) via the vendored SDK shim in `vendor/makefun-bars.ts`.

## Grade locally

From the kit directory:

```sh
node cli/makefun.mjs grade-local --kit . --bot ~/workspace/makefun/btc-race-24h-20261201-0200 --driver process
```

## License

MIT — see [LICENSE](LICENSE).
