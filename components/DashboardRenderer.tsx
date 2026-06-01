"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  GridLayout,
  useContainerWidth,
  verticalCompactor,
  type Layout,
} from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import {
  buildPieData,
  buildScatterData,
  buildSeriesData,
  computeKpi,
  type TrendDirection,
} from "@/lib/aggregate";
import type {
  ColumnDefinition,
  DashboardSpec,
  DashboardWidget,
} from "@/lib/types";

const CHART_COLORS = [
  "#818cf8",
  "#6366f1",
  "#8b5cf6",
  "#a78bfa",
  "#60a5fa",
  "#3b82f6",
];

const TOOLTIP_STYLE = {
  backgroundColor: "#18181b",
  border: "1px solid #3f3f46",
  borderRadius: "8px",
  color: "#fafafa",
};

const AXIS_TICK = { fill: "#a1a1aa", fontSize: 11 };
const AXIS_LINE = { stroke: "#52525b" };

interface DashboardRendererProps {
  spec: DashboardSpec;
  columns: ColumnDefinition[];
  rows: Record<string, unknown>[];
  name: string;
}

export function DashboardRenderer({
  spec,
  columns,
  rows,
  name,
}: DashboardRendererProps) {
  const { width, containerRef, mounted } = useContainerWidth();
  const [layout, setLayout] = useState<Layout>(() =>
    spec.widgets.map((widget) => ({
      i: widget.id,
      x: widget.layout.x,
      y: widget.layout.y,
      w: widget.layout.w,
      h: widget.layout.h,
    })),
  );

  const columnLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const column of columns) {
      map.set(column.name, column.originalName);
    }
    return map;
  }, [columns]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-950/90 px-6 py-5 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-sm font-bold text-white">
              A
            </span>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-indigo-400">
                Avoir
              </p>
              <h1 className="text-xl font-semibold text-white">{spec.title}</h1>
            </div>
          </div>
          <p className="text-sm text-zinc-500">{name}</p>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        <div ref={containerRef}>
          {mounted && width > 0 && (
            <GridLayout
              width={width}
              layout={layout}
              onLayoutChange={setLayout}
              gridConfig={{ cols: 12, rowHeight: 52, margin: [16, 16] }}
              dragConfig={{ enabled: true }}
              resizeConfig={{ enabled: true }}
              compactor={verticalCompactor}
              autoSize
            >
              {spec.widgets.map((widget) => (
                <div
                  key={widget.id}
                  className="flex h-full flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/80 shadow-lg shadow-black/20"
                >
                  <div className="border-b border-zinc-800 px-4 py-2.5">
                    <h2 className="text-sm font-medium text-zinc-200">
                      {widget.title}
                    </h2>
                  </div>
                  <div className="min-h-0 flex-1 p-2">
                    <WidgetContent
                      widget={widget}
                      rows={rows}
                      columnLabels={columnLabels}
                    />
                  </div>
                </div>
              ))}
            </GridLayout>
          )}
        </div>
      </main>
    </div>
  );
}

function WidgetContent({
  widget,
  rows,
  columnLabels,
}: {
  widget: DashboardWidget;
  rows: Record<string, unknown>[];
  columnLabels: Map<string, string>;
}) {
  switch (widget.type) {
    case "kpi":
      return <KpiWidget widget={widget} rows={rows} />;
    case "pie":
      return <PieWidget widget={widget} rows={rows} />;
    case "scatter":
      return <ScatterWidget widget={widget} rows={rows} columnLabels={columnLabels} />;
    case "line":
      return (
        <CartesianWidget
          widget={widget}
          rows={rows}
          columnLabels={columnLabels}
          chart="line"
        />
      );
    case "area":
      return (
        <CartesianWidget
          widget={widget}
          rows={rows}
          columnLabels={columnLabels}
          chart="area"
        />
      );
    default:
      return (
        <CartesianWidget
          widget={widget}
          rows={rows}
          columnLabels={columnLabels}
          chart="bar"
        />
      );
  }
}

function KpiWidget({
  widget,
  rows,
}: {
  widget: DashboardWidget;
  rows: Record<string, unknown>[];
}) {
  const { formatted, trend } = computeKpi(rows, widget);
  const trendStyles: Record<TrendDirection, string> = {
    up: "text-emerald-400",
    down: "text-red-400",
    neutral: "text-zinc-500",
  };
  const trendLabel: Record<TrendDirection, string> = {
    up: "Trending up",
    down: "Trending down",
    neutral: "Stable",
  };

  return (
    <div className="flex h-full flex-col items-center justify-center px-4">
      <p className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
        {formatted}
      </p>
      <p className={`mt-2 text-sm font-medium ${trendStyles[trend]}`}>
        {trendLabel[trend]}
      </p>
    </div>
  );
}

