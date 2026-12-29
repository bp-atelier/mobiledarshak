#!/usr/bin/env node
/**
 * Pure-Node PNG icon generator for Mobiledarshak.
 * Zero external dependencies — uses analytic SDF rendering with 4x4 supersampling
 * and Node's built-in `zlib.deflateSync` to encode crisp RGBA/RGB PNGs.
 *
 * Outputs:
 *   public/icons/icon-192.png          (192x192, rounded corners, warm cream bg)
 *   public/icons/icon-512.png          (512x512, rounded corners, warm cream bg)
 *   public/icons/icon-maskable-192.png (192x192, solid #FAF6EE, artwork within center 80% safe circle)
 *   public/icons/icon-maskable-512.png (512x512, solid #FAF6EE, artwork within center 80% safe circle)
 *   public/icons/apple-touch-icon-180.png (180x180, solid #FAF6EE, zero transparency)
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../public/icons');

// Palette: Paper & Ink Kaaldarshak
const C_BG_TOP = [253, 249, 242];      // #FDF9F2
const C_BG_BOT = [242, 231, 211];      // #F2E7D3
const C_BG_SOLID = [250, 246, 238];    // #FAF6EE
const C_SURFACE = [255, 253, 249];     // #FFFDF9
const C_VERMILION = [200, 75, 49];     // #C84B31
const C_VERMILION_TOP = [212, 87, 59]; // #D4573B
const C_VERMILION_BOT = [184, 62, 37]; // #B83E25
const C_GOLD = [217, 138, 26];         // #D98A1A
const C_GOLD_TOP = [240, 168, 48];     // #F0A830
const C_RING = [226, 209, 179];        // #E2D1B3

// CRC32 table for PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba, hasAlpha = true) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = hasAlpha ? 6 : 2; // RGBA (6) or RGB (2)
  ihdr[10] = 0; // compression deflate
  ihdr[11] = 0; // filter adaptive
  ihdr[12] = 0; // non-interlaced

  const bpp = hasAlpha ? 4 : 3;
  const raw = Buffer.alloc(height * (1 + width * bpp));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * bpp);
    raw[rowStart] = 0; // filter type 0 (None)
    for (let x = 0; x < width; x++) {
      const si = (y * width + x) * 4;
      const di = rowStart + 1 + x * bpp;
      raw[di] = rgba[si];
      raw[di + 1] = rgba[si + 1];
      raw[di + 2] = rgba[si + 2];
      if (hasAlpha) raw[di + 3] = rgba[si + 3];
    }
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

// --- SDF helpers (all in 512x512 virtual canvas coordinates) ---
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function blendOver(dst, sr, sg, sb, sa) {
  if (sa <= 0) return;
  const a = clamp(sa, 0, 1);
  const da = dst[3];
  const outA = a + da * (1 - a);
  if (outA <= 0) return;
  dst[0] = (sr * a + dst[0] * da * (1 - a)) / outA;
  dst[1] = (sg * a + dst[1] * da * (1 - a)) / outA;
  dst[2] = (sb * a + dst[2] * da * (1 - a)) / outA;
  dst[3] = outA;
}

function sdCircle(px, py, cx, cy, r) {
  return Math.hypot(px - cx, py - cy) - r;
}

function sdRoundBox(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function cov(dist, aa) {
  return clamp(0.5 - dist / aa, 0, 1);
}

// Sun rays matching favicon.svg
const SUN_RAYS = [
  [256, 82, 256, 108],
  [180, 102, 194, 124],
  [332, 102, 318, 124],
  [126, 154, 148, 168],
  [386, 154, 364, 168],
  [104, 220, 130, 220],
  [408, 220, 382, 220],
];

const CALENDAR_DOTS = [
  [192, 366, C_GOLD, 1.0],
  [234, 366, C_GOLD, 1.0],
  [278, 366, C_GOLD, 1.0],
  [320, 366, C_GOLD, 1.0],
  [192, 392, C_GOLD, 0.45],
  [234, 392, C_GOLD, 0.45],
  [278, 392, C_VERMILION, 1.0],
  [320, 392, C_GOLD, 0.45],
];

/**
 * Evaluate color at normalized icon coordinate (nx, ny) in [0, 1] x [0, 1].
 * mode: 'standard' (rounded cream card), 'maskable' (solid #FAF6EE, scaled 0.72 inside 80% safe circle),
 *       'apple' (solid #FAF6EE, scaled 0.90, no transparency).
 */
