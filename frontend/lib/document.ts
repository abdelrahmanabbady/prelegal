import type { NdaForm } from "./form.ts";

/** A piece of text. `missing` marks a placeholder for a field not yet filled in. */
export type Run = { text: string; bold?: boolean; missing?: boolean };

export type SignatureRow = { label: string; values: [Run, Run] };

/** The NDA as data. The on-screen preview and the PDF both render these blocks. */
export type Block =
  | { kind: "title"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; runs: Run[] }
  | { kind: "checkbox"; checked: boolean; runs: Run[] }
  | { kind: "signatures"; rows: SignatureRow[] }
  | { kind: "pageBreak" };

const TERMS_URL = "https://commonpaper.com/standards/mutual-nda/1.1/";

/** Converts templates/Mutual-NDA.md into blocks. */
export function parseStandardTerms(markdown: string): Block[] {
  return markdown
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) =>
      line.startsWith("# ")
        ? { kind: "title", text: line.slice(2).trim() }
        : { kind: "paragraph", runs: parseInline(line) },
    );
}

function parseInline(line: string): Run[] {
  return line
    .replace(/<\/?span[^>]*>/g, "")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
    .split("**")
    .map((text, index) => (index % 2 ? { text, bold: true } : { text }))
    .filter((run) => run.text);
}

/** Builds the full agreement: completed cover page, then the standard terms. */
export function buildNda(form: NdaForm, standardTerms: Block[]): Block[] {
  const mndaByYears = form.mndaTerm === "years";
  const confidentialByYears = form.confidentialityTerm === "years";

  return [
    { kind: "title", text: "Mutual Non-Disclosure Agreement" },
    {
      kind: "paragraph",
      runs: [
        { text: "This Mutual Non-Disclosure Agreement (the “MNDA”) consists of: (1) this Cover Page (“" },
        { text: "Cover Page", bold: true },
        { text: "”) and (2) the Common Paper Mutual NDA Standard Terms Version 1.1 (“" },
        { text: "Standard Terms", bold: true },
        {
          text: `”) identical to those posted at ${TERMS_URL}. Any modifications of the Standard Terms should be made on the Cover Page, which will control over conflicts with the Standard Terms.`,
        },
      ],
    },
    { kind: "heading", text: "Purpose" },
    { kind: "paragraph", runs: [value(form.purpose, "Purpose")] },
    { kind: "heading", text: "Effective Date" },
    {
      kind: "paragraph",
      runs: [value(formatDate(form.effectiveDate), "Effective date")],
    },
    { kind: "heading", text: "MNDA Term" },
    {
      kind: "checkbox",
      checked: mndaByYears,
      runs: [
        { text: "Expires " },
        years(form.mndaTermYears, mndaByYears),
        { text: " from Effective Date." },
      ],
    },
    {
      kind: "checkbox",
      checked: !mndaByYears,
      runs: [
        { text: "Continues until terminated in accordance with the terms of the MNDA." },
      ],
    },
    { kind: "heading", text: "Term of Confidentiality" },
    {
      kind: "checkbox",
      checked: confidentialByYears,
      runs: [
        years(form.confidentialityYears, confidentialByYears),
        {
          text: " from Effective Date, but in the case of trade secrets until Confidential Information is no longer considered a trade secret under applicable laws.",
        },
      ],
    },
    {
      kind: "checkbox",
      checked: !confidentialByYears,
      runs: [{ text: "In perpetuity." }],
    },
    { kind: "heading", text: "Governing Law & Jurisdiction" },
    {
      kind: "paragraph",
      runs: [{ text: "Governing Law: " }, value(form.governingLaw, "State")],
    },
    {
      kind: "paragraph",
      runs: [
        { text: "Jurisdiction: " },
        value(form.jurisdiction, "City or county and state"),
      ],
    },
    { kind: "heading", text: "MNDA Modifications" },
    { kind: "paragraph", runs: [{ text: clean(form.modifications) || "None." }] },
    {
      kind: "paragraph",
      runs: [
        {
          text: "By signing this Cover Page, each party agrees to enter into this MNDA as of the Effective Date.",
        },
      ],
    },
    {
      kind: "signatures",
      rows: [
        row("Company", form.party1Company, form.party2Company),
        row("Signature"),
        row("Print Name", form.party1Name, form.party2Name),
        row("Title", form.party1Title, form.party2Title),
        row("Notice Address", form.party1Address, form.party2Address),
        row("Date"),
      ],
    },
    {
      kind: "paragraph",
      runs: [
        {
          text: "Common Paper Mutual Non-Disclosure Agreement (Version 1.1) free to use under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Cover Page adapted by Prelegal from Common Paper’s Version 1.0 cover page; Standard Terms unmodified.",
        },
      ],
    },
    { kind: "pageBreak" },
    ...standardTerms,
  ];
}

export function pdfFileName(form: NdaForm): string {
  const parties = [form.party1Company, form.party2Company]
    .map((name) =>
      name
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .replace(/[^A-Za-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40),
    )
    .filter(Boolean);
  return ["Mutual-NDA", ...parties].join("-") + ".pdf";
}

function clean(text: string): string {
  return text.normalize("NFC").replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").trim();
}

function value(text: string, placeholder: string): Run {
  return clean(text)
    ? { text: clean(text) }
    : { text: `[${placeholder}]`, missing: true };
}

function years(count: string, selected: boolean): Run {
  if (!selected) return { text: "____ year(s)" };
  if (!count) return { text: "[Number of years]", missing: true };
  return { text: `${count} ${count === "1" ? "year" : "years"}` };
}

/** A signature table row. Without values, the cells are left blank to sign by hand. */
function row(label: string, party1?: string, party2?: string): SignatureRow {
  const cell = (text?: string): Run =>
    text === undefined ? { text: "" } : value(text, label);
  return { label, values: [cell(party1), cell(party2)] };
}

function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return "";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(Date.UTC(year, month - 1, day));
}
