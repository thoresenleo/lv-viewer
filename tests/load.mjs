// SPDX-License-Identifier: MIT
// Loads the program out of the HTML file, exactly as the browser gets it.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const html = readFileSync(join(root, "lv-viewer.html"), "utf8");

export function script(id) {
  const found = new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`).exec(html);
  if (!found) throw new Error(`no script ${id}`);
  return found[1];
}

new Function(script("lv-core"))();
export const LV = globalThis.LV;

export const bytes = (text) => new TextEncoder().encode(text);
export const load = (text, name = "test.onlv") => LV.loadLv(bytes(text), name);
export const example = (name) => LV.loadLv(new Uint8Array(readFileSync(join(root, "beispiele", name))), name);
export const exampleText = (name) => readFileSync(join(root, "beispiele", name), "utf8");