function samplePixel(nx, ny, mode, pxSize) {
  const dst = [0, 0, 0, 0];
  const aa = (512 / pxSize) * 1.15;

  // Background layer
  if (mode === 'standard') {
    const vx = nx * 512;
    const vy = ny * 512;
    const dBg = sdRoundBox(vx, vy, 256, 256, 256, 256, 108);
    const aBg = cov(dBg, aa);
    if (aBg <= 0) return dst;
    const t = clamp((nx + ny) * 0.5, 0, 1);
    blendOver(
      dst,
      mix(C_BG_TOP[0], C_BG_BOT[0], t),
      mix(C_BG_TOP[1], C_BG_BOT[1], t),
      mix(C_BG_TOP[2], C_BG_BOT[2], t),
      aBg
    );
  } else {
    // Solid #FAF6EE background with zero transparency for maskable & apple-touch-icon
    dst[0] = C_BG_SOLID[0];
    dst[1] = C_BG_SOLID[1];
    dst[2] = C_BG_SOLID[2];
    dst[3] = 1;
  }

  // Transform virtual coordinates for artwork scale
  // Maskable safe circle = 80% diameter (radius 0.40). With outer ring r=206/512=0.402,
  // scaling by 0.76 puts outer ring at 0.306 radius (61% diameter, comfortably inside 80% safe circle!).
  const artScale = mode === 'maskable' ? 0.76 : mode === 'apple' ? 0.88 : 0.96;
  const x = 256 + ((nx - 0.5) * 512) / artScale;
  const y = 256 + ((ny - 0.5) * 512) / artScale;
  const aaArt = aa / artScale;

  // Subtle subtle radial glow behind center
  const distGlow = Math.hypot(x - 256, y - 236);
  if (distGlow < 190 && mode !== 'standard') {
    const gt = 1 - distGlow / 190;
    blendOver(dst, 255, 252, 245, gt * 0.4);
  }

  // Outer ornamental rings
  const dOuterRing = Math.abs(sdCircle(x, y, 256, 256, 206)) - 2.2;
  blendOver(dst, C_RING[0], C_RING[1], C_RING[2], cov(dOuterRing, aaArt));

  const dInnerRing = Math.abs(sdCircle(x, y, 256, 256, 192)) - 1.2;
  blendOver(dst, C_GOLD[0], C_GOLD[1], C_GOLD[2], cov(dInnerRing, aaArt) * 0.45);

  // Soft solar aura disc
  const dAura = sdCircle(x, y, 256, 204, 88);
  blendOver(dst, C_GOLD[0], C_GOLD[1], C_GOLD[2], cov(dAura, aaArt) * 0.16);

  // Sun rays
  for (const [ax, ay, bx, by] of SUN_RAYS) {
    const dRay = sdSegment(x, y, ax, ay, bx, by) - 7;
    const rt = clamp((y - 75) / 155, 0, 1);
    blendOver(
      dst,
      mix(C_GOLD_TOP[0], C_GOLD[0], rt),
      mix(C_GOLD_TOP[1], C_GOLD[1], rt),
      mix(C_GOLD_TOP[2], C_GOLD[2], rt),
      cov(dRay, aaArt)
    );
  }

  // Calendar plaque shadow (soft ground lift)
  const dCalShadow = sdRoundBox(x, y - 5, 256, 357, 109, 56, 22);
  blendOver(dst, 120, 60, 30, cov(dCalShadow, aaArt * 3.5) * 0.12);

  // Calendar plaque white body
  const dCal = sdRoundBox(x, y, 256, 357, 108, 55, 22);
  blendOver(dst, C_SURFACE[0], C_SURFACE[1], C_SURFACE[2], cov(dCal, aaArt));

  // Calendar vermilion top header clipped to plaque shape
  const dHeaderBand = y - 342;
  const dHeader = Math.max(dCal, dHeaderBand);
  const ht = clamp((y - 302) / 40, 0, 1);
  blendOver(
    dst,
    mix(C_VERMILION_TOP[0], C_VERMILION_BOT[0], ht),
    mix(C_VERMILION_TOP[1], C_VERMILION_BOT[1], ht),
    mix(C_VERMILION_TOP[2], C_VERMILION_BOT[2], ht),
    cov(dHeader, aaArt)
  );

  // Calendar border stroke (10px wide centered on boundary)
  const dCalStroke = Math.abs(dCal) - 5;
  blendOver(dst, C_VERMILION[0], C_VERMILION[1], C_VERMILION[2], cov(dCalStroke, aaArt));

  // Binding rings on calendar top
  for (const bx of [208, 304]) {
    const dBind = sdRoundBox(x, y, bx, 302, 8, 16, 8);
    blendOver(dst, C_BG_SOLID[0], C_BG_SOLID[1], C_BG_SOLID[2], cov(dBind, aaArt));
    const dBindStroke = Math.abs(dBind) - 3;
    blendOver(dst, C_VERMILION[0], C_VERMILION[1], C_VERMILION[2], cov(dBindStroke, aaArt));
  }

  // Calendar day grid dots
  for (const [dx, dy, col, alpha] of CALENDAR_DOTS) {
    const dDot = sdCircle(x, y, dx, dy, 8.2);
    blendOver(dst, col[0], col[1], col[2], cov(dDot, aaArt) * alpha);
  }

  // Crescent moon (outer circle minus offset inner circle)
  const dMoonOuter = sdCircle(x, y, 256, 200, 70);
  const dMoonCut = sdCircle(x, y, 288, 190, 62);
  const dCrescent = Math.max(dMoonOuter, -dMoonCut);
  const mt = clamp((y - 130) / 140, 0, 1);
  blendOver(
    dst,
    mix(C_VERMILION_TOP[0], C_VERMILION_BOT[0], mt),
    mix(C_VERMILION_TOP[1], C_VERMILION_BOT[1], mt),
    mix(C_VERMILION_TOP[2], C_VERMILION_BOT[2], mt),
    cov(dCrescent, aaArt)
  );

  // Small auspicious gold star/bindu inside crescent curve
  const dStar = sdCircle(x, y, 288, 180, 13.5);
  const st = clamp((y - 166) / 28, 0, 1);
  blendOver(
    dst,
    mix(C_GOLD_TOP[0], C_GOLD[0], st),
    mix(C_GOLD_TOP[1], C_GOLD[1], st),
    mix(C_GOLD_TOP[2], C_GOLD[2], st),
    cov(dStar, aaArt)
  );

  return dst;
}