function PieWidget({
  widget,
  rows,
}: {
  widget: DashboardWidget;
  rows: Record<string, unknown>[];
}) {
  const data = buildPieData(rows, widget);

  if (data.length === 0) {
    return <EmptyChart />;
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          outerRadius="78%"
          innerRadius="42%"
          paddingAngle={2}
        >
          {data.map((_, index) => (
            <Cell
              key={`cell-${index}`}
              fill={CHART_COLORS[index % CHART_COLORS.length]}
            />
          ))}
        </Pie>
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        <Legend wrapperStyle={{ color: "#a1a1aa", fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

function ScatterWidget({
  widget,
  rows,
  columnLabels,
}: {
  widget: DashboardWidget;
  rows: Record<string, unknown>[];
  columnLabels: Map<string, string>;
}) {
  const data = buildScatterData(rows, widget);

  if (data.length === 0) {
    return <EmptyChart />;
  }

  const xLabel = widget.xField
    ? (columnLabels.get(widget.xField) ?? widget.xField)
    : "X";
  const yLabel = widget.yFields?.[0]
    ? (columnLabels.get(widget.yFields[0]) ?? widget.yFields[0])
    : "Y";

  return (
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#27272a" strokeDasharray="3 3" />
        <XAxis
          type="number"
          dataKey="x"
          name={xLabel}
          tick={AXIS_TICK}
          axisLine={AXIS_LINE}
        />
        <YAxis
          type="number"
          dataKey="y"
          name={yLabel}
          tick={AXIS_TICK}
          axisLine={AXIS_LINE}
        />
        <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ stroke: "#6366f1" }} />
        <Scatter data={data} fill={CHART_COLORS[0]} />
      </ScatterChart>
    </ResponsiveContainer>
  );
}

function CartesianWidget({
  widget,
  rows,
  columnLabels,
  chart,
}: {
  widget: DashboardWidget;
  rows: Record<string, unknown>[];
  columnLabels: Map<string, string>;
  chart: "line" | "bar" | "area";
}) {
  const data = buildSeriesData(rows, widget);
  const yFields = widget.yFields ?? [];
  const xDataKey = widget.xField ?? "name";

  if (data.length === 0 || yFields.length === 0) {
    return <EmptyChart />;
  }

  const chartBody = (
    <>
      <CartesianGrid stroke="#27272a" strokeDasharray="3 3" />
      <XAxis
        dataKey={xDataKey}
        tick={AXIS_TICK}
        axisLine={AXIS_LINE}
        interval="preserveStartEnd"
      />
      <YAxis tick={AXIS_TICK} axisLine={AXIS_LINE} />
      <Tooltip contentStyle={TOOLTIP_STYLE} />
      <Legend
        wrapperStyle={{ color: "#a1a1aa", fontSize: 12 }}
        formatter={(value) =>
          columnLabels.get(String(value)) ?? String(value)
        }
      />
      {yFields.map((field, index) => {
        const color = CHART_COLORS[index % CHART_COLORS.length];
        const label = columnLabels.get(field) ?? field;

        if (chart === "line") {
          return (
            <Line
              key={field}
              type="monotone"
              dataKey={field}
              name={label}
              stroke={color}
              strokeWidth={2}
              dot={false}
            />
          );
        }

        if (chart === "area") {
          return (
            <Area
              key={field}
              type="monotone"
              dataKey={field}
              name={label}
              stroke={color}
              fill={color}
              fillOpacity={0.2}
              strokeWidth={2}
            />
          );
        }

        return (
          <Bar
            key={field}
            dataKey={field}
            name={label}
            fill={color}
            radius={[4, 4, 0, 0]}
          />
        );
      })}
    </>
  );

  return (
    <ResponsiveContainer width="100%" height="100%">
      {chart === "line" ? (
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          {chartBody}
        </LineChart>
      ) : chart === "area" ? (
        <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          {chartBody}
        </AreaChart>
      ) : (
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          {chartBody}
        </BarChart>
      )}
    </ResponsiveContainer>
  );
}

function EmptyChart() {
  return (
    <div className="flex h-full items-center justify-center text-sm text-zinc-500">
      No chart data available
    </div>
  );
}
