"use client";

import React from 'react';
import { Plus, FileText, Download, Edit3, Trash2, Search, SlidersHorizontal } from 'lucide-react';
import { Transaction, Category } from '../types';

interface PaymentListProps {
  transactions: Transaction[];
  categories: Category[];
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  searchText: string;
  setSearchText: (text: string) => void;
  onAddClick: () => void;
  onEditClick: (tx: Transaction) => void;
  onDeleteClick: (id: number) => void;
  onExport: (format: 'pdf' | 'csv') => void;
}

export default function PaymentList({
  transactions,
  categories,
  selectedCategory,
  setSelectedCategory,
  searchText,
  setSearchText,
  onAddClick,
  onEditClick,
  onDeleteClick,
  onExport
}: PaymentListProps) {

  // Status badge style helper
  const getStatusStyle = (status: Transaction['status']) => {
    switch (status) {
      case 'Completed':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'Pending':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'Failed':
        return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
      default:
        return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    }
  };

  return (
    <div className="glass-card rounded-2xl border border-white/5 overflow-hidden flex flex-col">
      {/* Header controls bar */}
      <div className="p-6 border-b border-white/5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-black/10">
        <div>
          <h3 className="text-lg font-bold tracking-tight">Payments Registry</h3>
          <p className="text-xs text-slate-400">Add, edit, or search recorded payment transactions</p>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 self-start md:self-auto">
          <button
            onClick={() => onExport('csv')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/10 text-xs font-semibold hover:bg-white/5 transition-all text-slate-300"
          >
            <Download size={14} />
            Export CSV
          </button>
          <button
            onClick={() => onExport('pdf')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/10 text-xs font-semibold hover:bg-white/5 transition-all text-slate-300"
          >
            <FileText size={14} />
            Export PDF
          </button>
          <button
            onClick={onAddClick}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-xs font-bold hover:shadow-lg hover:shadow-indigo-500/20 hover:brightness-110 transition-all text-white"
          >
            <Plus size={14} />
            Add Transaction
          </button>
        </div>
      </div>

      {/* Filter and Search controls */}
      <div className="px-6 py-4 border-b border-white/5 flex flex-col sm:flex-row gap-3 items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
          <input
            type="text"
            placeholder="Search descriptions..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="glass-input pl-10 pr-4 py-2 w-full rounded-xl text-xs"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <SlidersHorizontal size={14} className="text-slate-400 shrink-0" />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="glass-input px-3 py-2 w-full sm:w-44 rounded-xl text-xs"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table container */}
      <div className="overflow-x-auto w-full">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/5 text-slate-400 text-[11px] font-semibold uppercase tracking-wider bg-black/20">
              <th className="py-4 px-6">Payment Date</th>
              <th className="py-4 px-6">Category</th>
              <th className="py-4 px-6">Description</th>
              <th className="py-4 px-6 text-right">Amount</th>
              <th className="py-4 px-6">Status</th>
              <th className="py-4 px-6 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-xs">
            {transactions.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-10 text-slate-500">
                  No payments found matching criteria.
                </td>
              </tr>
            ) : (
              transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-white/[0.02] transition-all">
                  <td className="py-4 px-6 text-slate-300 whitespace-nowrap">
                    {new Date(tx.date).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric'
                    })}
                  </td>
                  <td className="py-4 px-6 font-semibold text-slate-200">
                    {tx.category?.name ?? 'Uncategorized'}
                  </td>
                  <td className="py-4 px-6 text-slate-400 max-w-[200px] truncate" title={tx.description}>
                    {tx.description || <span className="italic text-slate-600">No description</span>}
                  </td>
                  <td className="py-4 px-6 text-right font-bold text-slate-100 whitespace-nowrap">
                    ${tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-4 px-6 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-medium uppercase ${getStatusStyle(tx.status)}`}>
                      {tx.status}
                    </span>
                  </td>
                  <td className="py-4 px-6 whitespace-nowrap text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => onEditClick(tx)}
                        className="p-1.5 rounded-lg border border-white/5 text-slate-400 hover:text-white hover:bg-white/5 transition-all"
                        title="Edit payment"
                      >
                        <Edit3 size={12} />
                      </button>
                      <button
                        onClick={() => onDeleteClick(tx.id)}
                        className="p-1.5 rounded-lg border border-white/5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/20 transition-all"
                        title="Delete payment"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
