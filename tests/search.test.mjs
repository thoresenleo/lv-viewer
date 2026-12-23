// SPDX-License-Identifier: MIT
import assert from "node:assert/strict";
import { test } from "node:test";
import { file, page } from "./fakedom.mjs";
import { LV, example, exampleText, load } from "./load.mjs";

const model = example("angebot_huber.onlv");
const found = (query, m = model) => LV.search(m, query).map((p) => p.code);

test("words from number, short text, long text, base text and entries", () => {
  assert.deepEqual(found("bauzaun"), ["00.11.02"]);
  assert.deepEqual(found("07.02.0"), ["07.02.03", "07.02.04", "07.02.06"]);
  assert.deepEqual(found("verklebt"), ["07.02.04"]);
  assert.deepEqual(found("Bodenklasse"), ["02.01.01A", "02.01.01B"]);
  assert.deepEqual(found("schottergrube"), ["02.01.05"]);
});

test("every word has to match; umlauts, ss and capitals do not matter", () => {
  assert.deepEqual(found("aushub 4,0"), ["02.01.01B"]);
  assert.deepEqual(found("  DÄMMUNG   16  "), ["07.02.04"]);
  assert.deepEqual(found("daemmung"), ["07.02.04"]);
  assert.deepEqual(found("maß"), found("mass"));
  assert.deepEqual(found("abbauen aufstellen"), ["00.11.02"]);
  assert.deepEqual(found("gibtesnicht"), []);
  assert.deepEqual(found(""), []);
  assert.deepEqual(found("   "), []);
  assert.deepEqual(found(".*("), []);
});

test("the snippet shows where a word was found", () => {
  const dam = model.positions[7];
  assert.equal(LV.snippet(dam, "perimeter"), "");
  assert.match(LV.snippet(dam, "verklebt"), /vollflächig verklebt/);
  assert.match(LV.snippet(dam, "vollflaechig"), /XPS/);
});

test("the page lists hits, opens them and returns to the tree", async () => {
  const { $, ui } = page();
  await ui.take([file("a.onlv", exampleText("angebot_huber.onlv"))], "view");
  const type = (value) => { $("search").value = value; $("search").dispatch("input"); };
  type("aushub");
  assert.equal($("search-info").hidden, false);
  assert.equal($("search-info").textContent, "2 Treffer");
  assert.equal($("expand").hidden, true);
  assert.equal($("tree").byClass("group").length, 0);
  $("tree").byClass("row")[1].click();
  assert.match($("detail").textContent, /02\.01\.01B/);
  type("nirgends");
  assert.equal($("search-info").textContent, "Keine Position gefunden.");
  type("");
  assert.equal($("search-info").hidden, true);
  assert.equal($("expand").hidden, false);
  assert.equal($("tree").byClass("group").length, 3);
});

test("a large file opens and searches quickly, and long hit lists are cut", async () => {
  const { largeLv } = await import("./testdata.mjs");
  const text = largeLv(40, 99);
  let start = performance.now();
  const big = load(text);
  const opened = performance.now() - start;
  start = performance.now();
  assert.equal(found("mauerwerk", big).length, 3960);
  const searched = performance.now() - start;
  assert.equal(big.positions.length, 3960);
  assert.ok(opened < 5000, `opened in ${opened} ms`);
  assert.ok(searched < 1000, `searched in ${searched} ms`);
  const { $, ui } = page();
  await ui.take([file("gross.onlv", text)], "view");
  assert.equal($("tree").byClass("row").length, 40);
  $("search").value = "mauerwerk";
  $("search").dispatch("input");
  assert.equal($("tree").byClass("row").length, 500);
  assert.match($("search-info").textContent, /3960 Treffer, die ersten 500/);
});
