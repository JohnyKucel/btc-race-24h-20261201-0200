import { runBars } from "./vendor/makefun-bars.ts";
import type { BarsState, Batch, OrderInput } from "./vendor/makefun-bars.ts";

const SYMBOL = "CBBTC";
const SMA_BARS = 120;
const BUY_BELOW_BPS = 80;
const SELL_ABOVE_BPS = 100;
const LOT_USDC = 200_000_000n;
const MAX_LOTS = 5;
const MAX_SLIPPAGE_BPS = 150;
const LAST_BUY_BAR = 1419;
const DECIDE_THROUGH_BAR = 1419;

interface Lot {
  id: string;
  qty: bigint;
  entry: bigint;
}

const closes: bigint[] = [];
const lots: Lot[] = [];
const pendingSell = new Set<string>();
const sellToLot = new Map<string, string>();
const pendingBuys: { id: string; notional: bigint }[] = [];
let barsSeen = 0;
let counter = 0;

function smaBelow(close: bigint): boolean {
  if (closes.length < SMA_BARS) return false;
  let sum = 0n;
  for (let i = closes.length - SMA_BARS; i < closes.length; i++) sum += closes[i];
  return close * BigInt(SMA_BARS) * 10000n < sum * BigInt(10000 - BUY_BELOW_BPS);
}

function sellReady(lot: Lot, close: bigint): boolean {
  return close * 10000n >= lot.entry * BigInt(10000 + SELL_ABOVE_BPS);
}

await runBars({
  onBatch(state: BarsState, batch: Batch) {
    if (state.warmingUp) return [];
    for (const fill of batch.fills) {
      if (fill.symbol !== SYMBOL) continue;
      if (fill.side === "buy" && fill.status === "filled") {
        const idx = pendingBuys.findIndex((p) => p.id === fill.client_id);
        if (idx >= 0) pendingBuys.splice(idx, 1);
        lots.push({ id: fill.client_id, qty: BigInt(fill.qty), entry: BigInt(fill.price) });
      } else if (fill.side === "buy") {
        const idx = pendingBuys.findIndex((p) => p.id === fill.client_id);
        if (idx >= 0) pendingBuys.splice(idx, 1);
      } else if (fill.side === "sell") {
        pendingSell.delete(fill.client_id);
        const lotId = sellToLot.get(fill.client_id);
        sellToLot.delete(fill.client_id);
        if (fill.status === "filled" && lotId !== undefined) {
          const idx = lots.findIndex((l) => l.id === lotId);
          if (idx >= 0) lots.splice(idx, 1);
        }
      }
    }
    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    if (bar === undefined) return [];
    barsSeen += 1;
    const close = BigInt(bar.c);
    closes.push(close);
    if (barsSeen > DECIDE_THROUGH_BAR) return [];
    const orders: OrderInput[] = [];
    for (const lot of lots) {
      if ([...sellToLot.values()].includes(lot.id)) continue;
      if (sellReady(lot, close)) {
        counter += 1;
        const sellId = `s${counter}`;
        pendingSell.add(sellId);
        sellToLot.set(sellId, lot.id);
        orders.push({
          side: "sell",
          symbol: SYMBOL,
          qty: lot.qty,
          max_slippage_bps: MAX_SLIPPAGE_BPS,
          client_id: sellId,
        });
      }
    }
    const reserved = pendingBuys.reduce((s, p) => s + p.notional, 0n);
    const sellingIds = new Set(sellToLot.values());
    const openCount = lots.filter((l) => !sellingIds.has(l.id)).length + pendingBuys.length;
    if (
      barsSeen <= LAST_BUY_BAR &&
      openCount < MAX_LOTS &&
      smaBelow(close) &&
      state.cash - reserved >= LOT_USDC
    ) {
      counter += 1;
      const id = `b${counter}`;
      pendingBuys.push({ id, notional: LOT_USDC });
      orders.push({
        side: "buy",
        symbol: SYMBOL,
        notional_quote_units: LOT_USDC,
        max_slippage_bps: MAX_SLIPPAGE_BPS,
        client_id: id,
      });
    }
    return orders;
  },
});
