import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { buildNda, parseStandardTerms, pdfFileName } from "./document.ts";
import type { Block } from "./document.ts";
import { emptyForm, todayIso, validate } from "./form.ts";
import type { NdaForm } from "./form.ts";
import { measure, renderPdf } from "./pdf.ts";

const template = readFileSync(
  new URL("../../templates/Mutual-NDA.md", import.meta.url),
  "utf8",
);
const terms = parseStandardTerms(template);

const completeForm: NdaForm = {
  ...emptyForm,
  effectiveDate: "2027-01-01",
  governingLaw: "Delaware",
  jurisdiction: "New Castle, DE",
  party1Company: "Acme, Inc.",
  party1Name: "Zoë Müller",
  party1Title: "CEO",
  party1Address: "legal@acme.example",
  party2Company: "Globex LLC",
  party2Name: "Sam O’Neil",
  party2Title: "General Counsel",
  party2Address: "1 Main Street\nSpringfield, IL",
};

function textOf(blocks: Block[]): string {
  return blocks
    .map((block) => {
      if ("runs" in block) return block.runs.map((run) => run.text).join("");
      if ("text" in block) return block.text;
      if (block.kind === "signatures") {
        return block.rows
          .map((row) => [row.label, ...row.values.map((value) => value.text)].join(" | "))
          .join("\n");
      }
      return "";
    })
    .join("\n");
}

test("standard terms keep all 11 sections and no markup", () => {
  const text = textOf(terms);
  for (let section = 1; section <= 11; section++) {
    assert.match(text, new RegExp(`^${section}\\. `, "m"));
  }
  assert.doesNotMatch(text, /<|>|\*\*|\]\(/);
});

test("standard terms keep the template's exact wording", () => {
  const plain = template
    .replace(/^# /m, "")
    .replace(/<[^>]+>|\*\*/g, "")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
    .split(/\r?\n/)
    .filter(Boolean)
    .join("\n");
  assert.equal(textOf(terms), plain);
});

test("a completed form fills in the cover page", () => {
  const text = textOf(buildNda(completeForm, terms));
  for (const expected of [
    "January 1, 2027",
    "Expires 1 year from Effective Date.",
    "Governing Law: Delaware",
    "Jurisdiction: New Castle, DE",
    "Company | Acme, Inc. | Globex LLC",
    "Standard Terms Version 1.1",
  ]) {
    assert.ok(text.includes(expected), `missing: ${expected}`);
  }
  assert.doesNotMatch(text, /Standard Terms Version 1\.0|\[/);
});

test("term options tick the matching checkbox", () => {
  const blocks = buildNda(
    { ...completeForm, mndaTerm: "untilTerminated", confidentialityTerm: "perpetuity" },
    terms,
  );
  const checked = blocks.filter((block) => block.kind === "checkbox" && block.checked);
  assert.equal(
    textOf(checked),
    "Continues until terminated in accordance with the terms of the MNDA.\nIn perpetuity.",
  );
});

test("validation", () => {
  assert.deepEqual(validate(completeForm), {});
  assert.equal(Object.keys(validate(emptyForm)).length, 11);
  assert.ok(validate({ ...completeForm, party1Name: "   " }).party1Name);
  for (const years of ["", "0", "1.5", "-1", "100"]) {
    assert.ok(validate({ ...completeForm, mndaTermYears: years }).mndaTermYears, years);
  }
  // Years are ignored when a different option is selected.
  assert.deepEqual(
    validate({ ...completeForm, mndaTerm: "untilTerminated", mndaTermYears: "" }),
    {},
  );
  assert.ok(validate({ ...completeForm, party1Company: "شركة" }).party1Company);
  for (const date of ["0027-01-01", "0202-01-01", "20270-01-01"]) {
    assert.ok(validate({ ...completeForm, effectiveDate: date }).effectiveDate, date);
  }
  assert.ok(validate({ ...completeForm, party1Address: "x".repeat(301) }).party1Address);
  assert.ok(validate({ ...completeForm, party1Address: "a\n".repeat(8) + "a" }).party1Address);
});

test("every character that passes validation can be drawn in the PDF", async () => {
  let accepted = "";
  for (let code = 1; code <= 0xffff; code++) {
    if (code >= 0xd800 && code <= 0xdfff) continue;
    const character = String.fromCharCode(code);
    if (!validate({ ...completeForm, purpose: `x${character}x` }).purpose) {
      accepted += `x${character}x `;
    }
  }
  await renderPdf(buildNda({ ...completeForm, purpose: accepted }, terms));
});

test("the PDF is valid, and long input flows onto more pages", async () => {
  const pageCount = async (form: NdaForm) =>
    (await PDFDocument.load(await renderPdf(buildNda(form, terms)))).getPageCount();
  const normal = await pageCount(completeForm);
  const long = await pageCount({
    ...completeForm,
    modifications: "A long change to the terms. ".repeat(400),
    party1Address: "W".repeat(300),
  });
  // One page for the cover page and two for the standard terms.
  assert.equal(normal, 3);
  assert.ok(long > normal, `${long} pages`);
});

test("text is measured the way it is drawn, without kerning", async () => {
  const font = await (await PDFDocument.create()).embedFont(StandardFonts.TimesRoman);
  const sum = measure("T", font).width + measure("o", font).width;
  assert.equal(measure("To", font).width, sum);
  assert.ok(font.widthOfTextAtSize("To", 10.5) < sum);
});

test("file names are safe", () => {
  assert.equal(pdfFileName(completeForm), "Mutual-NDA-Acme-Inc-Globex-LLC.pdf");
  assert.equal(
    pdfFileName({ ...completeForm, party1Company: "../..", party2Company: "A/B" }),
    "Mutual-NDA-A-B.pdf",
  );
  assert.equal(
    pdfFileName({ ...completeForm, party1Company: "Müller GmbH", party2Company: "" }),
    "Mutual-NDA-Muller-GmbH.pdf",
  );
});

test("todayIso uses the local date", () => {
  assert.equal(todayIso(new Date(2027, 0, 5, 23, 59)), "2027-01-05");
});
