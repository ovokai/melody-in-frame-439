[![make.fun · u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2.svg)](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)
[![rank](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/ovokai/melody-in-frame-439/rank.svg)](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/leaderboard)
[![reward](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/ovokai/melody-in-frame-439/reward.svg)](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)

# Melody in Frame — Melody No. 439

Bounty page: [Melody in Frame: Show Your SYMPHONY Prelude Notes](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)

One framed image presenting a personal SYMPHONY Prelude melody:
**Melody No. 439**, eight notes **E4 E4 A5 D5 C4 G5 G5 G5**.

## The entry image

`entry.png` (1024×860) is built from two panels that agree with each
other on every note, so the melody can be read — and cross-checked —
twice:

- **The real capture (top).** The "Your Melody" section of
  symphony-opus.pages.dev, captured from the live page after a free
  registration with the holder's Binance Agent ID (BNB Chain). The
  capture is a very wide, mostly empty card, so instead of shrinking it
  whole, the program trims only the empty navy and stacks two strips:
  the title with its two-line description, then "Melody No. 439", the
  eight notes and the "Play my melody" button cropped to the content so
  the notes stay large. No pixel of the capture is recoloured or
  redrawn.
- **The redrawn card (bottom).** A card rebuilt from the project's own
  public melody algorithm (keccak256 of the wallet address), kept as a
  data-check companion: the same eight notes with their beats
  (1, 1, ½, 1, ½, ½, ½, ½), the same Melody No. 439, holder
  `ovokai.ai`, BNB wallet `0xDfc20382a2F788754476e5e1F413F25B70d32011`
  and the registration date.

Thin gold rules separate the panels and a gold frame closes the image;
both colours are sampled from the capture itself.

## Data provenance

- Melody No. **439** — Prelude Pass #439 of 500, read from the chain
  (`passOf(wallet)`) and shown on the live page.
- Notes **E4 E4 A5 D5 C4 G5 G5 G5** — derived by the project's public
  recipe from keccak256 of the wallet address; identical in the real
  capture and in the redrawn card.

## Building it

`main.ts` is a single self-contained program written for this entry: a
hand-rolled PNG decoder (all five row filters), bilinear resampling for
the crops, and a hand-rolled PNG encoder. **Pure Node standard library
only** (`node:fs`, `node:path`, `node:zlib`, `node:url`) — no image
libraries, no system fonts, no network. It is deterministic: repeated
runs in a clean environment produce byte-identical output.

```sh
node main.ts   # writes entry.png (honours $MAKEFUN_OUTPUT_DIR)
```

The output sits well inside the competition gate: 1024×860 px and
89,876 bytes (limits: 1024×1024 and 1 MiB).

## Files

- `main.ts` — the entry program
- `assets/your-melody-439-real.png` — the real page capture (3768×1136)
- `assets/your-melody-439.png` — the redrawn data-check card (1400×620)
- `entry.png` — the generated entry image
- `LICENSE` — MIT
