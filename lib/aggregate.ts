import type { Aggregation, DashboardWidget } from "./types";

export type TrendDirection = "up" | "down" | "neutral";

export interface KpiResult {
  value: number;
  trend: TrendDirection;
  formatted: string;
}

export interface SeriesPoint {
  name: string;
  [key: string]: string | number;
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && !Number.isNaN(value)) return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  const cleaned = String(value ?? "")
    .replace(/[$,%\s]/g, "")
    .replace(/,/g, "");
  if (cleaned === "" || cleaned === "-") return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

export function aggregateValues(
  values: unknown[],
  aggregation: Aggregation = "sum",
): number {
  if (aggregation === "count") {
    return values.filter((v) => v !== null && v !== undefined && v !== "").length;
  }

  const numbers = values
    .map(toNumber)
    .filter((n): n is number => n !== null);

  if (numbers.length === 0) return 0;

  switch (aggregation) {
    case "sum":
      return numbers.reduce((sum, n) => sum + n, 0);
    case "avg":
      return numbers.reduce((sum, n) => sum + n, 0) / numbers.length;
    case "min":
      return Math.min(...numbers);
    case "max":
      return Math.max(...numbers);
    case "none":
      return numbers[numbers.length - 1];
    default:
      return numbers.reduce((sum, n) => sum + n, 0);
  }
}

function formatMetric(value: number, aggregation: Aggregation): string {
  if (aggregation === "count") {
    return Math.round(value).toLocaleString();
  }
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (Math.abs(value) >= 10_000) {
    return `${(value / 1_000).toFixed(1)}K`;
  }
  if (Number.isInteger(value)) {
    return value.toLocaleString();
  }
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function compareTrend(first: number, second: number): TrendDirection {
  if (second > first * 1.02) return "up";
  if (second < first * 0.98) return "down";
  return "neutral";
}

export function computeKpi(
  rows: Record<string, unknown>[],
  widget: DashboardWidget,
): KpiResult {
  const field = widget.yFields?.[0];
  const aggregation = widget.aggregation ?? "sum";

  if (!field) {
    return { value: 0, trend: "neutral", formatted: "—" };
  }

  const values = rows.map((row) => row[field]);
  const value = aggregateValues(values, aggregation);

  const midpoint = Math.floor(rows.length / 2);
  const firstHalf = rows.slice(0, midpoint).map((row) => row[field]);
  const secondHalf = rows.slice(midpoint).map((row) => row[field]);
  const firstAvg = aggregateValues(firstHalf, "avg");
  const secondAvg = aggregateValues(secondHalf, "avg");
  const trend = compareTrend(firstAvg, secondAvg);

  return {
    value,
    trend,
    formatted: formatMetric(value, aggregation),
  };
}

function groupRows(
  rows: Record<string, unknown>[],
  keyField: string,
): Map<string, Record<string, unknown>[]> {
  const groups = new Map<string, Record<string, unknown>[]>();

  for (const row of rows) {
    const key = String(row[keyField] ?? "Unknown");
    const bucket = groups.get(key) ?? [];
    bucket.push(row);
    groups.set(key, bucket);
  }

  return groups;
}

export function buildSeriesData(
  rows: Record<string, unknown>[],
  widget: DashboardWidget,
): SeriesPoint[] {
  const aggregation = widget.aggregation ?? "sum";
  const yFields = widget.yFields ?? [];
  const keyField = widget.groupBy ?? widget.xField;

  if (!keyField) {
    return rows.map((row, index) => {
      const point: SeriesPoint = {
        name: String(index + 1),
      };
      for (const field of yFields) {
        point[field] = toNumber(row[field]) ?? 0;
      }
      return point;
    });
  }

  const groups = groupRows(rows, keyField);

  return Array.from(groups.entries())
    .map(([name, groupRows]) => {
      const point: SeriesPoint = { name };
      if (widget.xField) {
        point[widget.xField] = name;
      }
      for (const field of yFields) {
        point[field] = aggregateValues(
          groupRows.map((row) => row[field]),
          aggregation,
        );
      }
      return point;
    })
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
}

export function buildPieData(
  rows: Record<string, unknown>[],
  widget: DashboardWidget,
): { name: string; value: number }[] {
  const keyField = widget.groupBy ?? widget.xField;
  const valueField = widget.yFields?.[0];
  const aggregation = widget.aggregation ?? "sum";

  if (!keyField || !valueField) return [];

  const groups = groupRows(rows, keyField);

  return Array.from(groups.entries()).map(([name, groupRows]) => ({
    name,
    value: aggregateValues(
      groupRows.map((row) => row[valueField]),
      aggregation,
    ),
  }));
}

export function buildScatterData(
  rows: Record<string, unknown>[],
  widget: DashboardWidget,
): { x: number; y: number }[] {
  const xField = widget.xField;
  const yField = widget.yFields?.[0];
  if (!xField || !yField) return [];

  return rows
    .map((row, index) => ({
      x: toNumber(row[xField]) ?? index,
      y: toNumber(row[yField]) ?? 0,
    }))
    .filter((point) => !Number.isNaN(point.x) && !Number.isNaN(point.y));
}
