"use client";

import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { Category, Transaction } from '../types';

interface AddPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (paymentData: {
    category_id: number;
    amount: number;
    date: string;
    description: string;
    status: 'Completed' | 'Pending' | 'Failed';
  }) => void;
  categories: Category[];
  transactionToEdit: Transaction | null;
}

export default function AddPaymentModal({
  isOpen,
  onClose,
  onSave,
  categories,
  transactionToEdit
}: AddPaymentModalProps) {
  const [categoryId, setCategoryId] = useState<number>(0);
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState<string>('');
  const [status, setStatus] = useState<'Completed' | 'Pending' | 'Failed'>('Completed');

  // Pre-populate if editing
  useEffect(() => {
    if (transactionToEdit) {
      setCategoryId(transactionToEdit.category_id);
      setAmount(transactionToEdit.amount.toString());
      setDate(transactionToEdit.date);
      setDescription(transactionToEdit.description ?? '');
      setStatus(transactionToEdit.status);
    } else {
      // Set defaults for new transaction
      if (categories.length > 0) {
        setCategoryId(categories[0].id);
      }
      setAmount('');
      setDate(new Date().toISOString().split('T')[0]);
      setDescription('');
      setStatus('Completed');
    }
  }, [transactionToEdit, isOpen, categories]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      alert("Please enter a valid amount greater than 0");
      return;
    }
    if (!categoryId) {
      alert("Please select a category");
      return;
    }

    onSave({
      category_id: categoryId,
      amount: parsedAmount,
      date,
      description,
      status
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div 
        className="glass-card w-full max-w-md rounded-2xl border border-white/10 overflow-hidden shadow-2xl relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-white/5 bg-black/20">
          <h3 className="font-bold text-base tracking-tight text-slate-100">
            {transactionToEdit ? "Modify Payment" : "Record New Payment"}
          </h3>
          <button 
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-all"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Category Select */}
          <div>
            <label className="block text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">
              Expense Category
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(Number(e.target.value))}
              className="glass-input px-3 py-2 w-full rounded-xl text-xs"
              required
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Amount input */}
          <div>
            <label className="block text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">
              Amount (USD)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="glass-input px-3 py-2 w-full rounded-xl text-xs"
              required
            />
          </div>

          {/* Date Picker */}
          <div>
            <label className="block text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">
              Transaction Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="glass-input px-3 py-2 w-full rounded-xl text-xs"
              required
            />
          </div>

          {/* Status Dropdown */}
          <div>
            <label className="block text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">
              Payment Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as any)}
              className="glass-input px-3 py-2 w-full rounded-xl text-xs"
            >
              <option value="Completed">Completed</option>
              <option value="Pending">Pending</option>
              <option value="Failed">Failed</option>
            </select>
          </div>

          {/* Description input */}
          <div>
            <label className="block text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">
              Description
            </label>
            <textarea
              placeholder="Provide a brief description of the payment..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="glass-input px-3 py-2 w-full rounded-xl text-xs h-20 resize-none"
            />
          </div>

          {/* Action buttons */}
          <div className="flex gap-3 justify-end pt-4 border-t border-white/5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-white/10 hover:bg-white/5 transition-all text-xs font-semibold text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:shadow-lg hover:shadow-indigo-500/20 hover:brightness-110 transition-all text-xs font-bold text-white"
            >
              {transactionToEdit ? "Save Changes" : "Record Transaction"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
