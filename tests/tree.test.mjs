// SPDX-License-Identifier: MIT
// Positions as a tree: structure, sums, checks, and the page showing them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { file, page } from "./fakedom.mjs";
import { LV, example, exampleText, load } from "./load.mjs";

const offer = exampleText("angebot_huber.onlv");
const codes = (model) => model.positions.map((p) => p.code);
const ALL = ["00.11.01", "00.11.02", "02.01.01A", "02.01.01B", "02.01.05", "02.01.09", "07.02.03", "07.02.04", "07.02.06"];

test("numbers follow group, subgroup, position and follow-on letter", () => {
  const model = example("angebot_huber.onlv");
  assert.deepEqual(codes(model), ALL);
  assert.deepEqual(model.tree.map((n) => `${n.kind} ${n.code} ${n.title}`), [
    "lg 00 Allgemeine Bestimmungen", "lg 02 Erdarbeiten", "lg 07 Beton- und Stahlbetonarbeiten"]);
  const base = model.tree[1].children[0].children[0];
  assert.equal(base.kind, "gt");
  assert.equal(base.code, "02.01.01");
  assert.match(base.title, /^Aushub der Baugrube, Bodenklasse nach 3 bis 5/);
  assert.deepEqual(model.positions[2].path.map((n) => n.kind), ["lg", "ulg", "gt"]);
});

test("sums leave out optional, alternative and unoffered positions", () => {
  const huber = example("angebot_huber.onlv");
  const [general, earth, concrete] = huber.tree;
  assert.equal(general.total, 430000 + 98600);
  assert.equal(earth.total, 583800 + 315875 + 1440000);
  assert.equal(concrete.total, 4239268 + 973750);
  assert.equal(concrete.count, 3);
  assert.equal(huber.totals.computed, general.total + earth.total + concrete.total);
  assert.equal(huber.totals.net, huber.totals.computed);
  assert.equal(huber.totals.gross, huber.totals.net + Math.round(huber.totals.net * 0.2));
  assert.deepEqual(huber.warnings, []);
  const gruber = example("angebot_gruber.onlv");
  assert.equal(gruber.positions[7].notOffered, true);
  assert.equal(gruber.tree[2].total, 4279880);
});

test("arithmetic errors are reported, not silently corrected", () => {
  const gruber = example("angebot_gruber.onlv");
  assert.equal(gruber.warnings.length, 1);
  assert.match(gruber.warnings[0].text, /00\.11\.02: Positionspreis 927,50 statt 926,50/);
  assert.equal(gruber.positions[1].total, 92750);
  const wrongSum = load(offer.replace(/<lg-summe><summe><preisanteil1>[^<]*<\/preisanteil1><preisanteil2>[^<]*<\/preisanteil2><gesamt>[^<]*/,
    (all) => all.replace(/<gesamt>.*/, "<gesamt>1.00")));
  assert.match(wrongSum.warnings[0].text, /LG 00: Summe laut Datei 1,00, aus den Positionen 5\.286,00/);
  const wrongShares = load(offer.replace("<preisanteil1>2500.00</preisanteil1>", "<preisanteil1>2000.00</preisanteil1>"));
  assert.match(wrongShares.warnings[0].text, /Preisanteile/);
  const twice = load(offer.replace('<grundtextnr nr="02">', '<grundtextnr nr="01">'));
  assert.match(twice.warnings[0].text, /00\.11\.01 kommt mehrfach vor/);
});

test("rounding works on the decimal text, not on binary fractions", () => {
  assert.equal(LV.hundredths("1.005"), 101);
  assert.equal(LV.hundredths("-1.005"), -101);
  assert.equal(LV.hundredths("12"), 1200);
  assert.equal(LV.hundredths(".5"), 50);
  assert.equal(LV.hundredths("123456789012.34"), 12345678901234);
  assert.equal(LV.hundredths(""), null);
  assert.equal(LV.hundredths("1,5"), null);
  assert.equal(LV.lineTotal(101, 50), 51);
  assert.equal(LV.lineTotal(-101, 50), -51);
  assert.equal(LV.lineTotal(100000000000, 123456789), 123456789000000000);
  assert.equal(LV.money(123456789), "1.234.567,89");
});

