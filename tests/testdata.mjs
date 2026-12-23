// SPDX-License-Identifier: MIT
// Writes the example files. Everything here is invented: firms, project and prices.
//   node tests/testdata.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const NS = "http://www.oenorm.at/schema/A2063/2021-03-01";

const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const tag = (name, ...content) => `<${name}>${content.join("")}</${name}>`;
const text = (name, value) => tag(name, esc(value));
const cents = (value) => (value / 100).toFixed(2);
const firm = (element, name) => tag(element, tag("firma", text("name", name)));

// Quantities and prices are integers in hundredths, like in the viewer.
const total = (quantity, price) => Math.floor((quantity * price + 50) / 100);

const COMMON = [
  {
    nr: "00", title: "Allgemeine Bestimmungen", memo: "<p>Alle Preise verstehen sich für die fertige Leistung.</p>",
    groups: [{
      nr: "11", title: "Baustelleneinrichtung",
      numbers: [
        { nr: "01", single: { key: "baustelle", title: "Baustelle einrichten", unit: "PA", quantity: 100,
          memo: "<p>Einrichten der Baustelle samt <b>Zufahrt</b>, Lagerflächen &amp; Anschlüssen.</p>" } },
        { nr: "02", single: { key: "zaun", title: "Bauzaun aufstellen", unit: "m", quantity: 8500,
          memo: "<p>Höhe mindestens 2,00 m.</p><ul><li>Aufstellen</li><li>Vorhalten</li><li>Abbauen</li></ul>" } },
      ],
    }],
  },
  {
    nr: "02", title: "Erdarbeiten", memo: "",
    groups: [{
      nr: "01", title: "Aushub",
      numbers: [
        { nr: "01", base: "<p>Aushub der Baugrube, Bodenklasse nach <al kennung=\"KLASSE\">3 bis 5</al>, samt Laden auf LKW.</p>",
          follow: [
            { ft: "A", key: "aushub2", title: "Tiefe bis 2,0 m", unit: "m³", quantity: 42000, memo: "<p>Aushubtiefe bis 2,0 m.</p>" },
            { ft: "B", key: "aushub4", title: "Tiefe über 2,0 bis 4,0 m", unit: "m³", quantity: 18050, memo: "<p>Aushubtiefe über 2,0 bis 4,0 m.</p>" },
          ] },
        { nr: "05", single: { key: "abfuhr", title: "Material abführen", unit: "t", quantity: 96000,
          memo: "<p>Abfuhr zur Deponie nach Wahl des Auftragnehmers.</p><p>Deponie: <bl kennung=\"DEPONIE\"></bl></p>" } },
        { nr: "09", single: { key: "fels", title: "Zulage Fels", unit: "m³", quantity: 4000, type: "eventual",
          memo: "<p>Nur auf Anordnung.</p>" } },
      ],
    }],
  },
  {
    nr: "07", title: "Beton- und Stahlbetonarbeiten", memo: "<p>Betongüten nach Statik.</p>",
    groups: [{
      nr: "02", title: "Wände",
      numbers: [
        { nr: "03", single: { key: "wand", title: "Ortbetonwand 25 cm", unit: "m²", quantity: 31240,
          memo: "<p>Stahlbetonwand C25/30, Dicke 25 cm.</p><table><tr><td>Schalung</td><td>beidseitig</td></tr><tr><td>Oberfläche</td><td>glatt</td></tr></table><p>Fabrikat der Schalung: <bl kennung=\"SCHALUNG\"></bl></p>" } },
        { nr: "04", single: { key: "daemmung", title: "Perimeterdämmung 16 cm", unit: "m²", quantity: 20500,
          memo: "<p>XPS-Dämmung, &lt; 0,035 W/mK, vollflächig verklebt.</p><p>Angebotenes Erzeugnis: <bl kennung=\"XPS\"></bl></p>" } },
        { nr: "06", single: { key: "sicht", title: "Aufzahlung Sichtbeton", unit: "m²", quantity: 4200, type: "wahl",
          memo: "<p>Sichtbetonklasse SB2 anstelle glatter Oberfläche.</p>" } },
      ],
    }],
  },
];

