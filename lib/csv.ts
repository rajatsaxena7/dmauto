import "server-only";

export interface CsvProductRow {
  title: string;
  description: string | null;
  priceCents: number;
  currency: string;
  imageUrl: string | null;
  sku: string | null;
  inStock: boolean;
}

export interface CsvParseResult {
  rows: CsvProductRow[];
  errors: string[];
}

/** RFC-4180-style parser: handles quoted fields, escaped quotes, commas and newlines inside quotes, CRLF. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // Drop rows that are entirely empty (trailing newlines etc.)
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

const HEADER_ALIASES: Record<keyof CsvProductRow, string[]> = {
  title: ["title", "name", "product", "product name", "product_name", "product title", "product_title"],
  description: ["description", "desc", "body", "details"],
  priceCents: ["price", "amount", "unit price", "unit_price", "price usd", "price_usd"],
  currency: ["currency", "currency code", "currency_code"],
  imageUrl: ["image", "image url", "image_url", "imageurl", "image link", "image_link", "photo"],
  sku: ["sku", "retailer id", "retailer_id", "variant sku", "variant_sku", "item code", "item_code"],
  inStock: ["in stock", "in_stock", "instock", "stock", "availability", "available", "quantity", "qty", "inventory"],
};

function findColumn(headers: string[], aliases: string[]): number {
  return headers.findIndex((h) => aliases.includes(h));
}

function parseInStock(value: string): boolean {
  const v = value.trim().toLowerCase();
  if (v === "") return true;
  if (["true", "yes", "y", "1", "in stock", "instock", "available", "in_stock"].includes(v)) return true;
  if (["false", "no", "n", "0", "out of stock", "oos", "unavailable", "out_of_stock"].includes(v)) return false;
  const numeric = parseFloat(v);
  if (Number.isFinite(numeric)) return numeric > 0;
  return true;
}

function parsePriceCents(value: string): number | null {
  const numeric = parseFloat(value.replace(/[^0-9.-]/g, ""));
  if (!Number.isFinite(numeric) || numeric < 0) return null;
  return Math.round(numeric * 100);
}

/**
 * Parses a product CSV export. The first row must be a header row; column
 * names are matched case-insensitively against common aliases (title/name,
 * price, description, image_url, sku, in_stock/quantity, currency).
 */
export function parseProductCsv(text: string): CsvParseResult {
  // Strip a UTF-8 BOM (Excel adds one) so the first header matches.
  const cleaned = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const grid = parseCsv(cleaned);
  if (grid.length < 2) {
    return { rows: [], errors: ["The file needs a header row and at least one product row."] };
  }

  const headers = grid[0].map((h) => h.trim().toLowerCase());
  const col = {
    title: findColumn(headers, HEADER_ALIASES.title),
    description: findColumn(headers, HEADER_ALIASES.description),
    price: findColumn(headers, HEADER_ALIASES.priceCents),
    currency: findColumn(headers, HEADER_ALIASES.currency),
    imageUrl: findColumn(headers, HEADER_ALIASES.imageUrl),
    sku: findColumn(headers, HEADER_ALIASES.sku),
    inStock: findColumn(headers, HEADER_ALIASES.inStock),
  };

  if (col.title === -1 || col.price === -1) {
    return {
      rows: [],
      errors: [
        `Couldn't find the required columns. Need at least "title" (or "name") and "price" — found: ${headers.join(", ")}`,
      ],
    };
  }

  const rows: CsvProductRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < grid.length; i++) {
    const cells = grid[i];
    const get = (index: number) => (index >= 0 && index < cells.length ? cells[index].trim() : "");

    const title = get(col.title);
    if (!title) {
      errors.push(`Row ${i + 1}: missing title — skipped.`);
      continue;
    }

    const priceCents = parsePriceCents(get(col.price));
    if (priceCents === null) {
      errors.push(`Row ${i + 1} ("${title}"): invalid price "${get(col.price)}" — skipped.`);
      continue;
    }

    const currencyRaw = get(col.currency).toUpperCase();
    const imageUrl = get(col.imageUrl);

    rows.push({
      title: title.slice(0, 200),
      description: get(col.description) || null,
      priceCents,
      currency: /^[A-Z]{3}$/.test(currencyRaw) ? currencyRaw : "USD",
      imageUrl: /^https?:\/\//.test(imageUrl) ? imageUrl : null,
      sku: get(col.sku) || null,
      inStock: parseInStock(get(col.inStock)),
    });
  }

  return { rows, errors };
}
