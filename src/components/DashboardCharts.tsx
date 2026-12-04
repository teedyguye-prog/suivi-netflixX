"use client";

import React, { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};
function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import type { FinancialSeriesPoint } from "@/lib/analytics";
import { formatCompactFCFA, formatFCFA } from "@/lib/format";

interface TooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
}

function CustomDarkTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-white/15 bg-[#0e1118]/95 px-3.5 py-2.5 shadow-2xl backdrop-blur-md">
      <div className="mb-1.5 text-xs font-semibold text-zinc-300">{label}</div>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div
            key={entry.dataKey ?? entry.name}
            className="flex items-center justify-between gap-4 text-xs"
          >
            <span className="flex items-center gap-1.5 text-zinc-400">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-bold text-white">
              {formatFCFA(entry.value ?? 0)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RevenueProfitAreaChart({
  data,
  height = 280,
}: {
  data: FinancialSeriesPoint[];
  height?: number;
}) {
  const mounted = useIsClient();

  if (!mounted) {
    return (
      <div
        className="w-full animate-pulse rounded-xl bg-white/[0.03]"
        style={{ height }}
      />
    );
  }

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
        >
          <defs>
            <linearGradient id="gradRevenue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gradExpenses" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#E50914" stopOpacity={0.32} />
              <stop offset="95%" stopColor="#E50914" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gradProfit" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="rgba(255,255,255,0.06)"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            stroke="#71717a"
            tick={{ fill: "#a1a1aa", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            stroke="#71717a"
            tick={{ fill: "#a1a1aa", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => formatCompactFCFA(Number(v))}
          />
          <Tooltip content={<CustomDarkTooltip />} />
          <Legend
            wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }}
            iconType="circle"
          />
          <Area
            type="monotone"
            dataKey="revenue"
            name="Revenus"
            stroke="#10B981"
            strokeWidth={2.2}
            fillOpacity={1}
            fill="url(#gradRevenue)"
          />
          <Area
            type="monotone"
            dataKey="expenses"
            name="Dépenses"
            stroke="#E50914"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#gradExpenses)"
          />
          <Area
            type="monotone"
            dataKey="profit"
            name="Bénéfice net"
            stroke="#F59E0B"
            strokeWidth={2.2}
            fillOpacity={1}
            fill="url(#gradProfit)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonthlyProfitBarChart({
  data,
  height = 280,
}: {
  data: FinancialSeriesPoint[];
  height?: number;
}) {
  const mounted = useIsClient();

  if (!mounted) {
    return (
      <div
        className="w-full animate-pulse rounded-xl bg-white/[0.03]"
        style={{ height }}
      />
    );
  }

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 10, right: 10, left: -12, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="rgba(255,255,255,0.06)"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            stroke="#71717a"
            tick={{ fill: "#a1a1aa", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            stroke="#71717a"
            tick={{ fill: "#a1a1aa", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => formatCompactFCFA(Number(v))}
          />
          <Tooltip content={<CustomDarkTooltip />} />
          <Legend
            wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }}
            iconType="circle"
          />
          <Bar
            dataKey="revenue"
            name="Recettes"
            fill="#10B981"
            radius={[6, 6, 0, 0]}
            maxBarSize={28}
          />
          <Bar
            dataKey="expenses"
            name="Dépenses"
            fill="#E50914"
            radius={[6, 6, 0, 0]}
            maxBarSize={28}
          />
          <Bar
            dataKey="profit"
            name="Bénéfice"
            fill="#F59E0B"
            radius={[6, 6, 0, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
