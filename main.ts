// Melody in Frame — entry program for Melody No. 439
//
// What this program does
// ----------------------
// It takes TINA's real "Your Melody" capture from symphony-opus.pages.dev
// (Melody No. 439; notes E4 E4 A5 D5 C4 G5 G5 G5) and presents it as one
// framed image, entry.png.
//
// The raw capture is a very wide, mostly empty card, so shrinking it whole
// would make the notes tiny. Instead the program rearranges it with care:
//   * an upper strip keeps the "Your Melody" title and the two-line
//     description at full width;
//   * a middle strip keeps "Melody No. 439", the eight notes and the
//     "Play my melody" button, cropped to the content so the notes stay
//     large.
// No pixel of the capture is recoloured or redrawn — only empty navy is
// trimmed away and the two strips are stacked with a thin gold rule
// between them. Underneath sits the redrawn card (same notes, same
// number, plus beats, holder and wallet) as a data-check companion, so
// the melody can be read twice and the two readings cross-checked.
//
// How it is implemented
// ---------------------
// Pure Node standard library (node:fs, node:path, node:zlib, node:url):
// a hand-written PNG decoder (all five row filters), bilinear resampling
// for the crops, and a hand-written PNG encoder. No image libraries, no
// system fonts, no network access.
//
// Output goes to $MAKEFUN_OUTPUT_DIR/entry.png when that variable is
// set, else /output/entry.png when /output exists, else entry.png next
// to this script. The program is deterministic: the same input bytes
// always produce the same output bytes.

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

const ASSET_REAL = "your-melody-439-real.png"; // real page capture, 3768x1136
const ASSET_CARD = "your-melody-439.png"; // redrawn data-check card, 1400x620

// ------------------------------------------------------------ basic types
type RGB = [number, number, number];

