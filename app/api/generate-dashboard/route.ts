import { NextResponse } from "next/server";
import { generateDashboardSpec } from "@/lib/claude-dashboard";
import {
  generateDashboardRequestSchema,
  validateSpecColumns,
} from "@/lib/dashboard-schema";
import { getSupabase } from "@/lib/supabase";
import type { DashboardRecord } from "@/lib/types";

const SAMPLE_ROW_COUNT = 20;

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = generateDashboardRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { columns, rows, dashboardName, userIdentifier } = parsed.data;
    const sampleRows = rows.slice(0, SAMPLE_ROW_COUNT);

    const spec = await generateDashboardSpec(
      columns,
      sampleRows,
      dashboardName,
    );

    const columnError = validateSpecColumns(spec, columns);
    if (columnError) {
      return NextResponse.json({ error: columnError }, { status: 422 });
    }

    const { data, error } = await getSupabase()
      .from("dashboards")
      .insert({
        user_identifier: userIdentifier,
        name: dashboardName,
        spec,
        columns,
        rows,
      })
      .select("*")
      .single();

    if (error) {
      console.error("Supabase insert error:", error);
      return NextResponse.json(
        { error: "Failed to save dashboard", details: error.message },
        { status: 500 },
      );
    }

    const dashboard: DashboardRecord = {
      id: data.id,
      user_identifier: data.user_identifier,
      name: data.name,
      spec: data.spec,
      columns: data.columns,
      rows: data.rows,
      created_at: data.created_at,
    };

    return NextResponse.json({ dashboard });
  } catch (error) {
    console.error("generate-dashboard error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to generate dashboard",
      },
      { status: 500 },
    );
  }
}
