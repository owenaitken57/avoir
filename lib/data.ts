import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { ColumnDefinition, ColumnType, KPIKey, ParsedData } from "./types";

const SAMPLE_SIZE = 100;
const TYPE_THRESHOLD = 0.8;
const CATEGORY_MAX_UNIQUE = 50;
const CATEGORY_RATIO = 0.5;

const BOOLEAN_VALUES = new Set([
  "true",
  "false",
  "yes",
  "no",
  "y",
  "n",
  "1",
  "0",
  "t",
  "f",
]);

const KPI_ALIASES: Record<string, KPIKey> = {
  cpl: "cost_per_lead",
  costperlead: "cost_per_lead",
  cost_per_lead: "cost_per_lead",
  "cost-per-lead": "cost_per_lead",
  leadcost: "cost_per_lead",
  costlead: "cost_per_lead",

  ctr: "click_through_rate",
  clickthroughrate: "click_through_rate",
  click_through_rate: "click_through_rate",
  "click-through-rate": "click_through_rate",

  mql: "marketing_qualified_lead",
  marketingqualifiedlead: "marketing_qualified_lead",
  marketing_qualified_lead: "marketing_qualified_lead",
  "marketing-qualified-lead": "marketing_qualified_lead",
  marketingqualifiedleads: "marketing_qualified_lead",
  mqls: "marketing_qualified_lead",

  sql: "sales_qualified_lead",
  salesqualifiedlead: "sales_qualified_lead",
  sales_qualified_lead: "sales_qualified_lead",
  "sales-qualified-lead": "sales_qualified_lead",
  salesqualifiedleads: "sales_qualified_lead",
  sqls: "sales_qualified_lead",

  roas: "return_on_ad_spend",
  returnonadspend: "return_on_ad_spend",
  return_on_ad_spend: "return_on_ad_spend",
  "return-on-ad-spend": "return_on_ad_spend",
  returnonadvertisingspend: "return_on_ad_spend",

  cpc: "cost_per_click",
  costperclick: "cost_per_click",
  cost_per_click: "cost_per_click",
  "cost-per-click": "cost_per_click",

  cac: "customer_acquisition_cost",
  customeracquisitioncost: "customer_acquisition_cost",
  customer_acquisition_cost: "customer_acquisition_cost",
  "customer-acquisition-cost": "customer_acquisition_cost",
  acquisitioncost: "customer_acquisition_cost",

  ltv: "lifetime_value",
  lifetimevalue: "lifetime_value",
  lifetime_value: "lifetime_value",
  "lifetime-value": "lifetime_value",
  customerlifetimevalue: "lifetime_value",
  clv: "lifetime_value",
  customervalue: "lifetime_value",

  arr: "annual_recurring_revenue",
  annualrecurringrevenue: "annual_recurring_revenue",
  annual_recurring_revenue: "annual_recurring_revenue",
  "annual-recurring-revenue": "annual_recurring_revenue",

  mrr: "monthly_recurring_revenue",
  monthlyrecurringrevenue: "monthly_recurring_revenue",
  monthly_recurring_revenue: "monthly_recurring_revenue",
  "monthly-recurring-revenue": "monthly_recurring_revenue",

  nps: "net_promoter_score",
  netpromoterscore: "net_promoter_score",
  net_promoter_score: "net_promoter_score",
  "net-promoter-score": "net_promoter_score",
  promoterscore: "net_promoter_score",

  aov: "average_order_value",
  averageordervalue: "average_order_value",
  average_order_value: "average_order_value",
  "average-order-value": "average_order_value",
  ordervalue: "average_order_value",

  cpa: "cost_per_acquisition",
  costperacquisition: "cost_per_acquisition",
  cost_per_acquisition: "cost_per_acquisition",
  "cost-per-acquisition": "cost_per_acquisition",
  acquisitioncostper: "cost_per_acquisition",

  cvr: "conversion_rate",
  conversionrate: "conversion_rate",
  conversion_rate: "conversion_rate",
  "conversion-rate": "conversion_rate",
  convrate: "conversion_rate",

  nrr: "net_revenue_retention",
  netrevenueretention: "net_revenue_retention",
  net_revenue_retention: "net_revenue_retention",
  "net-revenue-retention": "net_revenue_retention",
  revenueretention: "net_revenue_retention",
};

function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]/g, "")
    .replace(/[-_]/g, "");
}

function isEmpty(value: unknown): boolean {
  return value === null || value === undefined || String(value).trim() === "";
}

function parseBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  const normalized = String(value).trim().toLowerCase();
  if (!BOOLEAN_VALUES.has(normalized)) return null;
  return ["true", "yes", "y", "1", "t"].includes(normalized);
}

