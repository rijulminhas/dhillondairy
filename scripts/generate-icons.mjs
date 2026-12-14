// Generates all DhillonDairy brand assets from one geometric DD monogram.
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";

const GREEN = "#0F4C45";
const CREAM = "#FBF6E6";
const MINT = "#BFD9CB";

// Two geometric "D" glyphs (vertical stem + half-ring counter), the second one tinted like fresh milk on forest green.
const d = (x, y, fill) => `
  <path fill="${fill}" fill-rule="evenodd" transform="translate(${x} ${y})"
    d="M0 0H60A100 100 0 0 1 60 200H0Z M38 38H60A62 62 0 0 1 60 162H38Z"/>`;

const mark = `${d(88, 156, CREAM)}${d(264, 156, MINT)}`;

const svg = (rounded, withBg = true) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${withBg ? `<rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="${GREEN}"/>` : ""}
  ${mark}
</svg>`;

const out = (p) => `public/${p}`;
await mkdir("public/icons", { recursive: true });
await mkdir("public/logo", { recursive: true });

await writeFile(out("logo/logo.svg"), svg(true));
// Light-background variant of the mark (no tile) for use on cream/white surfaces.
await writeFile(
  out("logo/logo-mark.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="60 130 392 252" width="392" height="252">
  <g>${d(88, 156, GREEN)}${d(264, 156, "#3E8A78")}</g></svg>`,
);

const png = (size, svgString, file) =>
  sharp(Buffer.from(svgString), { density: 384 }).resize(size, size).png().toFile(out(file));

await png(512, svg(true), "logo/logo-512.png");
await png(16, svg(true), "icons/icon-16.png");
await png(32, svg(true), "icons/icon-32.png");
await png(180, svg(false), "icons/apple-touch-icon.png"); // iOS applies its own rounding
await png(192, svg(true), "icons/icon-192.png");
await png(512, svg(true), "icons/icon-512.png");
await png(512, svg(false), "icons/icon-maskable-512.png");

// favicon.ico embedding the 16 and 32 PNGs
const imgs = await Promise.all(
  [16, 32].map((s) => sharp(Buffer.from(svg(true)), { density: 384 }).resize(s, s).png().toBuffer()),
);
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(imgs.length, 4);
let offset = 6 + 16 * imgs.length;
const entries = imgs.map((buf, i) => {
  const e = Buffer.alloc(16);
  const s = [16, 32][i];
  e.writeUInt8(s, 0);
  e.writeUInt8(s, 1);
  e.writeUInt16LE(1, 4);
  e.writeUInt16LE(32, 6);
  e.writeUInt32LE(buf.length, 8);
  e.writeUInt32LE(offset, 12);
  offset += buf.length;
  return e;
});
await writeFile(out("favicon.ico"), Buffer.concat([header, ...entries, ...imgs]));
process.stdout.write("Brand assets generated.\n");