interface Image {
  width: number;
  height: number;
  rgb: Uint8Array; // row-major, 3 bytes per pixel
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

// Palette: navy page background and gold ink, sampled from the capture.
const NAVY: RGB = [13, 25, 60];
const GOLD: RGB = [212, 189, 115];

// ------------------------------------------------------------- CRC-32
// PNG chunk checksums. The table is built once at module load.
const CRC_TABLE = ((): Int32Array => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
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

// ---------------------------------------------------------- PNG decoding
// Paeth predictor (filter type 4): pick whichever of a/b/c lies closest
// to the linear estimate a + b - c.
function paeth(a: number, b: number, c: number): number {
  const pa = Math.abs(b - c);
  const pb = Math.abs(a - c);
  const pc = Math.abs(a + b - 2 * c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

// Undo one filtered scanline into the rgb buffer at row y.
//   left / up / upLeft read already-decoded pixels (0 at the edges).
function unfilterRow(
  rgb: Uint8Array,
  width: number,
  y: number,
  row: Buffer,
  channels: number,
  filter: number,
): void {
  const stride = width * 3;
  for (let x = 0; x < width; x++) {
    for (let c = 0; c < 3; c++) {
      const raw = row[x * channels + c];
      const left = x > 0 ? rgb[y * stride + (x - 1) * 3 + c] : 0;
      const up = y > 0 ? rgb[(y - 1) * stride + x * 3 + c] : 0;
      const upLeft = x > 0 && y > 0 ? rgb[(y - 1) * stride + (x - 1) * 3 + c] : 0;
      let v: number;
      switch (filter) {
        case 0:
          v = raw;
          break;
        case 1:
          v = raw + left;
          break;
        case 2:
          v = raw + up;
          break;
        case 3:
          v = raw + ((left + up) >> 1);
          break;
        case 4:
          v = raw + paeth(left, up, upLeft);
          break;
        default:
          throw new Error(`unknown PNG filter ${filter}`);
      }
      rgb[y * stride + x * 3 + c] = v & 0xff;
    }
  }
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
  const rgb = new Uint8Array(width * height * 3);
  const stride = width * channels;
  let p = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[p++];
    const row = raw.subarray(p, p + stride);
    p += stride;
    unfilterRow(rgb, width, y, row, channels, filter);
  }
  return { width, height, rgb };
}

// ---------------------------------------------------------- PNG encoding
function encodePng(img: Image): Buffer {
  // One filter byte (0 = none) in front of every scanline.
  const rowBytes = img.width * 3;
  const raw = Buffer.alloc((rowBytes + 1) * img.height);
  for (let y = 0; y < img.height; y++) {
    raw[y * (rowBytes + 1)] = 0;
    Buffer.from(img.rgb.buffer, img.rgb.byteOffset + y * rowBytes, rowBytes).copy(
      raw,
      y * (rowBytes + 1) + 1,
    );
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.width, 0);
  ihdr.writeUInt32BE(img.height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// --------------------------------------------- crop + bilinear resample
// Sample src's crop rectangle into a fresh dw x dh rgb buffer. Destination
// pixel centres are mapped back into the crop and bilinearly interpolated
// between the four surrounding source pixels.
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
    // Fill one row with the background colour, then stamp it down.
    const row = new Uint8Array(width * 3);
    for (let x = 0; x < width; x++) {
      row[x * 3] = bg[0];
      row[x * 3 + 1] = bg[1];
      row[x * 3 + 2] = bg[2];
    }
    for (let y = 0; y < height; y++) {
      this.rgb.set(row, y * width * 3);
    }
  }

  // Copy a dw x dh rgb buffer in at (dx, dy), clipped to the canvas.
  blit(img: Uint8Array, dw: number, dh: number, dx: number, dy: number): void {
    for (let y = 0; y < dh; y++) {
      const ty = dy + y;
      if (ty < 0 || ty >= this.height) continue;
      const sRow = y * dw * 3;
      const tRow = ty * this.width * 3;
      if (dx >= 0 && dx + dw <= this.width) {
        this.rgb.set(img.subarray(sRow, sRow + dw * 3), tRow + dx * 3);
      } else {
        for (let x = 0; x < dw; x++) {
          const tx = dx + x;
          if (tx < 0 || tx >= this.width) continue;
          const s = sRow + x * 3;
          const t = tRow + tx * 3;
          this.rgb[t] = img[s];
          this.rgb[t + 1] = img[s + 1];
          this.rgb[t + 2] = img[s + 2];
        }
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

  vline(x: number, y0: number, y1: number, color: RGB, thick: number): void {
    for (let t = 0; t < thick; t++) {
      const xx = x + t;
      if (xx < 0 || xx >= this.width) continue;
      for (let y = y0; y <= y1; y++) {
        const i = (y * this.width + xx) * 3;
        this.rgb[i] = color[0];
        this.rgb[i + 1] = color[1];
        this.rgb[i + 2] = color[2];
      }
    }
  }

  // Rectangular outline `thick` pixels wide, `inset` from every edge.
  frame(inset: number, color: RGB, thick: number): void {
    const x0 = inset;
    const y0 = inset;
    const x1 = this.width - 1 - inset;
    const y1 = this.height - 1 - inset;
    for (let t = 0; t < thick; t++) {
      this.hline(y0 + t, x0, x1, color, 1);
      this.hline(y1 - t, x0, x1, color, 1);
      this.vline(x0 + t, y0, y1, color, 1);
      this.vline(x1 - t, y0, y1, color, 1);
    }
  }
}

// ------------------------------------------------------------- the build
// Load one asset and assert the size the layout below was measured from.
function loadCapture(name: string, wantW: number, wantH: number): Image {
  const img = decodePng(fs.readFileSync(path.join(HERE, "assets", name)));
  if (img.width !== wantW || img.height !== wantH) {
    throw new Error(`unexpected size for ${name}: ${img.width}x${img.height}`);
  }
  return img;
}

// Stack the three panels — title/description strip, notes strip, card —
// on a navy canvas with gold rules between them and a gold frame around
// the whole. Pure layout: no source pixel is altered beyond resampling.
function composeEntry(real: Image, card: Image): Image {
  const W = 1024;
  const M = 28; // side margin
  const GAP = 14; // vertical gap between panels
  const PW = W - 2 * M; // panel width

  // Crops of the real capture: empty navy trimmed, content untouched.
  const stripTop: Rect = { x: 40, y: 110, w: 3690, h: 385 }; // title + description
  const stripNotes: Rect = { x: 40, y: 560, w: 1970, h: 520 }; // No. 439 + notes + button
  const cardCrop: Rect = { x: 20, y: 16, w: 1360, h: 588 }; // the whole redrawn card

  // Each panel keeps its crop's aspect ratio at panel width.
  const hTop = Math.round((PW * stripTop.h) / stripTop.w);
  const hNotes = Math.round((PW * stripNotes.h) / stripNotes.w);
  const hCard = Math.round((PW * cardCrop.h) / cardCrop.w);
  const H = M + hTop + GAP + hNotes + GAP + hCard + M;

  const canvas = new Canvas(W, H, NAVY);
  // The divider rule sits in the middle of each gap.
  const ruleY = (panelBottom: number): number =>
    panelBottom + Math.floor(GAP / 2) - 1;

  let y = M;
  canvas.blit(resampleCrop(real, stripTop, PW, hTop), PW, hTop, M, y);
  y += hTop;
  canvas.hline(ruleY(y), M, M + PW - 1, GOLD, 2);
  y += GAP;
  canvas.blit(resampleCrop(real, stripNotes, PW, hNotes), PW, hNotes, M, y);
  y += hNotes;
  canvas.hline(ruleY(y), M, M + PW - 1, GOLD, 2);
  y += GAP;
  canvas.blit(resampleCrop(card, cardCrop, PW, hCard), PW, hCard, M, y);
  canvas.frame(10, GOLD, 2);

  return { width: W, height: H, rgb: canvas.rgb };
}

// The competition gate: the whole PNG must fit 1 MiB and 1024x1024.
function checkGate(png: Buffer, width: number, height: number): void {
  if (png.length > 1048576) {
    throw new Error(`entry.png ${png.length} bytes exceeds the 1 MiB gate`);
  }
  if (width > 1024 || height > 1024) {
    throw new Error(`entry ${width}x${height} exceeds the 1024x1024 gate`);
  }
}

function main(): void {
  // Content bands of the real capture, measured by scanning its rows:
  // title y 124-197, description y 316-479, "Melody No." y 585-646,
  // notes y 755-804, button y 896-1058. The redrawn card spans
  // x 24-1376, y 20-600 of its 1400x620 canvas.
  const real = loadCapture(ASSET_REAL, 3768, 1136);
  const card = loadCapture(ASSET_CARD, 1400, 620);

  const entry = composeEntry(real, card);
  const png = encodePng(entry);
  checkGate(png, entry.width, entry.height);

  const outDir =
    process.env.MAKEFUN_OUTPUT_DIR ||
    (fs.existsSync("/output") ? "/output" : HERE);
  // The output directory itself is never deleted — only our file is
  // (over)written inside it.
  const outPath = path.join(outDir, "entry.png");
  fs.writeFileSync(outPath, png);
  console.log(`wrote ${outPath} ${entry.width}x${entry.height} ${png.length} bytes`);
  console.log("notes: E4 E4 A5 D5 C4 G5 G5 G5 — Melody No. 439");
}

main();