// Unit price (wage, other) and bidder entries of the two invented offers.
const OFFERS = {
  a: {
    bidder: "Baumeister Huber GmbH", number: 1, date: "2026-02-20",
    prices: {
      baustelle: [250000, 180000], zaun: [620, 540], aushub2: [480, 910], aushub4: [610, 1140],
      abfuhr: [210, 1290], fels: [1800, 3900], wand: [6150, 7420], daemmung: [1490, 3260], sicht: [2400, 650],
    },
    entries: { DEPONIE: "Schottergrube Nord", SCHALUNG: "Rahmenschalung Typ R", XPS: "XPS 035, Muster A" },
  },
  b: {
    bidder: "Gruber Bau KG", number: 2, date: "2026-02-19",
    prices: {
      baustelle: [310000, 140000], zaun: [590, 500], aushub2: [450, 870], aushub4: [640, 1210],
      abfuhr: [230, 1410], fels: [1500, 4100], wand: [5890, 7810], daemmung: null, sicht: [2250, 720],
    },
    entries: { DEPONIE: "Deponie Süd", SCHALUNG: "Rahmenschalung Typ R", XPS: "" },
    // This offer changed a quantity and contains an arithmetic error.
    quantities: { aushub2: 40000 },
    wrongTotals: { zaun: 100 },
  },
};

function memoWithEntries(memo, offer) {
  if (!offer) return memo;
  return memo.replace(/<bl kennung="(\w+)"><\/bl>/g, (_, id) => `<bl kennung="${id}">${esc(offer.entries[id] || "")}</bl>`);
}

function position(item, offer) {
  const quantity = offer?.quantities?.[item.key] ?? item.quantity;
  const parts = offer ? offer.prices[item.key] : null;
  const type = item.type || "normal";
  const kind = type === "eventual" ? "<eventualposition/>" :
    type === "wahl" ? tag("wahlposition", text("zz", "01"), text("variantennummer", "1")) : "<normalposition/>";
  const out = [text("stichwort", item.title), tag("langtext", memoWithEntries(item.memo, offer)),
    text("einheit", item.unit), tag("pzzv", kind), text("leistungsteil", "1"), text("lvmenge", cents(quantity))];
  let line = null;
  if (parts) {
    const price = parts[0] + parts[1];
    line = total(quantity, price) + (offer.wrongTotals?.[item.key] || 0);
    out.push(tag("preis", text("preisanteil1", cents(parts[0])), text("preisanteil2", cents(parts[1])), text("gesamt", cents(price))),
      text("pospreis", cents(line)));
  } else out.push("<nichtangeboten/>");
  const counted = parts && (type === "normal");
  const share = counted ? total(quantity, parts[0]) : 0;
  return { xml: tag("pos-eigenschaften", ...out), total: counted ? line : 0, share };
}

const add = (sums, part) => { sums.total += part.total; sums.share += part.share; };

function sumElement(name, sums) {
  const amounts = [text("preisanteil1", cents(sums.share)), text("preisanteil2", cents(sums.total - sums.share)),
    text("gesamt", cents(sums.total))];
  return tag(name, tag("summe", ...amounts), tag("summe-inkl-na", ...amounts));
}