test("main and upper groups, and a list without groups", () => {
  const body = /<lg-liste>[\s\S]*<\/lg-liste>/.exec(offer)[0];
  const around = (inner) => offer.replace(/<gliederung-lg>[\s\S]*<\/gliederung-lg>/, inner);
  const og = `<og-liste><og nr="01"><og-eigenschaften><ueberschrift>Rohbau</ueberschrift></og-eigenschaften>${body}</og></og-liste>`;
  const withOg = load(around(`<gliederung-og>${og}</gliederung-og>`));
  assert.equal(withOg.positions[2].code, "01.02.01.01A");
  assert.equal(withOg.tree[0].title, "Rohbau");
  const hg = `<hg-liste><hg nr="03"><hg-eigenschaften><ueberschrift>Haus 3</ueberschrift></hg-eigenschaften>${og}</hg></hg-liste>`;
  const withHg = load(around(`<gliederung-hg>${hg}</gliederung-hg>`));
  assert.equal(withHg.positions[2].code, "03.01.02.01.01A");
  assert.equal(withHg.tree[0].total, withOg.tree[0].total);
  const free = load(around('<gliederung-posfrei><positionen><position nr="1.10"><pos-eigenschaften>' +
    "<stichwort>Frei</stichwort><einheit>Stk</einheit><lvmenge>2.00</lvmenge></pos-eigenschaften></position></positionen></gliederung-posfrei>"));
  assert.deepEqual(codes(free), ["1.10"]);
  assert.equal(free.positions[0].total, null);
});

test("split keywords, several variants of one number and optional preambles", () => {
  const changed = offer
    .replace("<stichwort>Baustelle einrichten</stichwort>",
      "<stichwort-kurz>Baustelle</stichwort-kurz><stichwort-luecke>groß</stichwort-luecke>")
    .replace('<ungeteilteposition mfv="">', '<ungeteilteposition mfv="1">')
    .replace('<grundtextnr nr="02">', '<grundtextnr nr="00"><ungeteilteposition mfv=""><pos-eigenschaften>' +
      "<stichwort>Hinweis</stichwort></pos-eigenschaften></ungeteilteposition></grundtextnr><grundtextnr nr=\"02\">");
  const model = load(changed);
  assert.equal(model.positions[0].title, "Baustelle groß");
  assert.equal(model.positions[0].code, "00.11.01 1");
  assert.equal(model.positions[1].kind, "wvb");
  assert.equal(model.tree[0].count, 2);
});

test("an empty list of positions is said so", () => {
  const empty = load(offer.replace(/<lg-liste>[\s\S]*<\/lg-liste>/, "<lg-liste/>").replace(/<summenormalausfuehrung>[\s\S]*<\/summenormalausfuehrung>/, ""));
  assert.equal(empty.positions.length, 0);
  assert.equal(empty.totals.headline, null);
  assert.match(empty.warnings[0].text, /keine Positionen/);
});

// --------------------------------------------------------------------- page

const groupRows = ($) => $("tree").byClass("group");
const rowFor = ($, code) => $("tree").byClass("row").find((r) => r.byClass("code")[0].textContent === code);

test("the page starts empty and then shows head, sums and a closed tree", async () => {
  const { $, ui } = page();
  assert.equal($("view-loaded").hidden, true);
  assert.equal($("compare").hidden, true);
  await ui.take([file("angebot_huber.onlv", offer)], "view");
  assert.equal($("view-empty").hidden, true);
  assert.equal($("message").hidden, true);
  assert.equal($("lv-title").textContent, "Baumeisterarbeiten");
  assert.match($("lv-subtitle").textContent, /Angebots-LV.*Huber.*angebot_huber\.onlv/);
  assert.match($("stats").textContent, /80\.812,93/);
  assert.match($("stats").textContent, /96\.975,52/);
  assert.match($("meta").textContent, /Bieternummer.*1/);
  assert.equal($("warnings-card").hidden, true);
  assert.deepEqual(groupRows($).map((r) => r.byClass("code")[0].textContent), ["00", "02", "07"]);
  assert.doesNotMatch($("tree").visibleText, /Bauzaun/);
});

