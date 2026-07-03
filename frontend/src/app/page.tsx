"use client";

import React, { useState, useEffect } from 'react';
import { Sparkles, Activity, ShieldAlert, Cpu } from 'lucide-react';
import SummaryStats from '../components/SummaryStats';
import DashboardCharts from '../components/DashboardCharts';
import PaymentList from '../components/PaymentList';
import ChatInterface from '../components/ChatInterface';
import AddPaymentModal from '../components/AddPaymentModal';
import { Transaction, Category, DashboardStats, AIQueryResponse } from '../types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export default function Dashboard() {
  // Application Data States
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  
  // Filter States
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchText, setSearchText] = useState<string>('');
  
  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  
  // Connection / Loading Status States
  const [isBackendConnected, setIsBackendConnected] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Initial fetches
  useEffect(() => {
    async function initData() {
      setIsLoading(true);
      try {
        await Promise.all([
          fetchStats(),
          fetchCategories(),
          fetchTransactions()
        ]);
        setIsBackendConnected(true);
      } catch (err) {
        console.error("Connection to backend failed:", err);
        setIsBackendConnected(false);
      } finally {
        setIsLoading(false);
      }
    }
    initData();
  }, []);

  // Sync transactions whenever filter category is changed
  useEffect(() => {
    fetchTransactions();
  }, [selectedCategory]);

  const fetchStats = async () => {
    const res = await fetch(`${API_URL}/api/dashboard/stats`);
    if (!res.ok) throw new Error("Failed to fetch dashboard stats");
    const data = await res.json();
    setStats(data);
  };

  const fetchCategories = async () => {
    const res = await fetch(`${API_URL}/api/categories`);
    if (!res.ok) throw new Error("Failed to fetch categories");
    const data = await res.json();
    setCategories(data);
  };

  const fetchTransactions = async () => {
    let url = `${API_URL}/api/transactions?limit=100`;
    
    // Resolve category id if category is filtered
    if (selectedCategory !== 'all') {
      const catObj = categories.find(c => c.name === selectedCategory);
      if (catObj) {
        url += `&category_id=${catObj.id}`;
      }
    }

    const res = await fetch(url);
    if (!res.ok) throw new Error("Failed to fetch transactions");
    const data = await res.json();
    setTransactions(data);
  };

  // CREATE or UPDATE Transaction
  const handleSavePayment = async (paymentData: {
    category_id: number;
    amount: number;
    date: string;
    description: string;
    status: 'Completed' | 'Pending' | 'Failed';
  }) => {
    try {
      if (editingTransaction) {
        // UPDATE PUT Request
        const res = await fetch(`${API_URL}/api/transactions/${editingTransaction.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(paymentData),
        });
        if (!res.ok) throw new Error("Failed to update transaction");
      } else {
        // CREATE POST Request
        const res = await fetch(`${API_URL}/api/transactions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(paymentData),
        });
        if (!res.ok) throw new Error("Failed to create transaction");
      }

      // Close modal and refresh UI state
      setIsModalOpen(false);
      setEditingTransaction(null);
      await Promise.all([fetchStats(), fetchTransactions()]);
    } catch (err) {
      console.error(err);
      alert("Error saving transaction data. Please verify inputs.");
    }
  };

  // DELETE Transaction
  const handleDeletePayment = async (id: number) => {
    if (!confirm("Are you sure you want to delete this payment record?")) return;
    
    try {
      const res = await fetch(`${API_URL}/api/transactions/${id}`, {
        method: 'DELETE'
      });
      if (!res.ok) throw new Error("Failed to delete transaction");
      
      await Promise.all([fetchStats(), fetchTransactions()]);
    } catch (err) {
      console.error(err);
      alert("Error deleting transaction.");
    }
  };

  // PDF or CSV report triggering and download
  const handleExport = async (format: 'pdf' | 'csv') => {
    try {
      // Trigger Claude backend generation
      const res = await fetch(`${API_URL}/api/ai/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: `generate a ${format} report for all data` })
      });
      
      if (!res.ok) throw new Error("Report generation failed");
      const data: AIQueryResponse = await res.json();
      
      // Look for the report URL in the tool call outputs or mock outputs
      const toolCall = data.tool_calls.find(tc => tc.name === 'generate_report');
      if (toolCall) {
        // Trigger file download in browser
        const period = toolCall.arguments.period || 'all';
        const timestamp = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
        
        // Find filename or generate it. We know backend returns standard URLs
        // Let's redirect browser to direct download route
        // If we are mock mode, data response might have link markdown
        const fileMatch = data.response.match(/\[([^\]]+)\]\(\/api\/reports\/download\/([^)]+)\)/);
        if (fileMatch && fileMatch[2]) {
          window.open(`${API_URL}/api/reports/download/${fileMatch[2]}`, '_blank');
        } else {
          // Fallback guess filename schema
          // Retrieve lists of reports if possible or alert user.
          // Since the endpoint handles download directly, if we have tool call we can inspect response or just download
          // Let's parse JSON response message or prompt user
          const downloadUrlMatch = data.response.match(/\/api\/reports\/download\/[a-zA-Z0-9_\.]+/);
          if (downloadUrlMatch) {
             window.open(`${API_URL}${downloadUrlMatch[0]}`, '_blank');
          } else {
             alert("Report generated successfully! AI response:\n\n" + data.response);
          }
        }
      } else {
         alert("Report generated! " + data.response);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to export report.");
    }
  };

  // AI Copilot Messenger
  const handleSendChatMessage = async (message: string): Promise<AIQueryResponse> => {
    const res = await fetch(`${API_URL}/api/ai/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: message })
    });
    if (!res.ok) throw new Error("AI query failed");
    
    // Refresh stats/transactions in case the AI added a transaction or triggered database mutations
    await Promise.all([fetchStats(), fetchTransactions()]);
    
    return await res.json();
  };

  // Filter transactions in memory for search query
  const filteredTransactions = transactions.filter(tx => {
    if (!searchText) return true;
    return tx.description?.toLowerCase().includes(searchText.toLowerCase()) || 
           tx.category?.name.toLowerCase().includes(searchText.toLowerCase());
  });

  return (
    <div className="min-h-screen pb-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col gap-6">
      {/* Dashboard Top Header Navigation */}
      <header className="py-6 flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-white/5 gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 shadow-lg shadow-indigo-500/20 text-white">
            <Cpu size={24} className="animate-spin [animation-duration:8s]" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 via-indigo-200 to-violet-300 bg-clip-text text-transparent">
              AI Payment Tracker
            </h1>
            <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Enterprise Expense Intelligence Hub</p>
          </div>
        </div>

        {/* Backend Connectivity Status Badge */}
        <div className="flex items-center gap-2">
          {isBackendConnected ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-bold text-emerald-400">
              <Activity size={10} className="animate-pulse" />
              Live Server Connected
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-[10px] font-bold text-rose-400">
              <ShieldAlert size={10} />
              Backend Server Offline
            </span>
          )}
        </div>
      </header>

      {isLoading ? (
        <div className="flex-1 flex flex-col items-center justify-center py-32 gap-3 text-slate-400">
          <div className="w-8 h-8 rounded-full border-2 border-indigo-500/20 border-t-indigo-500 animate-spin" />
          <p className="text-xs font-semibold tracking-wider uppercase animate-pulse">Assembling Dashboard Metrics...</p>
        </div>
      ) : (
        <>
          {/* 1. Summary Cards row */}
          <SummaryStats stats={stats} />

          {/* 2. Middle Row: Charts + AI Assistant Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-6">
              <DashboardCharts stats={stats} />
            </div>
            <div>
              <ChatInterface onSendMessage={onSendChatMessage} />
            </div>
          </div>

          {/* 3. Bottom Row: Payments Table */}
          <PaymentList
            transactions={filteredTransactions}
            categories={categories}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            searchText={searchText}
            setSearchText={setSearchText}
            onAddClick={() => {
              setEditingTransaction(null);
              setIsModalOpen(true);
            }}
            onEditClick={(tx) => {
              setEditingTransaction(tx);
              setIsModalOpen(true);
            }}
            onDeleteClick={handleDeletePayment}
            onExport={handleExport}
          />
        </>
      )}

      {/* 4. CRUD Entry Dialog */}
      <AddPaymentModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTransaction(null);
        }}
        onSave={handleSavePayment}
        categories={categories}
        transactionToEdit={editingTransaction}
      />
    </div>
  );
}