function renderIcon(size, mode, hasAlpha) {
  const rgba = new Uint8Array(size * size * 4);
  const samples = size <= 192 ? 4 : 2; // 4x4 supersampling on smaller icons, 2x2 on 512px
  const invS = 1 / samples;
  const invCount = 1 / (samples * samples);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const nx = (x + (sx + 0.5) * invS) / size;
          const ny = (y + (sy + 0.5) * invS) / size;
          const px = samplePixel(nx, ny, mode, size);
          // Premultiply for proper AA averaging
          r += px[0] * px[3];
          g += px[1] * px[3];
          b += px[2] * px[3];
          a += px[3];
        }
      }
      const outA = a * invCount;
      const idx = (y * size + x) * 4;
      if (outA > 0) {
        rgba[idx] = Math.round(clamp((r * invCount) / outA, 0, 255));
        rgba[idx + 1] = Math.round(clamp((g * invCount) / outA, 0, 255));
        rgba[idx + 2] = Math.round(clamp((b * invCount) / outA, 0, 255));
      }
      rgba[idx + 3] = hasAlpha ? Math.round(clamp(outA * 255, 0, 255)) : 255;
    }
  }

  return encodePNG(size, size, rgba, hasAlpha);
}

const TARGETS = [
  { file: 'icon-192.png', size: 192, mode: 'standard', hasAlpha: true },
  { file: 'icon-512.png', size: 512, mode: 'standard', hasAlpha: true },
  { file: 'icon-maskable-192.png', size: 192, mode: 'maskable', hasAlpha: false },
  { file: 'icon-maskable-512.png', size: 512, mode: 'maskable', hasAlpha: false },
  { file: 'apple-touch-icon-180.png', size: 180, mode: 'apple', hasAlpha: false },
];

fs.mkdirSync(OUT_DIR, { recursive: true });

for (const t of TARGETS) {
  const png = renderIcon(t.size, t.mode, t.hasAlpha);
  const outPath = path.join(OUT_DIR, t.file);
  fs.writeFileSync(outPath, png);

  // Verify PNG signature and IHDR dimensions
  const w = png.readUInt32BE(16);
  const h = png.readUInt32BE(20);
  const colorType = png[25];
  console.log(
    `Generated ${t.file}: ${w}x${h}, colorType=${colorType} (${t.hasAlpha ? 'RGBA' : 'RGB'}), ${png.length} bytes`
  );
}
