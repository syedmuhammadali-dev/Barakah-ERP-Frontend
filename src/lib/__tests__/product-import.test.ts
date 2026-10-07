import { rawRowsToImportRows, validateImportRows } from "../product-import";

describe("rawRowsToImportRows", () => {
  it("maps a header row with varied column names regardless of order", () => {
    const rows = rawRowsToImportRows([
      ["Item Name", "Code", "Category", "Rate", "Qty", "Max"],
      ["Engine Oil", "EO-1", "Lubricants", "850", "10", "50"],
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      name: "Engine Oil",
      sku: "EO-1",
      category: "Lubricants",
      salePrice: "850",
      stockLevel: "10",
      maxStock: "50",
    });
  });

  it("falls back to positional columns when no header is recognized", () => {
    const rows = rawRowsToImportRows([
      ["Brake Pad", "BP-9", "Brakes", "500", "3", "20"],
    ]);
    expect(rows[0]).toMatchObject({ name: "Brake Pad", sku: "BP-9", category: "Brakes" });
  });

  it("strips currency formatting from price-like columns", () => {
    const rows = rawRowsToImportRows([
      ["name", "sku", "category", "price"],
      ["Tyre", "T-1", "Tyres", "Rs. 4,500"],
    ]);
    expect(rows[0].salePrice).toBe("4500");
  });

  it("skips fully blank rows", () => {
    const rows = rawRowsToImportRows([
      ["name", "sku", "category", "price"],
      ["", "", "", ""],
      ["Chain", "CH-1", "Transmission", "1200"],
    ]);
    expect(rows).toHaveLength(1);
  });

  it("returns an empty array for an empty file", () => {
    expect(rawRowsToImportRows([])).toEqual([]);
  });
});

describe("validateImportRows", () => {
  function row(overrides: Partial<Parameters<typeof validateImportRows>[0][number]> = {}) {
    return {
      id: "1",
      name: "Item",
      sku: "SKU-1",
      category: "Cat",
      brand: "",
      salePrice: "100",
      costPrice: "",
      stockLevel: "5",
      maxStock: "50",
      priceCode: "",
      barcode: "",
      include: true,
      issues: [],
      isDuplicate: false,
      ...overrides,
    };
  }

  it("flags missing required fields and excludes the row", () => {
    const [validated] = validateImportRows([row({ name: "", sku: "" })], new Set());
    expect(validated.issues).toEqual(expect.arrayContaining(["Name is required", "SKU is required"]));
    expect(validated.include).toBe(false);
  });

  it("flags an invalid sale price", () => {
    const [validated] = validateImportRows([row({ salePrice: "not-a-number" })], new Set());
    expect(validated.issues).toContain("Sale price must be a non-negative number");
  });

  it("marks a row as duplicate when its SKU already exists in inventory", () => {
    const [validated] = validateImportRows([row({ sku: "ABC" })], new Set(["abc"]));
    expect(validated.isDuplicate).toBe(true);
    expect(validated.include).toBe(false);
  });

  it("marks the second of two in-file rows with the same SKU as duplicate, not the first", () => {
    const [first, second] = validateImportRows(
      [row({ id: "1", sku: "DUP" }), row({ id: "2", sku: "dup" })],
      new Set(),
    );
    expect(first.isDuplicate).toBe(false);
    expect(second.isDuplicate).toBe(true);
  });

  it("keeps a valid row included by default", () => {
    const [validated] = validateImportRows([row()], new Set());
    expect(validated.issues).toHaveLength(0);
    expect(validated.include).toBe(true);
  });

  it("preserves a manual uncheck across re-validation when the row stays valid", () => {
    const [validated] = validateImportRows([row({ include: false })], new Set());
    expect(validated.issues).toHaveLength(0);
    expect(validated.include).toBe(false);
  });
});
