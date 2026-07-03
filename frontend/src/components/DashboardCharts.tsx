"use client";

import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { DashboardStats } from '../types';

interface DashboardChartsProps {
  stats: DashboardStats | null;
}

const COLORS = [
  '#6366f1', // indigo
  '#7c3aed', // purple
  '#db2777', // pink
  '#10b981', // emerald
  '#3b82f6', // blue
  '#f59e0b', // amber
  '#ec4899', // rose
];

export default function DashboardCharts({ stats }: DashboardChartsProps) {
  const trendsData = stats?.trends ?? [];
  const breakdownData = stats?.category_breakdown ?? [];

  // Format month labels (e.g. 2026-06 -> Jun 26)
  const formatMonth = (value: string) => {
    try {
      const [year, month] = value.split('-');
      const date = new Date(parseInt(year), parseInt(month) - 1, 1);
      return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    } catch {
      return value;
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Monthly Trend Area Chart */}
      <div className="glass-card p-6 rounded-2xl lg:col-span-2 flex flex-col h-[350px]">
        <div className="mb-4">
          <h3 className="text-lg font-bold tracking-tight">Spending Trends</h3>
          <p className="text-xs text-slate-400">Total monthly payouts aggregated across categories</p>
        </div>
        <div className="flex-1 w-full min-h-0">
          {trendsData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-500 text-sm">
              No trend data available.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendsData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis 
                  dataKey="month" 
                  tickFormatter={formatMonth} 
                  stroke="#64748b" 
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis 
                  stroke="#64748b" 
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `$${val}`}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: 'rgba(10, 15, 30, 0.9)',
                    borderColor: 'rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontFamily: 'inherit',
                    fontSize: '12px'
                  }}
                  formatter={(val: any) => [`$${Number(val).toLocaleString()}`, 'Spent']}
                  labelFormatter={formatMonth}
                />
                <Area 
                  type="monotone" 
                  dataKey="total" 
                  stroke="#6366f1" 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorTotal)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Category Breakdown Pie Chart */}
      <div className="glass-card p-6 rounded-2xl flex flex-col h-[350px]">
        <div className="mb-4">
          <h3 className="text-lg font-bold tracking-tight">Category Allocation</h3>
          <p className="text-xs text-slate-400">Expense breakdown by billing categories</p>
        </div>
        <div className="flex-1 w-full min-h-0 flex items-center justify-center relative">
          {breakdownData.length === 0 ? (
            <div className="text-slate-500 text-sm">No allocation data.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={breakdownData}
                  cx="50%"
                  cy="45%"
                  innerRadius={60}
                  outerRadius={85}
                  paddingAngle={4}
                  dataKey="total"
                  nameKey="category"
                >
                  {breakdownData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="rgba(5, 7, 15, 0.8)" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(10, 15, 30, 0.9)',
                    borderColor: 'rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontSize: '12px'
                  }}
                  formatter={(val: any) => `$${Number(val).toLocaleString()}`}
                />
                <Legend 
                  verticalAlign="bottom" 
                  height={36} 
                  iconType="circle"
                  iconSize={8}
                  formatter={(value) => <span className="text-[11px] text-slate-300">{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