test("opening groups, choosing a position and reading its text", async () => {
  const { $, ui } = page();
  await ui.take([file("a.onlv", offer)], "view");
  const [, earth] = groupRows($);
  earth.click();
  assert.equal(earth.getAttribute("aria-expanded"), "true");
  assert.match($("detail").textContent, /02 {2}Erdarbeiten/);
  groupRows($).find((r) => r.byClass("code")[0].textContent === "02.01").click();
  groupRows($).find((r) => r.byClass("code")[0].textContent === "02.01.01").click();
  const row = rowFor($, "02.01.01B");
  assert.match(row.textContent, /180,50 m³/);
  row.click();
  assert.equal(row.getAttribute("aria-current"), "true");
  const detail = $("detail").textContent;
  for (const part of ["Tiefe über 2,0 bis 4,0 m", "Grundtext", "Bodenklasse nach 3 bis 5", "Lohn", "17,50"]) {
    assert.ok(detail.includes(part), part);
  }
  assert.equal($("detail").byClass("gap")[0].getAttribute("title"), "Ausschreiberlücke");
  earth.click();
  assert.equal(earth.getAttribute("aria-expanded"), "false");
  assert.doesNotMatch($("tree").visibleText, /180,50/);
});

test("expand all, collapse, lists, tables and bidder entries", async () => {
  const { $, ui } = page();
  await ui.take([file("a.onlv", offer)], "view");
  $("expand").click();
  assert.match($("tree").visibleText, /Zulage Fels.*Eventual/);
  rowFor($, "07.02.03").click();
  assert.equal($("detail").byTag("table")[0].byTag("td").length, 4);
  assert.match($("detail").textContent, /Bieterangaben.*Rahmenschalung Typ R/);
  assert.equal($("detail").byTag("details").length, 1);
  rowFor($, "00.11.02").click();
  assert.equal($("detail").byTag("li").length, 3);
  $("collapse").click();
  assert.doesNotMatch($("tree").visibleText, /Zulage Fels/);
});

test("warnings lead to the position, and markup in a file stays text", async () => {
  const { $, ui } = page();
  const hostile = exampleText("angebot_gruber.onlv").replace("Bauzaun aufstellen", "&lt;img src=x onerror=alert(1)&gt;");
  await ui.take([file("g.onlv", hostile)], "view");
  assert.equal($("warnings-card").hidden, false);
  $("warnings").byTag("button")[0].click();
  assert.match($("detail").textContent, /<img src=x onerror=alert\(1\)>/);
  assert.equal($("detail").byTag("img").length, 0);
});

test("a bad file shows a message and keeps what was open", async () => {
  const { $, ui } = page();
  await ui.take([file("a.onlv", offer)], "view");
  await ui.take([file("kaputt.onlv", offer.slice(0, 900))], "view");
  assert.equal($("message").hidden, false);
  assert.match($("message").textContent, /„kaputt\.onlv“ konnte nicht geöffnet werden.*beschädigt oder unvollständig/);
  assert.equal($("lv-title").textContent, "Baumeisterarbeiten");
  await ui.take([file("a.onlv", offer)], "view");
  assert.equal($("message").hidden, true);
  await ui.take([], "view");
  assert.equal($("lv-title").textContent, "Baumeisterarbeiten");
});

test("choosing and dropping files", async () => {
  const { document, $, ui } = page();
  let asked = 0;
  $("file-input").click = () => asked++;
  $("open-view").click();
  assert.equal(asked, 1);
  $("file-input").files = [file("a.onlv", offer)];
  $("file-input").dispatch("change");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(ui.state.view.fileName, "a.onlv");
  document.body.dispatch("dragover");
  assert.ok(document.body.classList.contains("dragging"));
  document.body.dispatch("drop", { dataTransfer: { files: [file("b.onlv", offer)] } });
  assert.ok(!document.body.classList.contains("dragging"));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(ui.state.view.fileName, "b.onlv");
});
