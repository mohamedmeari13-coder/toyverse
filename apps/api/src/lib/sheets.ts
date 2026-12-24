import ExcelJS from "exceljs";
import { badRequest } from "./errors";

/**
 * Spreadsheets in and out: CSV (UTF-8 with a byte-order mark, so Excel shows Arabic and Hebrew
 * correctly) and XLSX. Rows are plain objects keyed by the header row, lower-cased and trimmed.
 */
export type SheetRow = Record<string, string>;
export const MAX_ROWS = 5000;

/** RFC 4180 CSV: quoted fields, doubled quotes, line breaks inside quotes; comma or semicolon. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.slice(0, src.indexOf("\n") >>> 0);
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === sep) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

/** A spreadsheet cell can start a formula in Excel; such values are prefixed so they stay text. */
const safeCell = (v: string) => (/^[=+\-@\t\r]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v) ? `'${v}` : v);

export function toCsv(header: string[], rows: (string | number | null | undefined)[][]): Buffer {
  const cell = (v: string | number | null | undefined) => {
    const s = safeCell(v == null ? "" : String(v));
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  return Buffer.concat([Buffer.from("﻿"), Buffer.from(text, "utf8")]);
}

export async function toXlsx(sheetName: string, header: string[], rows: (string | number | null | undefined)[][], rtl = false): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "TOYVERSE";
  const ws = wb.addWorksheet(sheetName.slice(0, 31), { views: [{ rightToLeft: rtl, state: "frozen", ySplit: 1 }] });
  ws.addRow(header).font = { bold: true };
  for (const r of rows) ws.addRow(r.map((v) => (typeof v === "string" ? safeCell(v) : (v ?? ""))));
  ws.columns.forEach((c, i) => (c.width = Math.min(48, Math.max(10, header[i]!.length + 2))));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Reads an uploaded CSV or XLSX into rows keyed by the (lower-cased) header. */
export async function readSheet(data: Buffer, fileName: string): Promise<SheetRow[]> {
  let grid: string[][];
  if (/\.xlsx$/i.test(fileName) || data.subarray(0, 2).toString("latin1") === "PK") {
    const wb = new ExcelJS.Workbook();
    try {
      await wb.xlsx.load(data as unknown as ArrayBuffer);
    } catch {
      throw badRequest("bad_file", "The spreadsheet cannot be read. Save it as .xlsx or .csv and try again.");
    }
    const ws = wb.worksheets[0];
    if (!ws) throw badRequest("bad_file", "The spreadsheet is empty");
    grid = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const values = (row.values as unknown[]).slice(1);
      grid.push(
        values.map((v) => {
          if (v == null) return "";
          if (typeof v === "object") {
            const o = v as { text?: string; result?: unknown; richText?: { text: string }[] };
            if (o.richText) return o.richText.map((t) => t.text).join("");
            if (o.text !== undefined) return String(o.text);
            if (o.result !== undefined) return String(o.result);
            if (v instanceof Date) return v.toISOString().slice(0, 10);
          }
          return String(v);
        }),
      );
    });
  } else {
    grid = parseCsv(data.toString("utf8"));
  }
  if (grid.length < 2) throw badRequest("empty_sheet", "The file needs a header row and at least one row");
  if (grid.length - 1 > MAX_ROWS) throw badRequest("too_many_rows", `Up to ${MAX_ROWS} rows at a time`);
  const header = grid[0]!.map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  return grid.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? "").trim().replace(/^'(?=[=+\-@])/, "")])));
}

/** "129.90", "129,90", "₪129.9" → 12990 agorot. */
export function parseMoney(v: string): number | null {
  const s = v.replace(/[₪\s]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

export const money = (minor: number | null | undefined) => (minor == null ? "" : (minor / 100).toFixed(2));
export const list = (v: string) => v.split(/[|;,]/).map((x) => x.trim()).filter(Boolean);
