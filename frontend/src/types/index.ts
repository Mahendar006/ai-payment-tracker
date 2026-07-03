export interface Category {
  id: number;
  name: string;
  description?: string;
}

export interface Transaction {
  id: number;
  category_id: number;
  category?: Category;
  amount: number;
  currency: string;
  date: string; // YYYY-MM-DD
  description?: string;
  status: 'Pending' | 'Completed' | 'Failed';
}

export interface CategoryBreakdown {
  category: string;
  total: number;
  percentage: number;
}

export interface MonthlyTrend {
  month: string;
  total: number;
}

export interface DashboardStats {
  total_spend: number;
  categories_count: number;
  transactions_count: number;
  category_breakdown: CategoryBreakdown[];
  trends: MonthlyTrend[];
  recent_transactions: Transaction[];
}

export interface AIQueryResponse {
  query: string;
  response: string;
  tool_calls: {
    name: string;
    arguments: Record<string, any>;
  }[];
}
