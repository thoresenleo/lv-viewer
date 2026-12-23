// SPDX-License-Identifier: MIT
import assert from "node:assert/strict";
import { test } from "node:test";
import { file, page } from "./fakedom.mjs";
import { LV, example, exampleText, load } from "./load.mjs";

const huber = example("angebot_huber.onlv");
const gruber = example("angebot_gruber.onlv");
const huberText = exampleText("angebot_huber.onlv");
const gruberText = exampleText("angebot_gruber.onlv");
const rowOf = (result, key) => result.rows.find((r) => r.key === key);
const flags = (result, key) => rowOf(result, key).flags.map((f) => f.name);

test("positions are matched by number, with differences per position", () => {
  const result = LV.compare(huber, gruber);
  assert.equal(result.rows.length, 9);
  assert.equal(rowOf(result, "00.11.01").diff, 20000);
  assert.ok(Math.abs(rowOf(result, "00.11.01").percent - 20000 / 430000) < 1e-12);
  assert.equal(rowOf(result, "07.02.03").diff, 4279880 - 4239268);
  assert.deepEqual(flags(result, "07.02.04"), ["notOfferedB", "gap"]);
  assert.equal(rowOf(result, "07.02.04").diff, null);
  assert.deepEqual(flags(result, "02.01.01A"), ["quantity"]);
  assert.deepEqual(flags(result, "02.01.05"), ["gap"]);
  assert.deepEqual(flags(result, "07.02.03"), []);
  assert.equal(rowOf(result, "02.01.09").diff, null);
});

test("sums per group, over all and over the positions both offer", () => {
  const { sums, sections } = LV.compare(huber, gruber);
  assert.equal(sums.a, huber.totals.computed);
  assert.equal(sums.b, gruber.totals.computed);
  assert.equal(sums.common, 6);
  assert.equal(sums.commonA, huber.totals.computed - 973750);
  assert.equal(sums.commonB, gruber.totals.computed);
  assert.deepEqual(sections.map((s) => s.code), ["00", "02", "07"]);
  assert.equal(sections[2].a, huber.tree[2].total);
  assert.equal(sections.reduce((sum, s) => sum + s.b, 0), sums.b);
});

test("missing, added and changed positions", () => {
  const fewer = gruberText.replace(/<grundtextnr nr="02"><ungeteilteposition[\s\S]*?<\/grundtextnr>/, "");
  const renamed = load(fewer.replace("Ortbetonwand 25 cm", "Ortbetonwand 20 cm")
    .replace('<grundtextnr nr="09">', '<grundtextnr nr="10">')
    .replace("<einheit>t</einheit>", "<einheit>kg</einheit>")
    .replace("vollflächig verklebt", "punktweise verklebt"));
  const result = LV.compare(huber, renamed);
  assert.deepEqual(flags(result, "00.11.02"), ["onlyA"]);
  assert.deepEqual(flags(result, "02.01.09"), ["onlyA"]);
  assert.deepEqual(flags(result, "02.01.10"), ["onlyB"]);
  assert.deepEqual(flags(result, "07.02.03"), ["text"]);
  assert.ok(flags(result, "07.02.04").includes("text"));
  assert.ok(flags(result, "02.01.05").includes("unit"));
  assert.equal(result.sums.onlyA, 98600);
  assert.match(result.notes.join(" "), /2 Positionen nur in A \(986,00\)/);
  assert.match(result.notes.join(" "), /1 Position nur in B/);
  const order = result.rows.map((r) => r.key);
  assert.deepEqual(order, [...order].sort((a, b) => a.localeCompare(b, "de", { numeric: true })));
});

test("bidder entries are not counted as a change of the tender text", () => {
  const result = LV.compare(huber, gruber);
  assert.ok(result.rows.every((r) => !r.flags.some((f) => f.name === "text")));
});

