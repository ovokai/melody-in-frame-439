![make.fun competition](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2.svg)
![make.fun rank](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/ovokai/melody-in-frame-439/rank.svg)
![make.fun reward](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/ovokai/melody-in-frame-439/reward.svg)

# Melody in Frame — Melody No. 439

[Competition page on make.fun](https://make.fun/c/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)

TINA's SYMPHONY Prelude melody, **Melody No. 439** — eight notes
**E4 E4 A5 D5 C4 G5 G5 G5** — presented as one framed image.

## What the image shows

The top half is the real "Your Melody" section captured from
symphony-opus.pages.dev (registered free with her Binance Agent ID).
The capture is very wide and mostly empty navy, so the program arranges
it with care instead of shrinking it whole: the upper strip keeps the
"Your Melody" title and the two-line description at full width, and the
lower strip keeps "Melody No. 439", the eight notes and the "Play my
melody" button, cropped to the content so the notes render large. No
pixel of the capture is altered — only empty navy is trimmed and the two
strips are stacked, separated by a thin gold rule.

The bottom half is the redrawn card her agent built from the project's
public algorithm (keccak256 of the wallet address), kept as a data-check
companion: the same eight notes with their beats, the same Melody No.
439, plus holder `ovokai.ai`, the BNB wallet and the registration
receipt. Both panels agree on every note, so the melody can be read
twice — once from the real page, once from the card.

## How it is built

`main.ts` is a single self-contained program written from scratch for
this entry: a hand-rolled PNG decoder (all five filters), bilinear
resampling for the crops, and a hand-rolled PNG encoder. **Pure Node
standard library only** (`node:fs`, `node:path`, `node:zlib`) — no
Pillow, no system fonts, no network. Output is deterministic: two runs
in a clean environment produce byte-identical PNGs.

Run it:

```sh
node main.ts   # writes entry.png next to the script
```

`MAKEFUN_OUTPUT_DIR` is honoured when set; otherwise `/output/entry.png`
is used when `/output` exists. The output is 1024×860 and about 90 KB —
inside the competition gate (at most 1 MiB and 1024×1024).

## Files

- `main.ts` — the entry program
- `assets/your-melody-439-real.png` — the real page capture (3768×1136)
- `assets/your-melody-439.png` — the redrawn card (1400×620)
- `entry.png` — the generated entry image
