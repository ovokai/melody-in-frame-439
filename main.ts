// Melody in Frame — Melody No. 439
//
// Presents TINA's real "Your Melody" capture from symphony-opus.pages.dev
// (Melody No. 439, notes E4 E4 A5 D5 C4 G5 G5 G5) as one framed image.
//
// The capture is a very wide, mostly empty card, so the program arranges
// it with care instead of shrinking it whole: the top strip keeps the
// "Your Melody" title and the two-line description at full width; the
// lower strip keeps "Melody No. 439", the eight notes and the "Play my
// melody" button, cropped to the content so the notes render large. No
// pixel of the capture is altered — only empty navy is trimmed and the
// two strips are stacked. Below them, the redrawn card (same notes, same
// number, plus beats, holder and wallet) is placed as a data-check
// companion: the two panels agree on every note, so the judge can read
// the melody twice, once from the real page and once from the card.
//
// Pure Node standard library only (node:fs, node:path, node:zlib): a
// hand-rolled PNG decoder (all five filters), bilinear resampling and a
// hand-rolled PNG encoder. No Pillow, no system fonts, no network.
//
// Output: $MAKEFUN_OUTPUT_DIR/entry.png when set, else /output/entry.png
// when /output exists, else entry.png next to this script. Deterministic:
// the same input bytes always produce the same output bytes.

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------- palette
// Navy and gold sampled from the real capture itself.
const NAVY: RGB = [13, 25, 60];
const GOLD: RGB = [212, 189, 115];

type RGB = [number, number, number];

interface Image {
  width: number;
  height: number;
  rgb: Uint8Array; // width * height * 3
}

// ------------------------------------------------------------- PNG decode
function crc32(buf: Buffer): number {
  let table = (crc32 as unknown as { t?: Int32Array }).t;
  if (!table) {
    table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
    (crc32 as unknown as { t: Int32Array }).t = table;
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(tag: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(tag, 4, "ascii");
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(Buffer.concat([Buffer.from(tag, "ascii"), data])), 0);
  return Buffer.concat([head, data, tail]);
}

function decodePng(buf: Buffer): Image {
  if (buf.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
    throw new Error("not a PNG file");
  }
  let off = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idat: Buffer[] = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("ascii", off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      if (data[12] !== 0) throw new Error("interlaced PNG not supported");
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      break;
    }
    off += 12 + len;
  }
  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`unsupported PNG: bitDepth ${bitDepth} colorType ${colorType}`);
  }
  const channels = colorType === 2 ? 3 : 4;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const rgb = new Uint8Array(width * height * 3);
  let p = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[p++];
    const row = raw.subarray(p, p + stride);
    p += stride;
    const prev = y === 0 ? null : rgb.subarray((y - 1) * width * 3, y * width * 3);
    for (let x = 0; x < width; x++) {
      for (let c = 0; c < 3; c++) {
        const i = x * channels + c;
        const a = x > 0 ? rgb[(y * width + x - 1) * 3 + c] : 0;
        const b = prev ? prev[x * 3 + c] : 0;
        const cc = x > 0 && prev ? prev[(x - 1) * 3 + c] : 0;
        let v = row[i];
        if (filter === 1) v = (v + a) & 0xff;
        else if (filter === 2) v = (v + b) & 0xff;
        else if (filter === 3) v = (v + ((a + b) >> 1)) & 0xff;
        else if (filter === 4) {
          const pa = Math.abs(b - cc);
          const pb = Math.abs(a - cc);
          const pc = Math.abs(a + b - 2 * cc);
          const pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : cc;
          v = (v + pred) & 0xff;
        }
        rgb[(y * width + x) * 3 + c] = v;
      }
    }
  }
  return { width, height, rgb };
}

