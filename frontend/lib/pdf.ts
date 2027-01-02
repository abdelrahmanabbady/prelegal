import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { PDFFont, PDFPage } from "pdf-lib";
import type { Block, Run, SignatureRow } from "./document.ts";

// US Letter, measured in points.
const PAGE = { width: 612, height: 792 };
const MARGIN = 72;
const BOTTOM = 54;
const TOP = PAGE.height - BOTTOM;
const CONTENT_WIDTH = PAGE.width - MARGIN * 2;
const BODY_SIZE = 10.5;
const LINE_HEIGHT = 14;
const BLACK = rgb(0, 0, 0);

type Word = { text: string; font: PDFFont; width: number };
type Line = Word[];

/** Lays the agreement out on US Letter pages and returns the PDF file's bytes. */
export async function renderPdf(blocks: Block[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle("Mutual Non-Disclosure Agreement");
  const regular = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);

  let page = pdf.addPage([PAGE.width, PAGE.height]);
  let y = TOP;

  const newPage = () => {
    page = pdf.addPage([PAGE.width, PAGE.height]);
    y = TOP;
  };
  const ensureSpace = (height: number) => {
    if (y - height < BOTTOM) newPage();
  };
  const drawText = (runs: Run[], indent = 0) => {
    for (const line of wrap(runs, CONTENT_WIDTH - indent, regular, bold)) {
      ensureSpace(LINE_HEIGHT);
      y -= LINE_HEIGHT;
      drawLine(page, line, MARGIN + indent, y);
    }
  };

  for (const block of blocks) {
    switch (block.kind) {
      case "title":
        ensureSpace(80);
        y -= 20;
        page.drawText(block.text, { x: MARGIN, y, size: 18, font: bold });
        y -= 10;
        break;
      case "heading":
        // Leave room for some content so a heading never ends a page.
        ensureSpace(70);
        y -= 20;
        page.drawText(block.text, { x: MARGIN, y, size: 12, font: bold });
        y -= 3;
        break;
      case "paragraph":
        drawText(block.runs);
        y -= 7;
        break;
      case "checkbox":
        ensureSpace(LINE_HEIGHT * 2);
        drawCheckbox(page, MARGIN, y - LINE_HEIGHT, block.checked);
        drawText(block.runs, 18);
        y -= 4;
        break;
      case "signatures": {
        const rows = layoutSignatures(block.rows, regular, bold);
        const height = rows.reduce((total, row) => total + row.height, 0);
        // Keep the table in one piece, unless it is taller than a page.
        ensureSpace(Math.min(height, TOP - BOTTOM));
        for (const row of rows) {
          ensureSpace(row.height);
          drawSignatureRow(page, row, y);
          y -= row.height;
        }
        y -= 8;
        break;
      }
      case "pageBreak":
        newPage();
        break;
    }
  }

  const pages = pdf.getPages();
  pages.forEach((target, index) => {
    const text = `Page ${index + 1} of ${pages.length}`;
    const x = (PAGE.width - regular.widthOfTextAtSize(text, 9)) / 2;
    target.drawText(text, { x, y: BOTTOM / 2, size: 9, font: regular });
  });

  return pdf.save();
}

/** Breaks runs into lines that fit, keeping the font of each run. */
function wrap(runs: Run[], maxWidth: number, regular: PDFFont, bold: PDFFont): Line[] {
  const lines: Line[] = [[]];
  let width = 0;
  const startLine = () => {
    lines.push([]);
    width = 0;
  };

  for (const unit of splitIntoUnits(runs, regular, bold)) {
    if (unit === "newline") {
      startLine();
      continue;
    }
    const unitWidth = unit.reduce((total, word) => total + word.width, 0);
    const isSpace = unit.every((word) => word.text === " ");
    if (width + unitWidth <= maxWidth) {
      if (isSpace && width === 0) continue;
      lines[lines.length - 1].push(...unit);
      width += unitWidth;
    } else if (isSpace) {
      startLine();
    } else if (unitWidth <= maxWidth) {
      startLine();
      lines[lines.length - 1].push(...unit);
      width = unitWidth;
    } else {
      // A single word wider than the line, such as a long URL.
      for (const word of unit) {
        for (const character of word.text) {
          const piece = measure(character, word.font);
          if (width + piece.width > maxWidth) startLine();
          lines[lines.length - 1].push(piece);
          width += piece.width;
        }
      }
    }
  }
  return lines;
}

