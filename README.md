# $DUST — Dust Globe (full-screen motion build)

Single full-screen **scroll story** for **$DUST (Dust Globe)** on Solana, launching on Pump.fun. Scattered dust drifts through four chapters and gathers into the globe at the end; the stats dashboard and buy button appear once the globe has formed.

- `index.html` — the whole frontend: HTML, CSS, JS, shaders. No build step, no npm.
- `index-v2.html` / `README-v2.md` — the previous glass-panel build, preserved.
- Serve locally with `python3 -m http.server 8848` from this folder.

## Layout

Black full-viewport page with a 520vh scroll track; the canvas, chapters and HUD are fixed. A painted Milky Way backdrop sits behind a 2D warp-streak layer and the three.js dust field.

- four scroll chapters (`DEEP ORBIT → THE DRIFT → THE GATHER → DUST GLOBE`) with letter-by-letter headlines; scroll progress drives the particle gather (`uProgress`), camera dolly, warp streaks, the progress rail and the gather readout
- top-left brand uses the cropped globe PNG (`logo-globe.png`); the browser tab uses `favicon-32.png` / `favicon-64.png` and iOS uses `apple-touch-icon.png`, all derived from `dust-globe-4k.png`
- the stats column (left), info column (right), tag chips, Spin dock and Buy button stay hidden until the final chapter (`body.at-end`), then fade in around the formed globe
- a fixed **BUY $DUST** goo button at bottom centre: a WebGL liquid pill that senses the pointer, oozes feelers toward it, latches and snaps back. Its surface is cosmic smoke recoloured to the pump.fun palette: deep emerald, mint and soft ivory, blended with a procedural green nebula field in the shader so it never reads as a solid colour. Implemented in `venom.js`; no WebGL or reduced motion falls back to a glossy gradient pill.
- click feedback appears as a liquid-glass toast at **top centre** at ~80% transparency (rgba ~0.08–0.10), with blur, a light border and inner glow.
- all buttons except Buy use frosted liquid glass: translucent tinted fill, 24px blur, bright white rim and inner sheen. Tag chips, the mobile Copy action and the bottom-right Spin dock each sit in their own glass tray, echoing the reference dock. The Buy goo button is the only non-glass control.

On mobile (≤760px) chapters use word-safe wrapping; at the end Copy CA sits in a compact top glass dock, Spin hides, the info column becomes a short bottom sheet and Buy stays at bottom centre.

## Edit before launch

Everything editable is in the `CONFIG` block near the top of the script:

```js
const CONFIG = {
  token: { symbol: '$DUST', name: 'Dust Globe',
    contractAddress: 'DustGbe…1111' },   // PLACEHOLDER — replace with the SPL mint
  chain: { name: 'Solana', cluster: 'mainnet-beta' },
  links: { buy: 'https://pump.fun/' },
  data:  { endpoint: null, refreshMs: 15000 }
};
```

The contract address is a placeholder. No keys or secrets belong in this file.

## Going live with data

Point `CONFIG.data.endpoint` at a JSON URL returning:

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
  "recent": [{ "side": "BUY", "address": "0x1f…8a2c", "amount": "1,240 $DUST", "time": "12s ago" }]
}
```

Missing fields fall back to the bundled demo values. `activityScore` (0–1) drives particle brightness and inflow speed; `progress` (0–100) drives the bonding-curve bar. For DexScreener, map `pairs[0].priceUsd`, `priceNative`, `volume.h24`, `liquidity.usd`, `fdv`, `priceChange.h24` before calling `normalizeData()`. Holder breakdowns need a Solana RPC or indexer.

## Particle system

three.js r150 (pinned UMD, loaded from jsDelivr) renders a **painted, iridescent moon globe**:

- No sphere mesh: the globe is **100,000 coloured particles** on desktop, **45,000** on mobile, all placed on an exact unit sphere (with a pole-weighted distribution so the disc reads full).
- **800 slow inflow particles** on desktop, **320** on mobile, spiralling gently in from space and fading as they join the globe.
- The painted texture is used only to colour points — it is never drawn as a solid surface. All longitude functions use integer cycles and details wrap across the seam, so there is no split.
- Each particle also stores a scattered **dust-cloud** position (loose spiral arms). Scroll progress (`uProgress`) interpolates cloud → sphere with per-particle stagger and swirl, while the camera dollies from `z 7.6` to `5.6`. At progress 0 the field is a wide nebula; at 1 it is the full globe.
- **No simulation, no render targets, no pointer interaction.** Only rotation plus the scroll-driven gather.
- `prefers-reduced-motion` renders static frames and jumps scroll progress instead of easing. The loop is capped at ~30 fps and pixel ratio at 1.5.
- "Spin the globe" adds a brief rotation boost; Copy opens a toast. Buy toasts and opens `CONFIG.links.buy` — set it to the $DUST token page on Pump.fun when listed (currently https://pump.fun/).

If three.js or WebGL2 is unavailable, the UI still renders on black rather than breaking.
