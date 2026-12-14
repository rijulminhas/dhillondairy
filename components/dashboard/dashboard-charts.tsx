"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface TrendPoint {
  label: string;
  cow: number;
  buffalo: number;
  collected: number;
  expenses: number;
}

const COW = "#0f4c45";
const BUFFALO = "#c8a24a";
const EXPENSE = "#8a5a3c";

export function MilkTrendChart({ data, cowLabel, buffaloLabel }: { data: TrendPoint[]; cowLabel: string; buffaloLabel: string }) {
  return (
    <div className="h-64 w-full" role="img" aria-label={`${cowLabel} / ${buffaloLabel}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -16 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4dfcf" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis tickLine={false} axisLine={false} fontSize={12} />
          <Tooltip formatter={(v) => `${v} L`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="cow" name={cowLabel} fill={COW} radius={[4, 4, 0, 0]} stackId="m" />
          <Bar dataKey="buffalo" name={buffaloLabel} fill={BUFFALO} radius={[4, 4, 0, 0]} stackId="m" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RevenueExpenseChart({ data, collectedLabel, expensesLabel }: { data: TrendPoint[]; collectedLabel: string; expensesLabel: string }) {
  return (
    <div className="h-64 w-full" role="img" aria-label={`${collectedLabel} / ${expensesLabel}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4dfcf" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis tickLine={false} axisLine={false} fontSize={12} />
          <Tooltip formatter={(v) => `₹${v}`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="collected" name={collectedLabel} fill={COW} radius={[4, 4, 0, 0]} />
          <Bar dataKey="expenses" name={expensesLabel} fill={EXPENSE} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DailyMilkChart({ data, cowLabel, buffaloLabel }: { data: { label: string; cow: number; buffalo: number }[]; cowLabel: string; buffaloLabel: string }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -16 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4dfcf" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} interval="preserveStartEnd" />
          <YAxis tickLine={false} axisLine={false} fontSize={12} />
          <Tooltip formatter={(v) => `${v} L`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="cow" name={cowLabel} fill={COW} stackId="d" />
          <Bar dataKey="buffalo" name={buffaloLabel} fill={BUFFALO} stackId="d" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
