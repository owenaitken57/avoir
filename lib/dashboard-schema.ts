import { z } from "zod";
import type { ColumnDefinition, DashboardSpec, KPIKey } from "./types";

const kpiKeys = [
  "cost_per_lead",
  "click_through_rate",
  "marketing_qualified_lead",
  "sales_qualified_lead",
  "return_on_ad_spend",
  "cost_per_click",
  "customer_acquisition_cost",
  "lifetime_value",
  "annual_recurring_revenue",
  "monthly_recurring_revenue",
  "net_promoter_score",
  "average_order_value",
  "cost_per_acquisition",
  "conversion_rate",
  "net_revenue_retention",
] as const satisfies readonly KPIKey[];

const columnDefinitionSchema = z.object({
  name: z.string(),
  originalName: z.string(),
  type: z.enum(["number", "date", "category", "boolean", "text"]),
  kpiKey: z.enum(kpiKeys).nullable(),
});

export const generateDashboardRequestSchema = z.object({
  columns: z.array(columnDefinitionSchema).min(1),
  rows: z.array(z.record(z.string(), z.unknown())).min(1),
  dashboardName: z.string().min(1).max(200),
  userIdentifier: z.string().min(1).max(128),
});

const widgetLayoutSchema = z.object({
  x: z.number().int().min(0).max(11),
  y: z.number().int().min(0),
  w: z.number().int().min(1).max(12),
  h: z.number().int().min(1).max(12),
});

const dashboardWidgetSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["line", "bar", "pie", "area", "scatter", "kpi"]),
  title: z.string().min(1),
  xField: z.string().optional(),
  yFields: z.array(z.string()).optional(),
  aggregation: z
    .enum(["sum", "avg", "count", "min", "max", "none"])
    .optional(),
  groupBy: z.string().optional(),
  layout: widgetLayoutSchema,
});

export const dashboardSpecSchema = z.object({
  title: z.string().min(1),
  widgets: z.array(dashboardWidgetSchema).min(1),
});

export function validateSpecColumns(
  spec: DashboardSpec,
  columns: ColumnDefinition[],
): string | null {
  const columnNames = new Set(columns.map((c) => c.name));

  for (const widget of spec.widgets) {
    const fields = [
      widget.xField,
      widget.groupBy,
      ...(widget.yFields ?? []),
    ].filter(Boolean) as string[];

    for (const field of fields) {
      if (!columnNames.has(field)) {
        return `Widget "${widget.id}" references unknown column "${field}"`;
      }
    }

    if (widget.type === "kpi" && (!widget.yFields || widget.yFields.length === 0)) {
      return `KPI widget "${widget.id}" must specify yFields`;
    }

    if (
      ["line", "bar", "area", "scatter", "pie"].includes(widget.type) &&
      (!widget.yFields || widget.yFields.length === 0)
    ) {
      return `Chart widget "${widget.id}" must specify yFields`;
    }
  }

  const kpiCount = spec.widgets.filter((w) => w.type === "kpi").length;
  if (kpiCount < 2 || kpiCount > 4) {
    return `Dashboard must include 2–4 KPI widgets (found ${kpiCount})`;
  }

  return null;
}

export type GenerateDashboardRequest = z.infer<
  typeof generateDashboardRequestSchema
>;
