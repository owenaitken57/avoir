"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { parseFile, parseTextInput } from "@/lib/data";
import { getOrCreateUserIdentifier } from "@/lib/user";
import {
  COLUMN_TYPE_LABELS,
  KPI_LABELS,
  type ColumnDefinition,
  type ParsedData,
} from "@/lib/types";

const ACCEPTED_EXTENSIONS = [".csv", ".xlsx", ".xls"];
const PREVIEW_ROW_COUNT = 5;

const TYPE_BADGE_STYLES: Record<string, string> = {
  number: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  date: "bg-violet-500/15 text-violet-300 ring-violet-500/30",
  category: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  boolean: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  text: "bg-zinc-500/15 text-zinc-300 ring-zinc-500/30",
};

function formatCell(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (value instanceof Date) return value.toLocaleDateString();
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default function Home() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<ParsedData | null>(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [pasteValue, setPasteValue] = useState("");

  const loadData = useCallback(async (loader: () => Promise<ParsedData>) => {
    setLoading(true);
    setError(null);
    try {
      const result = await loader();
      setParsed(result);
    } catch (err) {
      setParsed(null);
      setError(err instanceof Error ? err.message : "Failed to parse data");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleFile = useCallback(
    (file: File) => {
      const lower = file.name.toLowerCase();
      const valid = ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
      if (!valid) {
        setError("Please upload a CSV or Excel file (.csv, .xlsx, .xls)");
        return;
      }
      void loadData(() => parseFile(file));
    },
    [loadData],
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  const onPasteSubmit = useCallback(() => {
    if (!pasteValue.trim()) {
      setError("Paste CSV or JSON data first");
      return;
    }
    void loadData(() => parseTextInput(pasteValue));
  }, [loadData, pasteValue]);

  const previewRows = parsed?.rows.slice(0, PREVIEW_ROW_COUNT) ?? [];
  const columns = parsed?.columns ?? [];

  const handleGenerate = useCallback(async () => {
    if (!parsed) return;

    setGenerating(true);
    setError(null);

    try {
      const response = await fetch("/api/generate-dashboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          columns: parsed.columns,
          rows: parsed.rows,
          dashboardName: "Marketing & Sales Dashboard",
          userIdentifier: getOrCreateUserIdentifier(),
        }),
      });

      const payload: { dashboard?: { id: string }; error?: string } =
        await response.json();

      if (!response.ok) {
        throw new Error(payload.error ?? "Failed to generate dashboard");
      }

      if (!payload.dashboard?.id) {
        throw new Error("Dashboard was created without an ID");
      }

      router.push(`/dashboard/${payload.dashboard.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate dashboard",
      );
    } finally {
      setGenerating(false);
    }
  }, [parsed, router]);

  return (
    <div className="min-h-full bg-zinc-950 text-zinc-100">
      <div className="mx-auto flex min-h-full max-w-5xl flex-col px-6 py-12 sm:px-8">
        <header className="mb-10 text-center">
          <div className="inline-flex items-center gap-2">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500 text-lg font-bold text-white shadow-lg shadow-indigo-500/25"
              aria-hidden
            >
              A
            </span>
            <span className="text-2xl font-semibold tracking-tight text-white">
              Avoir
            </span>
          </div>
          <p className="mt-3 text-sm text-zinc-400">
            Upload marketing or sales data and generate a visual dashboard in
            seconds.
          </p>
        </header>

        <section className="space-y-6">
          <div
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
            }}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={`cursor-pointer rounded-2xl border-2 border-dashed px-8 py-14 text-center transition-colors ${
              dragOver
                ? "border-indigo-400 bg-indigo-500/10"
                : "border-zinc-700 bg-zinc-900/60 hover:border-zinc-500 hover:bg-zinc-900"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
                e.target.value = "";
              }}
            />
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-zinc-800 ring-1 ring-zinc-700">
              <svg
                className="h-7 w-7 text-zinc-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
                aria-hidden
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
                />
              </svg>
            </div>
            <p className="text-base font-medium text-zinc-100">
              Drag and drop your file here
            </p>
            <p className="mt-1 text-sm text-zinc-500">
              or click to browse — CSV, XLSX, XLS
            </p>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center" aria-hidden>
              <div className="w-full border-t border-zinc-800" />
            </div>
            <div className="relative flex justify-center text-xs uppercase tracking-wider">
              <span className="bg-zinc-950 px-3 text-zinc-500">
                or paste your data
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
            <textarea
              value={pasteValue}
              onChange={(e) => setPasteValue(e.target.value)}
              placeholder="Paste CSV or JSON here…"
              rows={5}
              className="w-full resize-y rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 font-mono text-sm text-zinc-200 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={onPasteSubmit}
                disabled={loading || !pasteValue.trim()}
                className="rounded-lg bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 ring-1 ring-zinc-700 transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Parse pasted data
              </button>
            </div>
          </div>

          {loading && (
            <div className="flex items-center justify-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 py-8">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-600 border-t-indigo-400" />
              <span className="text-sm text-zinc-400">Parsing your data…</span>
            </div>
          )}

          {generating && (
            <div className="flex items-center justify-center gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 py-8">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-400/40 border-t-indigo-300" />
              <span className="text-sm text-indigo-200">
                Generating your dashboard…
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
            >
              {error}
            </div>
          )}

          {parsed && !loading && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-medium text-zinc-100">Preview</h2>
                <span className="text-sm text-zinc-500">
                  {parsed.rows.length.toLocaleString()} rows ·{" "}
                  {columns.length} columns
                </span>
              </div>

              <ColumnMeta columns={columns} />

              <div className="overflow-x-auto rounded-xl border border-zinc-800">
                <table className="min-w-full divide-y divide-zinc-800 text-left text-sm">
                  <thead className="bg-zinc-900">
                    <tr>
                      {columns.map((col) => (
                        <th
                          key={col.name}
                          className="whitespace-nowrap px-4 py-3 font-medium text-zinc-300"
                        >
                          {col.originalName}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80 bg-zinc-950/50">
                    {previewRows.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {columns.map((col) => (
                          <td
                            key={col.name}
                            className="max-w-[200px] truncate whitespace-nowrap px-4 py-2.5 text-zinc-400"
                          >
                            {formatCell(row[col.name])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {parsed.rows.length > PREVIEW_ROW_COUNT && (
                <p className="text-center text-xs text-zinc-600">
                  Showing first {PREVIEW_ROW_COUNT} of{" "}
                  {parsed.rows.length.toLocaleString()} rows
                </p>
              )}
            </div>
          )}
        </section>

        <footer className="mt-10 flex justify-center pb-8">
          <button
            type="button"
            disabled={!parsed || loading || generating}
            onClick={() => void handleGenerate()}
            className="rounded-xl bg-indigo-500 px-8 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 disabled:shadow-none"
          >
            {generating ? "Generating…" : "Generate Dashboard"}
          </button>
        </footer>
      </div>
    </div>
  );
}

function ColumnMeta({ columns }: { columns: ColumnDefinition[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {columns.map((col) => (
        <div
          key={col.name}
          className="flex flex-col gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 py-2"
        >
          <span className="text-xs font-medium text-zinc-200">
            {col.originalName}
          </span>
          <div className="flex flex-wrap gap-1.5">
            <span
              className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TYPE_BADGE_STYLES[col.type]}`}
            >
              {COLUMN_TYPE_LABELS[col.type]}
            </span>
            {col.kpiKey && (
              <span className="inline-flex rounded-md bg-indigo-500/15 px-2 py-0.5 text-xs font-medium text-indigo-300 ring-1 ring-indigo-500/30 ring-inset">
                Mapped to: {KPI_LABELS[col.kpiKey]}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
