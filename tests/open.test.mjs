// SPDX-License-Identifier: MIT
// Opening files and the messages for files that cannot be opened.
import assert from "node:assert/strict";
import { test } from "node:test";
import { LV, bytes, example, exampleText, load } from "./load.mjs";
import { olderEdition } from "./testdata.mjs";

const offer = exampleText("angebot_huber.onlv");

// Every refusal has to say what is wrong and what to do.
function refuses(input, message, hint = /./) {
  const data = typeof input === "string" ? bytes(input) : input;
  assert.throws(() => LV.loadLv(data, "x.onlv"), (error) => {
    assert.equal(error.name, "LvError", error.stack);
    assert.match(error.message, message);
    assert.match(error.hint, hint);
    return true;
  });
}

test("the examples open with their head data", () => {
  const tender = example("ausschreibung.onlv");
  assert.equal(tender.typeName, "Ausschreibungs-LV");
  assert.equal(tender.version, "2021-03-01");
  assert.equal(tender.head.project, "Wohnhaus Musterweg 7 (erfundenes Beispiel)");
  assert.equal(tender.head.name, "Baumeisterarbeiten");
  assert.equal(tender.head.client, "Musterbau Wohnen GmbH");
  assert.equal(tender.head.deadline, "27.02.2026, 12:00 Uhr");
  assert.equal(tender.head.edited, "30.01.2026");
  assert.equal(tender.head.bidder, "");
  const huber = example("angebot_huber.onlv");
  assert.equal(huber.head.bidder, "Baumeister Huber GmbH");
  assert.equal(huber.head.bidderNumber, "1");
  assert.equal(huber.head.currency, "EUR");
  assert.equal(huber.head.part1, "Lohn");
});

test("a tender has no prices and marks nothing as not offered", () => {
  const tender = example("ausschreibung.onlv");
  assert.equal(tender.totals.headline, null);
  assert.ok(tender.positions.every((p) => p.price === null && !p.notOffered && !p.counted));
  assert.deepEqual(tender.warnings, []);
});

test("older editions, a namespace prefix and unknown editions", () => {
  const current = load(offer);
  for (const version of ["2015-07-15", "2009-06-01"]) {
    const model = load(olderEdition(offer, version));
    assert.equal(model.version, version);
    assert.deepEqual(model.positions.map((p) => [p.code, p.total, p.gaps.map((g) => g.text)]),
      current.positions.map((p) => [p.code, p.total, p.gaps.map((g) => g.text)]));
    assert.deepEqual(model.warnings, []);
    assert.deepEqual(LV.compare(model, current).rows.flatMap((r) => r.flags), []);
  }
  const prefixed = offer.replace(/<(\/?)([a-z])/g, "<$1on:$2").replace('xmlns="', 'xmlns:on="');
  assert.equal(load(prefixed).totals.headline, load(offer).totals.headline);
  const future = load(offer.replace("2021-03-01", "2031-01-01"));
  assert.match(future.warnings[0].text, /Unbekannte Ausgabe.*2031-01-01/);
});

test("other encodings", () => {
  const expected = load(offer).positions[0].text;
  assert.equal(load("﻿" + offer).positions[0].text, expected);
  const utf16 = new Uint8Array(2 + offer.length * 2);
  utf16.set([0xff, 0xfe]);
  for (let i = 0; i < offer.length; i++) {
    utf16[2 + i * 2] = offer.charCodeAt(i) & 0xff;
    utf16[3 + i * 2] = offer.charCodeAt(i) >> 8;
  }
  assert.equal(LV.loadLv(utf16, "x").positions[0].text, expected);
  const latin = offer.replace('encoding="UTF-8"', 'encoding="ISO-8859-1"').replace(/[^\x00-\xff]/g, "?");
  const model = LV.loadLv(Uint8Array.from(latin, (c) => c.charCodeAt(0)), "x");
  assert.equal(model.positions[0].text, expected);
});

test("comments, CDATA, entities and processing instructions", () => {
  const changed = offer
    .replace("<kenndaten>", "<!-- Kommentar --><?programm x?><kenndaten>")
    .replace("<stichwort>Baustelle einrichten</stichwort>",
      "<stichwort><![CDATA[A & B <1>]]> &#228;&#x2013;&quot;&apos;</stichwort>");
  assert.equal(load(changed).positions[0].title, "A & B <1> ä–\"'");
});

test("files that are not ONLV", () => {
  refuses("", /leer/, /exportieren/);
  refuses(new Uint8Array([0x50, 0x4b, 3, 4, 0]), /gepackte Datei/, /entpacken/);
  refuses("%PDF-1.7\n", /PDF/, /onlv/);
  refuses("00B2063 alter Datenträger\n", /keine XML-Datei/, /B 2063/);
  refuses('<?xml version="1.0"?><html><body/></html>', /<html>, kein Leistungsverzeichnis/);
  refuses('<onlb xmlns="x"></onlb>', /Leistungsbuch \(ONLB\)/);
  refuses('<onre xmlns="x"></onre>', /Abrechnung \(ONRE\)/);
  refuses("<onlv><metadaten/></onlv>", /kein Leistungsverzeichnis/);
  refuses("<onlv><angebots-lv><kenndaten/></angebots-lv></onlv>", /keine Gliederung/);
  refuses("<onlv><angebots-lv><gliederung-neu/></angebots-lv></onlv>", /Unbekannte Gliederung/);
});

test("damaged files name the place", () => {
  refuses(offer.slice(0, offer.length / 2), /beschädigt oder unvollständig \(Zeile \d+, Spalte \d+\)/, /exportieren/);
  refuses("<onlv>\n  <a></b>\n</onlv>", /Zeile 2, Spalte 6.*<\/b> passt nicht zu <a>/);
  refuses("<onlv>", /Ende der Datei fehlt/);
  refuses("<onlv><a x=1></a></onlv>", /unvollständig/);
  refuses("<onlv><!-- </onlv>", /Kommentar ist nicht geschlossen/);
  refuses("<onlv>&nbsp;</onlv>", /Ungültiges Zeichen/);
  refuses("<onlv>A & B</onlv>", /Ungültiges Zeichen/);
  refuses("<onlv/><onlv/>", /Mehr als ein Wurzelelement/);
  refuses("<onlv/>Rest", /außerhalb/);
  refuses("<a>".repeat(500) + "</a>".repeat(500), /zu tief/);
  refuses(new Uint8Array([60, 97, 62, 0xc3, 0x28, 60, 47, 97, 62]), /UTF-8/);
});

test("no document type, so no entity tricks", () => {
  refuses('<!DOCTYPE x [<!ENTITY a "aaaa">]><onlv>&a;</onlv>', /DOCTYPE/);
});

test("markup inside texts stays text", () => {
  const hostile = offer.replace("Baustelle einrichten", "&lt;img src=x onerror=alert(1)&gt;");
  assert.equal(load(hostile).positions[0].title, "<img src=x onerror=alert(1)>");
});

test("an element called like an object property does no harm", () => {
  refuses("<onlv><constructor/></onlv>", /kein Leistungsverzeichnis/);
  refuses("<toString/>", /<toString>, kein/);
  const odd = offer.replace("<normalposition/>", "<constructor/>");
  assert.equal(load(odd).positions[0].type, "normal");
});
