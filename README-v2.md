# $DUST — Dust Glass Globe

Single-page, self-contained site for **$DUST (Dust Globe)** on Solana, launching on Pump.fun.

- `index.html` — entire frontend: HTML, CSS, JS. No build step, no npm, no runtime dependencies (Inter is loaded from Google Fonts with a system fallback).
- Open it directly in a browser, or serve it with `python3 -m http.server 8848` from this folder.

## Edit before launch

All editable values sit in the `CONFIG` block near the top of the `<script>` in `index.html`:

```js
const CONFIG = {
  token: { symbol: '$DUST', name: 'Dust Globe', contractAddress: '0x…' },
  chain:  { name: 'Solana', cluster: 'mainnet-beta' },
  links:  { buy: 'https://…', x: 'https://x.com/…', telegram: 'https://t.me/…' },
  data:   { endpoint: null, refreshMs: 15000 }
};
```

The bundled contract address, buy URL and social links are **placeholders**. No keys or secrets belong in this file — it is entirely public.

## Going live with data

1. Point `CONFIG.data.endpoint` at a JSON URL you control, e.g. `/api/dust.json`.
2. Return this shape (any missing field falls back to the bundled demo value):

```json
{
  "priceSol": 0.0000007,
  "priceUsd": 0.000126,
  "changePct": 12.4,
  "marketCapUsd": 42100,
  "volume24hUsd": 8640,
  "holders": 1284,
  "liquidityUsd": 21300,
  "progress": 68,
  "activityScore": 0.62,
  "topHolders": [{ "address": "0x7a3f…9c21", "pct": 8.42 }],
  "recent": [{ "side": "buy", "address": "0x1f…8a2c", "amount": "1,240 $DUST", "time": "12s ago" }]
}
```

`activityScore` (0–1) drives particle density and inflow speed. Derive it from 24h transaction count, volume, or holder growth. `progress` (0–100) drives the pool progress bar.

`normalizeData()` in the same script contains the mapping for DexScreener `pairs[0]` fields (`priceUsd`, `priceNative`, `volume.h24`, `liquidity.usd`, `fdv`, `priceChange.h24`). Holder count and top-holder breakdown need a Solana RPC or indexer, since DEX screeners do not provide them.

While `endpoint` is `null`, the page runs on clearly-labelled demo data (`DEMO DATA` pill + footer note). Set the endpoint to hide both labels and switch the status dot to Live.

## Design notes

- **Surface:** Decide/Learn — one idea per screen: the globe is the hero, copy is restrained, panels are secondary.
- **Globe:** Canvas 2D glass sphere (body, lit rim, inflowing specks) with a WebGL2 particle layer on top. The particle engine adapts a particle-landing reference: hashed seed volume, travelling folds, swirl morph, pointer wakes and a two-pass bloom. Here the particles converge into a **globe** rather than a logo; the palette is $DUST gold/ivory/cyan, the bloom is warm and brighter, and the type stays Inter with the existing panel system.
- **Motion:** particles assemble on load (and on a small scroll on mobile); dragging across the globe pushes them; Shake scatters and reforms them. `activityScore` drives brightness and point size. WebGL2 falls back to the original 2D dust when unsupported.
- **Motion safety:** respects `prefers-reduced-motion` (single static frame), pauses when the tab is hidden, caps device pixel ratio at 2.
- **Responsive:** three columns on desktop; globe first, then stats and activity panels stacked on mobile (≤1120px). 44px minimum touch targets.