export function lvFile(kind, offer = null, fileName = `${kind}.onlv`) {
  const all = { total: 0, share: 0 };
  const sections = COMMON.map((section) => {
    const sectionSums = { total: 0, share: 0 };
    const groups = section.groups.map((group) => {
      const groupSums = { total: 0, share: 0 };
      const numbers = group.numbers.map((number) => {
        if (number.single) {
          const made = position(number.single, offer);
          add(groupSums, made);
          return `<grundtextnr nr="${number.nr}"><ungeteilteposition mfv="">${made.xml}</ungeteilteposition></grundtextnr>`;
        }
        const followers = number.follow.map((item) => {
          const made = position(item, offer);
          add(groupSums, made);
          return `<folgeposition ftnr="${item.ft}" mfv="">${made.xml}</folgeposition>`;
        });
        return `<grundtextnr nr="${number.nr}">${tag("grundtext", tag("langtext", number.base))}${followers.join("")}</grundtextnr>`;
      });
      add(sectionSums, groupSums);
      return `<ulg nr="${group.nr}">${tag("ulg-eigenschaften", text("ueberschrift", group.title))}${tag("positionen", ...numbers)}${offer ? sumElement("ulg-summe", groupSums) : ""}</ulg>`;
    });
    add(all, sectionSums);
    const memo = section.memo ? tag("vorbemerkung", section.memo) : "";
    return `<lg nr="${section.nr}">${tag("lg-eigenschaften", text("ueberschrift", section.title), memo)}${tag("ulg-liste", ...groups)}${offer ? sumElement("lg-summe", sectionSums) : ""}</lg>`;
  });

  const vat = Math.floor((all.total * 20 + 50) / 100);
  const overall = offer ? sumElement("lv-summe", all) + tag("summenormalausfuehrung",
    text("summe-des-lv", cents(all.total)), text("summe-nachlaesse", "0.00"), text("gesamtpreis", cents(all.total)),
    tag("ust", text("ustsatz", "20.00"), text("ustbetrag", cents(vat))), text("angebotspreis", cents(all.total + vat))) : "";

  const head = [text("lvcode", "BM-2026-07"), text("vorhaben", "Wohnhaus Musterweg 7 (erfundenes Beispiel)"),
    text("lvbezeichnung", "Baumeisterarbeiten"), firm("auftraggeber", "Musterbau Wohnen GmbH"),
    text("bearbeitungsstand", "2026-01-30"),
    tag("preisanteilmodell", "<preisanteile/>"), text("wkz", "EUR"), text("angebotsfrist", "2026-02-27T12:00:00")];
  if (offer) head.push(firm("bieter_auftragnehmer", offer.bidder), text("bieternummer", offer.number));

  const lv = tag(kind, tag("kenndaten", ...head), tag("gliederung-lg",
    text("preiserstellungsverfahren", "Preisangebotsverfahren"),
    tag("lb", text("bezeichnung", "Frei formuliert (Beispiel)"), firm("herausgeber", "Musterbau Wohnen GmbH"),
      text("lbkennung", "BSP"), text("versionsnummer", "1"), text("versionsdatum", "2026-01-01"), text("status", "freigegeben")),
    "<svb/>",
    tag("lg-liste", ...sections)), overall);

  return `<?xml version="1.0" encoding="UTF-8"?>\n<onlv xmlns="${NS}">` +
    tag("metadaten", text("erstelltam", `${offer ? offer.date : "2026-01-30"}T09:00:00`), text("dateiname", fileName),
      text("programmsystem", "LV-Viewer Beispielgenerator"), text("programmversion", "1.0")) +
    tag("leistungsteiltabelle", `<leistungsteil nr="1">${text("bezeichnung", "Leistung")}${tag("definition", "<festpreise/>")}</leistungsteil>`) +
    (kind ? `<zztabelle><zzgruppe nr="01"><bezeichnung>Wandoberfläche</bezeichnung><varianten><variante nr="1"><bezeichnung>Sichtbeton</bezeichnung></variante></varianten></zzgruppe></zztabelle>` : "") +
    tag("zugelassenenachlaesse", "<aufsummen/>", tag("hierarchiestufen", "<auflvsumme/>")) +
    lv + "</onlv>\n";
}

