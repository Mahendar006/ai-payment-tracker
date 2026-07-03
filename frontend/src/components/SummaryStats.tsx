import React from 'react';
import { DollarSign, Tag, ListCollapse, TrendingUp } from 'lucide-react';
import { DashboardStats } from '../types';

interface SummaryStatsProps {
  stats: DashboardStats | null;
}

export default function SummaryStats({ stats }: SummaryStatsProps) {
  const totalSpend = stats?.total_spend ?? 0;
  const transactionsCount = stats?.transactions_count ?? 0;
  const categoriesCount = stats?.categories_count ?? 0;
  const avgSpend = transactionsCount > 0 ? totalSpend / transactionsCount : 0;

  const cardData = [
    {
      title: "Total Expenses",
      value: `$${totalSpend.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      icon: DollarSign,
      color: "from-violet-600/20 to-indigo-600/10 border-violet-500/20",
      iconColor: "text-violet-400",
      description: "Aggregated platform expenses"
    },
    {
      title: "Transactions",
      value: transactionsCount.toString(),
      icon: ListCollapse,
      color: "from-pink-600/20 to-rose-600/10 border-pink-500/20",
      iconColor: "text-pink-400",
      description: "Total payments logged"
    },
    {
      title: "Active Categories",
      value: categoriesCount.toString(),
      icon: Tag,
      color: "from-emerald-600/20 to-teal-600/10 border-emerald-500/20",
      iconColor: "text-emerald-400",
      description: "Distinct billing groupings"
    },
    {
      title: "Avg. Transaction Size",
      value: `$${avgSpend.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      icon: TrendingUp,
      color: "from-blue-600/20 to-cyan-600/10 border-blue-500/20",
      iconColor: "text-blue-400",
      description: "Mean payout value"
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {cardData.map((card, i) => {
        const Icon = card.icon;
        return (
          <div
            key={i}
            className={`glass-card glass-card-hover p-6 rounded-2xl bg-gradient-to-br ${card.color} flex flex-col justify-between relative overflow-hidden`}
          >
            {/* Background Glow */}
            <div className="absolute -top-10 -right-10 w-24 h-24 bg-white/5 rounded-full blur-xl pointer-events-none" />

            <div className="flex justify-between items-start mb-4">
              <div>
                <p className="text-slate-400 text-xs font-semibold tracking-wider uppercase">{card.title}</p>
                <h3 className="text-2xl sm:text-3xl font-bold mt-1 tracking-tight">{card.value}</h3>
              </div>
              <div className={`p-3 rounded-xl bg-black/40 border border-white/5 ${card.iconColor}`}>
                <Icon size={20} />
              </div>
            </div>
            
            <p className="text-xs text-slate-500 mt-2">{card.description}</p>
          </div>
        );
      })}
    </div>
  );
}