test("unrelated files, other currencies and files without prices are pointed out", () => {
  const other = load(gruberText.replace(/<lg nr="0/g, '<lg nr="9').replace("<wkz>EUR</wkz>", "<wkz>CHF</wkz>"));
  const notes = LV.compare(huber, other).notes.join(" ");
  assert.match(notes, /nicht zum selben LV/);
  assert.match(notes, /EUR und CHF/);
  assert.match(LV.compare(huber, example("ausschreibung.onlv")).notes.join(" "), /Datei B enthält keine Preise \(Ausschreibungs-LV\)/);
});

test("a number that occurs twice is compared in order", () => {
  const twice = load(huberText.replace('<grundtextnr nr="02">', '<grundtextnr nr="01">'));
  const result = LV.compare(twice, twice);
  assert.equal(result.rows.length, 9);
  assert.ok(rowOf(result, "00.11.01 (2.)"));
});

test("a file compared with itself shows no difference", () => {
  const result = LV.compare(huber, huber);
  assert.ok(result.rows.every((r) => !r.flags.length && !r.diff));
  assert.deepEqual(result.notes, ["Keine Unterschiede zwischen den Positionen."]);
});

// --------------------------------------------------------------------- page

const settle = () => new Promise((resolve) => setImmediate(resolve));

test("choosing A and then B shows the comparison", async () => {
  const { $, ui } = page();
  ui.selectTab("compare");
  assert.equal($("compare").hidden, false);
  assert.equal($("view").hidden, true);
  await ui.take([file("h.onlv", huberText)], "a");
  assert.equal($("compare-result").hidden, true);
  assert.match($("name-a").textContent, /Baumeister Huber GmbH · Angebots-LV · h\.onlv · 9 Positionen/);
  await ui.take([file("g.onlv", gruberText)], "b");
  assert.equal($("compare-result").hidden, false);
  assert.equal($("compare-hint").hidden, true);
  const stats = $("compare-stats").textContent;
  assert.match(stats, /80\.812,93/);
  assert.match(stats, /72\.589,55/);
  assert.match(stats, /−8\.223,38/);
  // Gruber leaves one position out, so the lower total must not read as "cheaper".
  assert.match(stats, /nicht direkt vergleichbar/);
  assert.doesNotMatch(stats, /ist günstiger/);
  assert.equal($("compare-caveat").hidden, false);
  assert.match($("compare-caveat").textContent,
    /Bei Gruber Bau KG \(B\) fehlen Positionen, die bei Baumeister Huber GmbH \(A\) 9\.737,50 ausmachen\./);
  assert.match($("compare-caveat").textContent, /Huber GmbH \(A\) um 1\.514,12 günstiger/);
  assert.equal($("compare-table").byTag("tr").length, 10);
  assert.equal($("group-table").byTag("tr").length, 5);
  assert.match($("compare-notes").textContent, /B bietet 1 Position nicht an/);
});

test("complete offers carry no warning and name the cheaper one", async () => {
  const { $, ui } = page();
  ui.selectTab("compare");
  await ui.take([file("h.onlv", huberText), file("again.onlv", huberText)], null);
  assert.equal($("compare-caveat").hidden, true);
  assert.match($("compare-stats").textContent, /Beide gleich/);
  assert.deepEqual(LV.compare(huber, huber).caveat, []);
});

test("both files at once, filter, search, sort, texts and swap", async () => {
  const { $, ui } = page();
  ui.selectTab("compare");
  await ui.take([file("h.onlv", huberText), file("g.onlv", gruberText)], null);
  const table = () => $("compare-table").byTag("tr").slice(1);
  const numbers = () => table().map((r) => r.byClass("link")[0]?.textContent).filter(Boolean);
  const change = (id, value) => { $(id).value = value; $(id).dispatch("change"); };
  change("compare-filter", "flags");
  assert.deepEqual(numbers(), ["02.01.01A", "02.01.05", "02.01.09", "07.02.04", "07.02.06"].filter((n) =>
    ui.state.result.rows.find((r) => r.key === n).flags.length));
  change("compare-filter", "price");
  assert.equal(numbers().length, 6);
  change("compare-filter", "all");
  change("compare-sort", "diff");
  assert.equal(numbers()[0], "02.01.05");
  $("compare-search").value = "wand";
  $("compare-search").dispatch("input");
  assert.deepEqual(numbers(), ["07.02.03"]);
  assert.match($("compare-count").textContent, /^1 von 9/);

  // Clicking the number button reaches the row and toggles the texts.
  const open = $("compare-table").byClass("link")[0];
  open.click();
  assert.equal($("compare-table").byClass("sides").length, 1);
  assert.match($("compare-table").byClass("sides")[0].textContent, /A · Baumeister Huber GmbH.*Stahlbetonwand.*B · Gruber Bau KG/);
  open.click();
  assert.equal($("compare-table").byClass("sides").length, 0);

  $("swap").click();
  assert.match($("name-a").textContent, /Gruber/);
  assert.match($("compare-stats").textContent, /\+8\.223,38/);
});

test("a second file replaces B, a broken one leaves the comparison", async () => {
  const { $, ui } = page();
  ui.selectTab("compare");
  await ui.take([file("h.onlv", huberText), file("g.onlv", gruberText)], null);
  await ui.take([file("g2.onlv", gruberText)], null);
  assert.equal(ui.state.b.fileName, "g2.onlv");
  assert.equal(ui.state.a.fileName, "h.onlv");
  await ui.take([file("x.onlv", "kaputt")], "b");
  assert.match($("message").textContent, /„x\.onlv“/);
  assert.equal(ui.state.b.fileName, "g2.onlv");
  await ui.take([file("h.onlv", huberText), file("g.onlv", gruberText), file("c.onlv", huberText)], null);
  assert.match($("message").textContent, /zwei Angebote/);
  await settle();
});
