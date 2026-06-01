import Anthropic from "@anthropic-ai/sdk";
import type { ColumnDefinition, DashboardSpec } from "./types";
import {
  dashboardSpecSchema,
  validateSpecColumns,
} from "./dashboard-schema";

const MODEL = "claude-haiku-4-5-20251001";

const SYSTEM_PROMPT = `You are a dashboard designer for marketing and sales teams. 
Given column schema and sample data, return ONLY valid JSON matching 
the DashboardSpec type. No prose, no markdown, no explanation.`;

function extractJson(text: string): unknown {
  const trimmed = text.trim();

  try {
    return JSON.parse(trimmed);
  } catch {
    // continue
  }

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    return JSON.parse(fenced[1].trim());
  }

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) {
    return JSON.parse(trimmed.slice(start, end + 1));
  }

  throw new Error("No JSON object found in model response");
}

function buildUserPrompt(
  columns: ColumnDefinition[],
  sampleRows: Record<string, unknown>[],
  dashboardName: string,
  retryNote?: string,
): string {
  return `Design a dashboard for "${dashboardName}".

Column schema (only use these column "name" values in xField, yFields, and groupBy):
${JSON.stringify(columns, null, 2)}

Sample data (first ${sampleRows.length} rows):
${JSON.stringify(sampleRows, null, 2)}

Requirements:
- Return JSON matching DashboardSpec: { title: string, widgets: [...] }
- Each widget: { id, type, title, xField?, yFields?, aggregation?, groupBy?, layout: { x, y, w, h } }
- type is one of: line | bar | pie | area | scatter | kpi
- aggregation is one of: sum | avg | count | min | max | none
- Always include exactly 2–4 KPI widgets (type "kpi") for the most important metrics at the top rows of the grid (low y values)
- Pick chart types appropriate to column types (dates → line/area, categories → bar/pie, two numeric → scatter)
- Layout widgets on a 12-column grid (x: 0–11, w: 1–12, widgets must not overflow past column 12)
- Only reference column names that exist in the schema
- Use meaningful widget titles
- Prefer yFields with numeric columns; use groupBy or xField for dimensions

${retryNote ?? ""}`.trim();
}

async function callClaude(
  client: Anthropic,
  columns: ColumnDefinition[],
  sampleRows: Record<string, unknown>[],
  dashboardName: string,
  retryNote?: string,
): Promise<string> {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: buildUserPrompt(columns, sampleRows, dashboardName, retryNote),
      },
    ],
  });

  const textBlock = response.content.find((block) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Claude returned no text content");
  }

  return textBlock.text;
}

export async function generateDashboardSpec(
  columns: ColumnDefinition[],
  sampleRows: Record<string, unknown>[],
  dashboardName: string,
): Promise<DashboardSpec> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not configured");
  }

  const client = new Anthropic({ apiKey });
  let lastError = "Invalid dashboard spec";

  for (let attempt = 0; attempt < 2; attempt++) {
    const retryNote =
      attempt === 1
        ? "Previous response was invalid. Return ONLY valid JSON matching DashboardSpec with 2–4 KPI widgets and valid column references."
        : undefined;

    const rawText = await callClaude(
      client,
      columns,
      sampleRows,
      dashboardName,
      retryNote,
    );

    try {
      const parsed = dashboardSpecSchema.parse(extractJson(rawText));
      const columnError = validateSpecColumns(parsed, columns);
      if (columnError) {
        lastError = columnError;
        continue;
      }
      return parsed;
    } catch (error) {
      lastError =
        error instanceof Error ? error.message : "Invalid dashboard spec";
    }
  }

  throw new Error(lastError);
}
