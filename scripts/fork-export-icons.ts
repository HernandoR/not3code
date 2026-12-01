#!/usr/bin/env node
// Fork-owned: draws the fork's icons over upstream's at the same paths and sizes, so build code
// needs no hook. fork/sync-upstream.sh re-runs it: node scripts/fork-export-icons.ts
// @effect-diagnostics nodeBuiltinImport:off globalConsole:off - Standalone tool, no Effect runtime.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import sharp from "sharp";

import { BRAND_ASSET_PATHS } from "./lib/brand-assets.ts";
import { rebrandText } from "./lib/fork/brand.ts";
import { encodePngIco, readPngDimensions, WINDOWS_ICON_SIZES } from "./lib/icon-export.ts";

const ROOT = NodePath.resolve(import.meta.dirname, "..");

/** The "≠3" mark in a 99.4 x 60 box; the same path as the T3Wordmark components. */
const FORK_MARK_PATH =
  "M4 18H46V26H4ZM4 34H46V42H4ZM34 4H41L19 56H12ZM56 6H94V14H56ZM66 26H94V34H66ZM56 46H94V54H56ZM86 6H94V54H86Z";
const MARK_WIDTH = 99.4;
const MARK_HEIGHT = 60;

const TILE_COLORS = { production: "#111111", nightly: "#3b1f6e", development: "#1d4ed8" } as const;
type Channel = keyof typeof TILE_COLORS;
/** iOS masks its own corners; macOS icons sit inset on a transparent canvas; the rest fill it. */
type Shape = "square" | "macos" | "rounded";

function iconSvg(size: number, channel: Channel, shape: Shape): string {
  const inset = shape === "macos" ? size * 0.1 : 0;
  const tile = size - inset * 2;
  const radius = shape === "square" ? 0 : tile * 0.225;
  const markWidth = tile * 0.7;
  const scale = markWidth / MARK_WIDTH;
  const x = inset + (tile - markWidth) / 2;
  const y = inset + (tile - MARK_HEIGHT * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect x="${inset}" y="${inset}" width="${tile}" height="${tile}" rx="${radius}" fill="${TILE_COLORS[channel]}"/>
  <path transform="translate(${x} ${y}) scale(${scale})" d="${FORK_MARK_PATH}" fill="#ffffff"/>
</svg>`;
}

const renderPng = (size: number, channel: Channel, shape: Shape) =>
  sharp(Buffer.from(iconSvg(size, channel, shape)))
    .png()
    .toBuffer();

function channelOf(key: string): Channel {
  if (key.startsWith("nightly")) return "nightly";
  if (key.startsWith("development")) return "development";
  return "production";
}

function shapeOf(path: string): Shape {
  if (path.includes("-ios-")) return "square";
  if (path.includes("-macos-")) return "macos";
  return "rounded";
}

async function writeIcon(relativePath: string, channel: Channel): Promise<void> {
  const target = NodePath.join(ROOT, relativePath);
  if (relativePath.endsWith(".ico")) {
    const images = await Promise.all(
      WINDOWS_ICON_SIZES.map(async (size) => ({
        size,
        contents: await renderPng(size, channel, "rounded"),
      })),
    );
    NodeFS.writeFileSync(target, encodePngIco(images));
    return;
  }
  // Keep each file's existing dimensions, so nothing that reads it needs to change.
  const { width } = readPngDimensions(NodeFS.readFileSync(target));
  NodeFS.writeFileSync(target, await renderPng(width, channel, shapeOf(relativePath)));
}

/** DMG backgrounds: upstream's wordmark (a nested <svg> with its own viewBox) and product name. */
function replaceDmgWordmark(relativePath: string): void {
  const target = NodePath.join(ROOT, relativePath);
  const svg = rebrandText(NodeFS.readFileSync(target, "utf8"))
    .replace('viewBox="15.5309 37 94.3941 56.96"', `viewBox="0 0 ${MARK_WIDTH} ${MARK_HEIGHT}"`)
    .replace(/d="M33\.4509[^"]*"/u, `d="${FORK_MARK_PATH}"`);
  NodeFS.writeFileSync(target, svg);
}

const written: string[] = [];
for (const [key, relativePath] of Object.entries(BRAND_ASSET_PATHS)) {
  if (!/\.(?:png|ico)$/u.test(relativePath)) continue;
  await writeIcon(relativePath, channelOf(key));
  written.push(relativePath);
}
for (const name of [
  "favicon.ico",
  "favicon-16x16.png",
  "favicon-32x32.png",
  "apple-touch-icon.png",
  "icon-192x192.png",
  "icon-512x512.png",
]) {
  const relativePath = `apps/web/public/${name}`;
  await writeIcon(relativePath, "development");
  written.push(relativePath);
}
for (const channel of ["latest", "nightly"]) {
  const relativePath = `apps/desktop/resources/dmg/dmg-background-${channel}.svg`;
  replaceDmgWordmark(relativePath);
  written.push(relativePath);
}
console.log(`fork icons: wrote ${written.length} files`);
