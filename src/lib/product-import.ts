/** Bulk Inventory import: parses a CSV/Excel/PDF file into editable product
 *  rows for the preview table in ImportProductsDialog. Every parsing step is
 *  best-effort and never throws past extractRowsFromFile — a file that can't
 *  be understood just produces zero rows, leaving manual entry as the
 *  fallback, the same philosophy as bill-ocr.ts. */

export interface ImportRow {
  id: string;
  name: string;
  sku: string;
  category: string;
  brand: string;
  salePrice: string;
  costPrice: string;
  stockLevel: string;
  maxStock: string;
  priceCode: string;
  barcode: string;
  include: boolean;
  issues: string[];
  isDuplicate: boolean;
}

type ImportField =
  | "name"
  | "sku"
  | "category"
  | "brand"
  | "salePrice"
  | "costPrice"
  | "stockLevel"
  | "maxStock"
  | "priceCode"
  | "barcode";

const HEADER_ALIASES: Record<ImportField, string[]> = {
  name: ["name", "product", "product name", "item", "item name", "title", "description"],
  sku: ["sku", "code", "item code", "product code", "part number", "part no", "part no."],
  category: ["category", "cat", "type", "group"],
  brand: ["brand", "make", "manufacturer"],
  salePrice: ["sale price", "saleprice", "price", "selling price", "rate", "mrp", "unit price"],
  costPrice: ["cost price", "cost", "purchase price", "buy price", "cost_price", "buying price"],
  stockLevel: ["stock", "stock level", "quantity", "qty", "stock_level", "in stock", "current stock"],
  maxStock: ["max stock", "max", "max_stock", "capacity", "reorder max", "reorder level"],
  priceCode: ["price code", "price_code", "code label"],
  barcode: ["barcode", "ean", "upc"],
};

function normalizeHeaderCell(cell: unknown): string {
  return String(cell ?? "").trim().toLowerCase();
}

/** Maps each recognized column to its index in a header row. Falls back to
 *  positional name/sku/category/salePrice/stockLevel/maxStock when fewer
 *  than 2 headers are recognized (e.g. a file with no header row at all). */
function mapHeaderRow(headerRow: unknown[]): Partial<Record<ImportField, number>> {
  const normalized = headerRow.map(normalizeHeaderCell);
  const map: Partial<Record<ImportField, number>> = {};
  for (const [field, aliases] of Object.entries(HEADER_ALIASES) as [ImportField, string[]][]) {
    const index = normalized.findIndex((cell) => aliases.includes(cell));
    if (index !== -1) map[field] = index;
  }
  return map;
}

function looksLikeHeaderRow(row: unknown[]): boolean {
  return Object.keys(mapHeaderRow(row)).length >= 2;
}

let nextRowId = 1;
function makeRowId(): string {
  return `import-${nextRowId++}-${Date.now()}`;
}

function cellToString(cell: unknown): string {
  if (cell == null) return "";
  if (typeof cell === "number") return String(cell);
  return String(cell).trim();
}

function parseAmount(raw: string): string {
  const cleaned = raw.replace(/[,\s]/g, "").replace(/^(rs\.?|pkr)/i, "");
  return cleaned;
}

export function rawRowsToImportRows(rows: unknown[][]): ImportRow[] {
  if (rows.length === 0) return [];

  let dataRows = rows;
  let fieldMap: Partial<Record<ImportField, number>>;
  if (looksLikeHeaderRow(rows[0])) {
    fieldMap = mapHeaderRow(rows[0]);
    dataRows = rows.slice(1);
  } else {
    // No recognizable header — assume the common column order.
    fieldMap = { name: 0, sku: 1, category: 2, salePrice: 3, stockLevel: 4, maxStock: 5 };
  }

  const get = (row: unknown[], field: ImportField): string => {
    const index = fieldMap[field];
    return index == null || index >= row.length ? "" : cellToString(row[index]);
  };

  return dataRows
    .filter((row) => row.some((cell) => cellToString(cell).length > 0))
    .map((row) => ({
      id: makeRowId(),
      name: get(row, "name"),
      sku: get(row, "sku"),
      category: get(row, "category"),
      brand: get(row, "brand"),
      salePrice: parseAmount(get(row, "salePrice")),
      costPrice: parseAmount(get(row, "costPrice")),
      stockLevel: get(row, "stockLevel") || "0",
      maxStock: get(row, "maxStock") || "100",
      priceCode: get(row, "priceCode"),
      barcode: get(row, "barcode"),
      include: true,
      issues: [],
      isDuplicate: false,
    }));
}

