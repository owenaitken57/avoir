export type ColumnType =
  | "number"
  | "date"
  | "category"
  | "boolean"
  | "text";

export type KPIKey =
  | "cost_per_lead"
  | "click_through_rate"
  | "marketing_qualified_lead"
  | "sales_qualified_lead"
  | "return_on_ad_spend"
  | "cost_per_click"
  | "customer_acquisition_cost"
  | "lifetime_value"
  | "annual_recurring_revenue"
  | "monthly_recurring_revenue"
  | "net_promoter_score"
  | "average_order_value"
  | "cost_per_acquisition"
  | "conversion_rate"
  | "net_revenue_retention";

export interface ColumnDefinition {
  name: string;
  originalName: string;
  type: ColumnType;
  kpiKey: KPIKey | null;
}

export interface ParsedData {
  columns: ColumnDefinition[];
  rows: Record<string, unknown>[];
}

export const KPI_LABELS: Record<KPIKey, string> = {
  cost_per_lead: "Cost Per Lead",
  click_through_rate: "Click Through Rate",
  marketing_qualified_lead: "Marketing Qualified Lead",
  sales_qualified_lead: "Sales Qualified Lead",
  return_on_ad_spend: "Return On Ad Spend",
  cost_per_click: "Cost Per Click",
  customer_acquisition_cost: "Customer Acquisition Cost",
  lifetime_value: "Lifetime Value",
  annual_recurring_revenue: "Annual Recurring Revenue",
  monthly_recurring_revenue: "Monthly Recurring Revenue",
  net_promoter_score: "Net Promoter Score",
  average_order_value: "Average Order Value",
  cost_per_acquisition: "Cost Per Acquisition",
  conversion_rate: "Conversion Rate",
  net_revenue_retention: "Net Revenue Retention",
};

export const COLUMN_TYPE_LABELS: Record<ColumnType, string> = {
  number: "Number",
  date: "Date",
  category: "Category",
  boolean: "Boolean",
  text: "Text",
};

export type WidgetType =
  | "line"
  | "bar"
  | "pie"
  | "area"
  | "scatter"
  | "kpi";

export type Aggregation =
  | "sum"
  | "avg"
  | "count"
  | "min"
  | "max"
  | "none";

export interface WidgetLayout {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DashboardWidget {
  id: string;
  type: WidgetType;
  title: string;
  xField?: string;
  yFields?: string[];
  aggregation?: Aggregation;
  groupBy?: string;
  layout: WidgetLayout;
}

export interface DashboardSpec {
  title: string;
  widgets: DashboardWidget[];
}

export interface DashboardRecord {
  id: string;
  user_identifier: string;
  name: string;
  spec: DashboardSpec;
  columns: ColumnDefinition[];
  rows: Record<string, unknown>[];
  created_at: string;
}