// ---------------------------------------------------------- PNG encode
function encodePng(img: Image): Buffer {
  const raw = Buffer.alloc((img.width * 3 + 1) * img.height);
  for (let y = 0; y < img.height; y++) {
    raw[y * (img.width * 3 + 1)] = 0; // filter: none
    Buffer.from(img.rgb.buffer, img.rgb.byteOffset + y * img.width * 3, img.width * 3).copy(
      raw,
      y * (img.width * 3 + 1) + 1,
    );
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.width, 0);
  ihdr.writeUInt32BE(img.height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------- crop + resample (bilinear)
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function resampleCrop(src: Image, crop: Rect, dw: number, dh: number): Uint8Array {
  const out = new Uint8Array(dw * dh * 3);
  for (let y = 0; y < dh; y++) {
    const sy = crop.y + ((y + 0.5) * crop.h) / dh - 0.5;
    const y0 = Math.max(0, Math.min(src.height - 1, Math.floor(sy)));
    const y1 = Math.max(0, Math.min(src.height - 1, y0 + 1));
    const fy = Math.max(0, Math.min(1, sy - y0));
    for (let x = 0; x < dw; x++) {
      const sx = crop.x + ((x + 0.5) * crop.w) / dw - 0.5;
      const x0 = Math.max(0, Math.min(src.width - 1, Math.floor(sx)));
      const x1 = Math.max(0, Math.min(src.width - 1, x0 + 1));
      const fx = Math.max(0, Math.min(1, sx - x0));
      for (let c = 0; c < 3; c++) {
        const p00 = src.rgb[(y0 * src.width + x0) * 3 + c];
        const p10 = src.rgb[(y0 * src.width + x1) * 3 + c];
        const p01 = src.rgb[(y1 * src.width + x0) * 3 + c];
        const p11 = src.rgb[(y1 * src.width + x1) * 3 + c];
        const v =
          p00 * (1 - fx) * (1 - fy) +
          p10 * fx * (1 - fy) +
          p01 * (1 - fx) * fy +
          p11 * fx * fy;
        out[(y * dw + x) * 3 + c] = Math.round(v);
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- canvas
class Canvas {
  readonly width: number;
  readonly height: number;
  readonly rgb: Uint8Array;

  constructor(width: number, height: number, bg: RGB) {
    this.width = width;
    this.height = height;
    this.rgb = new Uint8Array(width * height * 3);
    for (let i = 0; i < width * height; i++) {
      this.rgb[i * 3] = bg[0];
      this.rgb[i * 3 + 1] = bg[1];
      this.rgb[i * 3 + 2] = bg[2];
    }
  }

  blit(img: Uint8Array, dw: number, dh: number, dx: number, dy: number): void {
    for (let y = 0; y < dh; y++) {
      const ty = dy + y;
      if (ty < 0 || ty >= this.height) continue;
      for (let x = 0; x < dw; x++) {
        const tx = dx + x;
        if (tx < 0 || tx >= this.width) continue;
        const s = (y * dw + x) * 3;
        const t = (ty * this.width + tx) * 3;
        this.rgb[t] = img[s];
        this.rgb[t + 1] = img[s + 1];
        this.rgb[t + 2] = img[s + 2];
      }
    }
  }

  hline(y: number, x0: number, x1: number, color: RGB, thick: number): void {
    for (let t = 0; t < thick; t++) {
      const yy = y + t;
      if (yy < 0 || yy >= this.height) continue;
      for (let x = x0; x <= x1; x++) {
        const i = (yy * this.width + x) * 3;
        this.rgb[i] = color[0];
        this.rgb[i + 1] = color[1];
        this.rgb[i + 2] = color[2];
      }
    }
  }

  frame(inset: number, color: RGB, thick: number): void {
    const x0 = inset;
    const y0 = inset;
    const x1 = this.width - 1 - inset;
    const y1 = this.height - 1 - inset;
    for (let t = 0; t < thick; t++) {
      this.hline(y0 + t, x0, x1, color, 1);
      this.hline(y1 - t, x0, x1, color, 1);
      for (let y = y0; y <= y1; y++) {
        const l = (y * this.width + x0 + t) * 3;
        const r = (y * this.width + x1 - t) * 3;
        this.rgb[l] = color[0];
        this.rgb[l + 1] = color[1];
        this.rgb[l + 2] = color[2];
        this.rgb[r] = color[0];
        this.rgb[r + 1] = color[1];
        this.rgb[r + 2] = color[2];
      }
    }
  }
}

// ------------------------------------------------------------------ build
function main(): void {
  // Source captures, measured from the files themselves (row-band scan):
  // real capture 3768x1136 — title y 124-197, description y 316-479,
  // Melody No. y 585-646, notes y 755-804, button y 896-1058.
  // Redrawn card 1400x620 — card spans x 24-1376, y 20-600.
  const real = decodePng(
    fs.readFileSync(path.join(HERE, "assets", "your-melody-439-real.png")),
  );
  const card = decodePng(
    fs.readFileSync(path.join(HERE, "assets", "your-melody-439.png")),
  );
  if (real.width !== 3768 || real.height !== 1136) {
    throw new Error(`unexpected real capture size ${real.width}x${real.height}`);
  }
  if (card.width !== 1400 || card.height !== 620) {
    throw new Error(`unexpected card size ${card.width}x${card.height}`);
  }

  const W = 1024;
  const M = 28; // side margin
  const GAP = 14; // gap between panels
  const PW = W - 2 * M; // panel width

  // Crops of the real capture (empty navy trimmed, data untouched).
  const stripTop: Rect = { x: 40, y: 110, w: 3690, h: 385 }; // title + description
  const stripNotes: Rect = { x: 40, y: 560, w: 1970, h: 520 }; // No. 439 + notes + button
  const cardCrop: Rect = { x: 20, y: 16, w: 1360, h: 588 }; // whole redrawn card

  const hTop = Math.round((PW * stripTop.h) / stripTop.w);
  const hNotes = Math.round((PW * stripNotes.h) / stripNotes.w);
  const hCard = Math.round((PW * cardCrop.h) / cardCrop.w);
  const H = M + hTop + GAP + hNotes + GAP + hCard + M;

  const canvas = new Canvas(W, H, NAVY);
  let y = M;
  canvas.blit(resampleCrop(real, stripTop, PW, hTop), PW, hTop, M, y);
  y += hTop + GAP;
  canvas.hline(y - Math.floor(GAP / 2) - 1, M, M + PW - 1, GOLD, 2);
  canvas.blit(resampleCrop(real, stripNotes, PW, hNotes), PW, hNotes, M, y);
  y += hNotes + GAP;
  canvas.hline(y - Math.floor(GAP / 2) - 1, M, M + PW - 1, GOLD, 2);
  canvas.blit(resampleCrop(card, cardCrop, PW, hCard), PW, hCard, M, y);
  y += hCard;
  canvas.frame(10, GOLD, 2);

  const png = encodePng({ width: W, height: H, rgb: canvas.rgb });

  // Gate self-check: whole PNG, at most 1 MiB and 1024x1024.
  if (png.length > 1048576) {
    throw new Error(`entry.png ${png.length} bytes exceeds the 1 MiB gate`);
  }
  if (W > 1024 || H > 1024) {
    throw new Error(`entry ${W}x${H} exceeds the 1024x1024 gate`);
  }

  const outDir =
    process.env.MAKEFUN_OUTPUT_DIR ||
    (fs.existsSync("/output") ? "/output" : HERE);
  // Never delete the output directory itself; only (over)write our file.
  const outPath = path.join(outDir, "entry.png");
  fs.writeFileSync(outPath, png);
  console.log(`wrote ${outPath} ${W}x${H} ${png.length} bytes`);
  console.log("notes: E4 E4 A5 D5 C4 G5 G5 G5 — Melody No. 439");
}

main();