export async function parseSpreadsheetFile(file: File): Promise<unknown[][]> {
  const XLSX = await import("xlsx");
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", blankrows: false });
}

interface PdfTextItem {
  str: string;
  transform: number[];
  width: number;
}

/** Groups a PDF page's text items into rows by their y position, then into
 *  cells by horizontal gaps — a best-effort table reconstruction since PDFs
 *  carry no real table structure. */
async function parsePdfIntoRows(file: File): Promise<unknown[][]> {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  const buffer = await file.arrayBuffer();
  const doc = await pdfjsLib.getDocument({ data: buffer }).promise;
  const rows: unknown[][] = [];

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    const page = await doc.getPage(pageNum);
    const content = await page.getTextContent();
    const items = (content.items as PdfTextItem[]).filter((item) => "str" in item && item.str.trim());

    const lines = new Map<number, PdfTextItem[]>();
    for (const item of items) {
      const y = Math.round(item.transform[5] / 3) * 3; // bucket nearby baselines together
      const line = lines.get(y) ?? [];
      line.push(item);
      lines.set(y, line);
    }

    const sortedYs = Array.from(lines.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const lineItems = lines.get(y)!.sort((a, b) => a.transform[4] - b.transform[4]);
      const cells: string[] = [];
      let currentCell = "";
      let expectedNextX: number | null = null;
      for (const item of lineItems) {
        const x = item.transform[4];
        if (expectedNextX !== null && x - expectedNextX > 12) {
          cells.push(currentCell.trim());
          currentCell = "";
        }
        currentCell += (currentCell ? " " : "") + item.str;
        expectedNextX = x + item.width;
      }
      if (currentCell.trim()) cells.push(currentCell.trim());
      if (cells.length > 0) rows.push(cells);
    }
  }

  return rows;
}

/** Reads a CSV, Excel (.xlsx/.xls), or PDF file into editable import rows.
 *  Never throws — returns an empty array on failure so the dialog can show
 *  a clear "couldn't read this file" message instead of crashing. */
export async function extractRowsFromFile(file: File): Promise<ImportRow[]> {
  try {
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const rawRows = isPdf ? await parsePdfIntoRows(file) : await parseSpreadsheetFile(file);
    return rawRowsToImportRows(rawRows);
  } catch (error) {
    console.error("Product import extraction failed:", error);
    return [];
  }
}

/** Validates each row and flags in-file / existing-inventory duplicates by
 *  normalized SKU. A row's manually-chosen `include` is preserved across
 *  re-validation (e.g. after editing a different row) as long as the row
 *  stays valid — only newly invalid/duplicate rows get forced off, and
 *  newly-valid rows that were never touched default back to included. */
export function validateImportRows(rows: ImportRow[], existingSkus: Set<string>): ImportRow[] {
  const seen = new Set<string>();
  return rows.map((row) => {
    const issues: string[] = [];
    if (!row.name.trim()) issues.push("Name is required");
    if (!row.sku.trim()) issues.push("SKU is required");
    if (!row.category.trim()) issues.push("Category is required");
    const salePriceNum = Number(row.salePrice);
    if (row.salePrice.trim() === "" || Number.isNaN(salePriceNum) || salePriceNum < 0) {
      issues.push("Sale price must be a non-negative number");
    }
    if (row.stockLevel.trim() !== "" && Number.isNaN(Number(row.stockLevel))) {
      issues.push("Stock level must be a number");
    }
    if (row.maxStock.trim() !== "" && Number.isNaN(Number(row.maxStock))) {
      issues.push("Max stock must be a number");
    }

    const key = row.sku.trim().toLowerCase();
    const isDuplicate = key.length > 0 && (existingSkus.has(key) || seen.has(key));
    if (key.length > 0) seen.add(key);
    if (isDuplicate) issues.push("Duplicate SKU");

    return {
      ...row,
      issues,
      isDuplicate,
      include: issues.length === 0 && row.include,
    };
  });
}