function parseNumber(value: unknown): number | null {
  if (typeof value === "number" && !Number.isNaN(value)) return value;
  if (typeof value === "boolean") return null;
  const cleaned = String(value).replace(/[$,%\s]/g, "").replace(/,/g, "");
  if (cleaned === "" || cleaned === "-") return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseDate(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === "number" && value > 25569 && value < 60000) {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const date = new Date(excelEpoch.getTime() + value * 86400000);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const str = String(value).trim();
  if (!str || /^-?\d+(\.\d+)?$/.test(str)) return null;
  const parsed = Date.parse(str);
  if (Number.isNaN(parsed)) return null;
  const date = new Date(parsed);
  if (date.getFullYear() < 1900 || date.getFullYear() > 2100) return null;
  return date;
}

export function detectColumnType(values: unknown[]): ColumnType {
  const sample = values.filter((v) => !isEmpty(v)).slice(0, SAMPLE_SIZE);
  if (sample.length === 0) return "text";

  let booleanCount = 0;
  let numberCount = 0;
  let dateCount = 0;
  const stringValues: string[] = [];

  for (const value of sample) {
    if (parseBoolean(value) !== null) booleanCount++;
    if (parseNumber(value) !== null) numberCount++;
    if (parseDate(value) !== null) dateCount++;
    if (typeof value === "string" || (typeof value !== "object" && !isEmpty(value))) {
      stringValues.push(String(value).trim());
    }
  }

  const n = sample.length;
  if (booleanCount / n >= TYPE_THRESHOLD) return "boolean";
  if (dateCount / n >= 0.7 && dateCount >= numberCount) return "date";
  if (numberCount / n >= TYPE_THRESHOLD) return "number";

  const unique = new Set(stringValues.map((s) => s.toLowerCase()));
  if (
    stringValues.length > 0 &&
    unique.size <= CATEGORY_MAX_UNIQUE &&
    unique.size / stringValues.length <= CATEGORY_RATIO
  ) {
    return "category";
  }

  return "text";
}

export function mapToKPI(columnName: string): KPIKey | null {
  const normalized = normalizeKey(columnName);
  if (!normalized) return null;

  if (KPI_ALIASES[normalized]) return KPI_ALIASES[normalized];

  const underscored = columnName
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_-]/g, "");
  if (KPI_ALIASES[underscored]) return KPI_ALIASES[underscored];

  return KPI_ALIASES[normalizeKey(underscored)] ?? null;
}

function uniqueColumnName(base: string, used: Set<string>): string {
  const sanitized =
    base
      .trim()
      .replace(/\s+/g, "_")
      .replace(/[^a-zA-Z0-9_]/g, "")
      .replace(/^(\d)/, "_$1") || "column";

  let name = sanitized;
  let counter = 1;
  while (used.has(name)) {
    name = `${sanitized}_${counter++}`;
  }
  used.add(name);
  return name;
}

function buildParsedData(
  rawRows: Record<string, unknown>[],
  headerOrder: string[],
): ParsedData {
  const usedNames = new Set<string>();
  const originalHeaders =
    headerOrder.length > 0
      ? headerOrder
      : rawRows.length > 0
        ? Object.keys(rawRows[0])
        : [];

  const columnMap = originalHeaders.map((originalName) => {
    const name = uniqueColumnName(originalName, usedNames);
    return { name, originalName };
  });

  const rows = rawRows.map((raw) => {
    const row: Record<string, unknown> = {};
    for (const { name, originalName } of columnMap) {
      row[name] = raw[originalName] ?? raw[name] ?? null;
    }
    return row;
  });

  const columns: ColumnDefinition[] = columnMap.map(({ name, originalName }) => {
    const values = rows.map((row) => row[name]);
    return {
      name,
      originalName,
      type: detectColumnType(values),
      kpiKey: mapToKPI(originalName),
    };
  });

  return { columns, rows };
}

function parseCsvString(text: string): ParsedData {
  const result = Papa.parse<Record<string, unknown>>(text.trim(), {
    header: true,
    skipEmptyLines: "greedy",
    dynamicTyping: false,
  });

  if (result.errors.length > 0) {
    const message = result.errors.map((e) => e.message).join("; ");
    throw new Error(message || "Failed to parse CSV");
  }

  const fields = result.meta.fields ?? [];
  return buildParsedData(result.data, fields);
}

function parseJsonString(text: string): ParsedData {
  const parsed: unknown = JSON.parse(text.trim());

  let rawRows: Record<string, unknown>[];
  if (Array.isArray(parsed)) {
    rawRows = parsed as Record<string, unknown>[];
  } else if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.data)) {
      rawRows = obj.data as Record<string, unknown>[];
    } else if (Array.isArray(obj.rows)) {
      rawRows = obj.rows as Record<string, unknown>[];
    } else {
      rawRows = [obj];
    }
  } else {
    throw new Error("JSON must be an array of objects or an object with a data/rows array");
  }

  const headerOrder =
    rawRows.length > 0
      ? Object.keys(rawRows[0])
      : [];

  return buildParsedData(rawRows, headerOrder);
}

function parseExcelBuffer(buffer: ArrayBuffer): ParsedData {
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error("Excel file has no sheets");
  }

  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
    raw: false,
  });

  const headerOrder =
    rawRows.length > 0
      ? Object.keys(rawRows[0])
      : (XLSX.utils.sheet_to_json(sheet, { header: 1 })[0] as string[]) ?? [];

  return buildParsedData(rawRows, headerOrder);
}

function parseCsvFile(file: File): Promise<ParsedData> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      dynamicTyping: false,
      complete: (result) => {
        if (result.errors.length > 0) {
          reject(new Error(result.errors.map((e) => e.message).join("; ")));
          return;
        }
        const fields = result.meta.fields ?? [];
        resolve(buildParsedData(result.data, fields));
      },
      error: (error) => reject(error),
    });
  });
}

export async function parseFile(file: File): Promise<ParsedData> {
  const name = file.name.toLowerCase();

  if (name.endsWith(".csv")) {
    return parseCsvFile(file);
  }

  if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    const buffer = await file.arrayBuffer();
    return parseExcelBuffer(buffer);
  }

  throw new Error("Unsupported file type. Please upload a CSV or Excel file.");
}

export async function parseTextInput(text: string): Promise<ParsedData> {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("No data to parse");
  }

  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    return parseJsonString(trimmed);
  }

  return parseCsvString(trimmed);
}