/**
 * Splits runs into spaces, newlines and unbreakable units. A unit can span runs,
 * so punctuation stays attached to an adjacent bold word.
 */
function splitIntoUnits(runs: Run[], regular: PDFFont, bold: PDFFont): (Line | "newline")[] {
  const units: (Line | "newline")[] = [];
  let current: Line = [];
  const flush = () => {
    if (current.length) units.push(current);
    current = [];
  };

  for (const run of runs) {
    const font = run.bold ? bold : regular;
    for (const text of run.text.match(/\n| |[^\n ]+/g) ?? []) {
      if (text === "\n") {
        flush();
        units.push("newline");
      } else if (text === " ") {
        flush();
        units.push([measure(text, font)]);
      } else {
        current.push(measure(text, font));
      }
    }
  }
  flush();
  return units;
}

/**
 * Adds up character widths, because pdf-lib measures whole strings with kerning
 * but draws them without it, which would leave uneven gaps between words.
 */
export function measure(text: string, font: PDFFont): Word {
  let width = 0;
  for (const character of text) width += font.widthOfTextAtSize(character, BODY_SIZE);
  return { text, font, width };
}

function drawLine(page: PDFPage, line: Line, x: number, y: number) {
  // Draw each stretch of one font together, so text copied from the PDF keeps its spaces.
  for (let start = 0; start < line.length; ) {
    const { font } = line[start];
    let text = "";
    let width = 0;
    let end = start;
    for (; end < line.length && line[end].font === font; end++) {
      text += line[end].text;
      width += line[end].width;
    }
    page.drawText(text, { x, y, size: BODY_SIZE, font });
    x += width;
    start = end;
  }
}

function drawCheckbox(page: PDFPage, x: number, y: number, checked: boolean) {
  const size = 8;
  page.drawRectangle({ x, y, width: size, height: size, borderWidth: 0.8, borderColor: BLACK });
  if (checked) {
    page.drawLine({ start: { x: x + 1.5, y: y + 4 }, end: { x: x + 3.5, y: y + 1.5 }, thickness: 1.2 });
    page.drawLine({ start: { x: x + 3.5, y: y + 1.5 }, end: { x: x + 6.5, y: y + 6.5 }, thickness: 1.2 });
  }
}

const LABEL_WIDTH = 90;
const PARTY_WIDTH = (CONTENT_WIDTH - LABEL_WIDTH) / 2;
const COLUMN_WIDTHS = [LABEL_WIDTH, PARTY_WIDTH, PARTY_WIDTH];
const CELL_PADDING = 6;

type SignatureLayout = { cells: Line[][]; height: number };

function layoutSignatures(rows: SignatureRow[], regular: PDFFont, bold: PDFFont): SignatureLayout[] {
  const layoutRow = (cells: Run[], minHeight: number): SignatureLayout => {
    const lines = cells.map((cell, index) =>
      wrap([cell], COLUMN_WIDTHS[index] - CELL_PADDING * 2, regular, bold),
    );
    const textHeight = Math.max(...lines.map((cell) => cell.length)) * LINE_HEIGHT;
    return { cells: lines, height: Math.max(textHeight + 8, minHeight) };
  };

  return [
    layoutRow(
      [{ text: "" }, { text: "PARTY 1", bold: true }, { text: "PARTY 2", bold: true }],
      0,
    ),
    ...rows.map((row) =>
      layoutRow([{ text: row.label, bold: true }, ...row.values], row.label === "Signature" ? 34 : 0),
    ),
  ];
}

function drawSignatureRow(page: PDFPage, row: SignatureLayout, top: number) {
  let x = MARGIN;
  row.cells.forEach((lines, index) => {
    page.drawRectangle({
      x,
      y: top - row.height,
      width: COLUMN_WIDTHS[index],
      height: row.height,
      borderWidth: 0.6,
      borderColor: BLACK,
    });
    lines.forEach((line, lineIndex) => {
      drawLine(page, line, x + CELL_PADDING, top - LINE_HEIGHT * (lineIndex + 1));
    });
    x += COLUMN_WIDTHS[index];
  });
}
