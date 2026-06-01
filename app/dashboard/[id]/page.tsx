import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardRenderer } from "@/components/DashboardRenderer";
import { getSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";
import type { DashboardRecord, DashboardSpec } from "@/lib/types";

interface DashboardPageProps {
  params: Promise<{ id: string }>;
}

export default async function DashboardPage({ params }: DashboardPageProps) {
  const { id } = await params;

  const { data, error } = await getSupabase()
    .from("dashboards")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    notFound();
  }

  const dashboard: DashboardRecord = {
    id: data.id,
    user_identifier: data.user_identifier,
    name: data.name,
    spec: data.spec as DashboardSpec,
    columns: data.columns,
    rows: data.rows,
    created_at: data.created_at,
  };

  return (
    <div>
      <div className="fixed right-4 top-4 z-50">
        <Link
          href="/"
          className="rounded-lg border border-zinc-700 bg-zinc-900/90 px-3 py-1.5 text-sm text-zinc-300 backdrop-blur transition hover:border-zinc-500 hover:text-white"
        >
          ← New upload
        </Link>
      </div>
      <DashboardRenderer
        spec={dashboard.spec}
        columns={dashboard.columns}
        rows={dashboard.rows}
        name={dashboard.name}
      />
    </div>
  );
}