// The same offer in the other outline forms the schema knows:
// upper groups ("og"), main groups ("hg") and a list without groups ("posfrei").
export function restructure(xml, form) {
  const outline = /<gliederung-lg>([\s\S]*)<\/gliederung-lg>/.exec(xml)[1];
  const title = (kind, value) => tag(`${kind}-eigenschaften`, text("ueberschrift", value));
  let body;
  if (form === "posfrei") {
    const positions = [...outline.matchAll(/<pos-eigenschaften>[\s\S]*?<\/pos-eigenschaften>/g)]
      .map((found, i) => `<position nr="${i + 1}">${found[0].replace(/<pzzv>[\s\S]*?<\/pzzv>/, "<pzzv><normalposition/></pzzv>")}</position>`);
    body = tag("gliederung-posfrei", text("preiserstellungsverfahren", "Preisangebotsverfahren"), tag("positionen", ...positions));
  } else {
    const upper = `<og-liste><og nr="01">${title("og", "Rohbau")}${outline}</og></og-liste>`;
    body = form === "og" ? tag("gliederung-og", upper) :
      tag("gliederung-hg", `<hg-liste><hg nr="03">${title("hg", "Haus 3")}${upper}</hg></hg-liste>`);
  }
  return xml.replace(/<gliederung-lg>[\s\S]*<\/gliederung-lg>/, body);
}

// The same file as the older editions of the schema want it: 2015 ("2015-07-15")
// and 2009/2011 ("2009-06-01"). Only head data differs from the 2021 form.
export function olderEdition(xml, version) {
  let out = xml.replace("A2063/2021-03-01", `A2063/${version}`)
    .replace("<leistungsteiltabelle>", "<grafiktabelle/><leistungsteiltabelle>");
  if (version === "2009-06-01") {
    out = out.replace("<bezeichnung>Leistung</bezeichnung>", "").replace(/<zztabelle>.*?<\/zztabelle>/, "")
      .replace(/ kennung="\w+"/g, "").replace(/<bieternummer>\d+<\/bieternummer>/, "");
  }
  return out;
}

export const EXAMPLES = {
  "ausschreibung.onlv": () => lvFile("ausschreibungs-lv", null, "ausschreibung.onlv"),
  "angebot_huber.onlv": () => lvFile("angebots-lv", OFFERS.a, "angebot_huber.onlv"),
  "angebot_gruber.onlv": () => lvFile("angebots-lv", OFFERS.b, "angebot_gruber.onlv"),
};

// A large file for speed checks: many groups with many positions.
export function largeLv(groups = 40, perGroup = 99) {
  const sections = [];
  for (let g = 1; g <= groups; g++) {
    const numbers = [];
    for (let i = 1; i <= perGroup; i++) {
      const made = position({ key: "x", title: `Position ${g}-${i} Mauerwerk`, unit: "m²", quantity: 100 * i,
        memo: `<p>Langtext der Position ${g}-${i} mit etwas mehr Text, damit die Datei realistisch groß wird.</p>`.repeat(4) },
      { prices: { x: [1000, 500] }, entries: {} });
      numbers.push(`<grundtextnr nr="${String(i).padStart(2, "0")}"><ungeteilteposition mfv="">${made.xml}</ungeteilteposition></grundtextnr>`);
    }
    const nr = String(g).padStart(2, "0");
    sections.push(`<lg nr="${nr}">${tag("lg-eigenschaften", text("ueberschrift", `Gruppe ${g}`))}<ulg-liste><ulg nr="01">${tag("ulg-eigenschaften", text("ueberschrift", "Unterguppe"))}${tag("positionen", ...numbers)}</ulg></ulg-liste></lg>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?><onlv xmlns="${NS}"><angebots-lv><kenndaten><vorhaben>Groß</vorhaben></kenndaten>` +
    tag("gliederung-lg", tag("lg-liste", ...sections)) + "</angebots-lv></onlv>";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const folder = join(dirname(fileURLToPath(import.meta.url)), "..", "beispiele");
  mkdirSync(folder, { recursive: true });
  for (const [name, make] of Object.entries(EXAMPLES)) {
    writeFileSync(join(folder, name), make(), "utf8");
    console.log(`beispiele/${name}`);
  }
}
