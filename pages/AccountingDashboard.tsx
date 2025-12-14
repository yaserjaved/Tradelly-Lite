import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  DollarSign, TrendingUp, TrendingDown, FileText, Users,
  Calendar, Filter, Download, Eye, ChevronDown
} from 'lucide-react';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { format, startOfMonth, endOfMonth, subMonths, parseISO } from 'date-fns';
import { motion } from 'framer-motion';
import clsx from 'clsx';

interface Stats {
  totalRevenue: number;
  totalInvoiced: number;
  totalPaid: number;
  totalOutstanding: number;
  overdueAmount: number;
  quotationsCount: number;
  quotationsValue: number;
  salesOrdersCount: number;
  salesOrdersValue: number;
  invoicesCount: number;
  customersCount: number;
}

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

export const AccountingDashboard: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats>({
    totalRevenue: 0,
    totalInvoiced: 0,
    totalPaid: 0,
    totalOutstanding: 0,
    overdueAmount: 0,
    quotationsCount: 0,
    quotationsValue: 0,
    salesOrdersCount: 0,
    salesOrdersValue: 0,
    invoicesCount: 0,
    customersCount: 0
  });

  const [invoices, setInvoices] = useState<any[]>([]);
  const [quotations, setQuotations] = useState<any[]>([]);
  const [salesOrders, setSalesOrders] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);

  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d' | 'year' | 'all'>('30d');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'outstanding' | 'overdue'>('all');
  const [customerFilter, setCustomerFilter] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    if (!user?.team_id) return;
    loadData();
  }, [user?.team_id, dateRange, statusFilter, customerFilter]);

  const loadData = async () => {
    if (!user?.team_id) return;

    const [invoicesData, quotationsData, salesOrdersData, customersData] = await Promise.all([
      fetchInvoices(),
      fetchQuotations(),
      fetchSalesOrders(),
      api.getCustomers(user.team_id)
    ]);

    setInvoices(invoicesData);
    setQuotations(quotationsData);
    setSalesOrders(salesOrdersData);
    setCustomers(customersData);

    calculateStats(invoicesData, quotationsData, salesOrdersData, customersData);
  };

  const fetchInvoices = async () => {
    if (!user?.team_id) return [];
    const { data } = await api.supabase
      .from('invoices')
      .select('*')
      .eq('team_id', user.team_id)
      .order('invoice_date', { ascending: false });
    return data || [];
  };

  const fetchQuotations = async () => {
    if (!user?.team_id) return [];
    const { data } = await api.supabase
      .from('quotations')
      .select('*')
      .eq('team_id', user.team_id)
      .order('quote_date', { ascending: false });
    return data || [];
  };

  const fetchSalesOrders = async () => {
    if (!user?.team_id) return [];
    const { data } = await api.supabase
      .from('sales_orders')
      .select('*')
      .eq('team_id', user.team_id)
      .order('so_date', { ascending: false });
    return data || [];
  };

  const calculateStats = (invoicesData: any[], quotationsData: any[], salesOrdersData: any[], customersData: any[]) => {
    const now = new Date();
    const filteredInvoices = filterByDateRange(invoicesData);

    const totalInvoiced = filteredInvoices.reduce((sum, inv) => sum + (inv.total || 0), 0);
    const totalPaid = filteredInvoices.filter(inv => inv.status === 'PAID').reduce((sum, inv) => sum + (inv.total || 0), 0);
    const totalOutstanding = filteredInvoices.filter(inv => ['SENT', 'OVERDUE'].includes(inv.status)).reduce((sum, inv) => sum + (inv.balance_due || 0), 0);
    const overdueAmount = filteredInvoices.filter(inv => inv.status === 'OVERDUE').reduce((sum, inv) => sum + (inv.balance_due || 0), 0);

    const filteredQuotations = filterByDateRange(quotationsData, 'quote_date');
    const filteredSalesOrders = filterByDateRange(salesOrdersData, 'so_date');

    setStats({
      totalRevenue: totalPaid,
      totalInvoiced,
      totalPaid,
      totalOutstanding,
      overdueAmount,
      quotationsCount: filteredQuotations.length,
      quotationsValue: filteredQuotations.reduce((sum, q) => sum + (q.total || 0), 0),
      salesOrdersCount: filteredSalesOrders.length,
      salesOrdersValue: filteredSalesOrders.reduce((sum, so) => sum + (so.total || 0), 0),
      invoicesCount: filteredInvoices.length,
      customersCount: customersData.length
    });
  };

  const filterByDateRange = (items: any[], dateField: string = 'invoice_date') => {
    if (dateRange === 'all') return items;

    const now = new Date();
    let startDate: Date;

    switch (dateRange) {
      case '7d':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '90d':
        startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
      case 'year':
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
      default:
        return items;
    }

    return items.filter(item => {
      const itemDate = new Date(item[dateField]);
      return itemDate >= startDate && itemDate <= now;
    });
  };

  const getRevenueChartData = () => {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const date = subMonths(new Date(), i);
      const monthStart = startOfMonth(date);
      const monthEnd = endOfMonth(date);

      const monthInvoices = invoices.filter(inv => {
        const invDate = parseISO(inv.invoice_date);
        return invDate >= monthStart && invDate <= monthEnd && inv.status === 'PAID';
      });

      months.push({
        month: format(date, 'MMM yy'),
        revenue: monthInvoices.reduce((sum, inv) => sum + (inv.total || 0), 0),
        invoices: monthInvoices.length
      });
    }
    return months;
  };

  const getInvoiceStatusData = () => {
    const statuses = ['DRAFT', 'SENT', 'PAID', 'OVERDUE', 'CANCELLED'];
    return statuses.map(status => ({
      name: status.charAt(0) + status.slice(1).toLowerCase(),
      value: invoices.filter(inv => inv.status === status).length
    })).filter(item => item.value > 0);
  };

  const getTopCustomersData = () => {
    const customerRevenue: Record<string, number> = {};

    invoices.forEach(inv => {
      if (inv.status === 'PAID' && inv.customer_id) {
        customerRevenue[inv.customer_id] = (customerRevenue[inv.customer_id] || 0) + (inv.total || 0);
      }
    });

    return Object.entries(customerRevenue)
      .map(([customerId, revenue]) => {
        const customer = customers.find(c => c.id === customerId);
        return {
          name: customer?.name || 'Unknown',
          revenue
        };
      })
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  };

  const getQuotationConversionData = () => {
    const total = quotations.length;
    const accepted = quotations.filter(q => q.status === 'ACCEPTED').length;
    const declined = quotations.filter(q => q.status === 'DECLINED').length;
    const pending = quotations.filter(q => ['DRAFT', 'SENT'].includes(q.status)).length;
    const expired = quotations.filter(q => q.status === 'EXPIRED').length;

    return [
      { name: 'Accepted', value: accepted },
      { name: 'Declined', value: declined },
      { name: 'Pending', value: pending },
      { name: 'Expired', value: expired }
    ].filter(item => item.value > 0);
  };

  const StatCard = ({ title, value, icon: Icon, trend, trendValue, color }: any) => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card p-6 rounded-2xl"
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">{title}</p>
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            {typeof value === 'number' ? `€${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : value}
          </h3>
          {trend && (
            <div className={clsx('flex items-center gap-1 text-sm', trend === 'up' ? 'text-green-600' : 'text-red-600')}>
              {trend === 'up' ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
              <span>{trendValue}</span>
            </div>
          )}
        </div>
        <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', color)}>
          <Icon size={24} className="text-white" />
        </div>
      </div>
    </motion.div>
  );

  return (
    <div className="space-y-4 sm:space-y-6 px-2 sm:px-0 pb-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Accounting Dashboard</h1>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mt-1">Financial overview and analytics</p>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={clsx(
              'flex-1 sm:flex-initial px-3 sm:px-4 py-2 rounded-xl flex items-center justify-center gap-2 transition-colors min-h-[44px]',
              showFilters
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300'
            )}
          >
            <Filter size={18} />
            <span className="text-sm sm:text-base">Filters</span>
          </button>
          <button className="flex-1 sm:flex-initial px-3 sm:px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl flex items-center justify-center gap-2 transition-colors min-h-[44px]">
            <Download size={18} />
            <span className="text-sm sm:text-base">Export</span>
          </button>
        </div>
      </div>

      {showFilters && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="glass-card p-6 rounded-2xl"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">Date Range</label>
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as any)}
                className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-gray-300 dark:border-white/10 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="90d">Last 90 days</option>
                <option value="year">This year</option>
                <option value="all">All time</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-gray-300 dark:border-white/10 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="all">All statuses</option>
                <option value="paid">Paid</option>
                <option value="outstanding">Outstanding</option>
                <option value="overdue">Overdue</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">Customer</label>
              <select
                value={customerFilter}
                onChange={(e) => setCustomerFilter(e.target.value)}
                className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-gray-300 dark:border-white/10 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="all">All customers</option>
                {customers.map(customer => (
                  <option key={customer.id} value={customer.id}>{customer.name}</option>
                ))}
              </select>
            </div>
          </div>
        </motion.div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Revenue"
          value={stats.totalPaid}
          icon={DollarSign}
          color="bg-gradient-to-br from-green-500 to-emerald-600"
          trend="up"
          trendValue="+12.5%"
        />
        <StatCard
          title="Outstanding"
          value={stats.totalOutstanding}
          icon={FileText}
          color="bg-gradient-to-br from-blue-500 to-cyan-600"
        />
        <StatCard
          title="Overdue"
          value={stats.overdueAmount}
          icon={TrendingDown}
          color="bg-gradient-to-br from-red-500 to-pink-600"
        />
        <StatCard
          title="Invoices"
          value={stats.invoicesCount}
          icon={FileText}
          color="bg-gradient-to-br from-purple-500 to-indigo-600"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6 rounded-2xl">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">Revenue Trend</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={getRevenueChartData()}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.1} />
              <XAxis dataKey="month" stroke="#9CA3AF" />
              <YAxis stroke="#9CA3AF" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1F2937',
                  border: 'none',
                  borderRadius: '0.5rem',
                  color: '#fff'
                }}
              />
              <Legend />
              <Line type="monotone" dataKey="revenue" stroke="#3B82F6" strokeWidth={3} name="Revenue (€)" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card p-6 rounded-2xl">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">Invoice Status Distribution</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={getInvoiceStatusData()}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={100}
                fill="#8884d8"
                dataKey="value"
              >
                {getInvoiceStatusData().map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6 rounded-2xl">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">Top 5 Customers by Revenue</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={getTopCustomersData()} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.1} />
              <XAxis type="number" stroke="#9CA3AF" />
              <YAxis dataKey="name" type="category" stroke="#9CA3AF" width={100} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1F2937',
                  border: 'none',
                  borderRadius: '0.5rem',
                  color: '#fff'
                }}
              />
              <Bar dataKey="revenue" fill="#10B981" name="Revenue (€)" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card p-6 rounded-2xl">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">Quotation Conversion</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={getQuotationConversionData()}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={100}
                fill="#8884d8"
                dataKey="value"
              >
                {getQuotationConversionData().map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-card p-6 rounded-2xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">Quotations</h3>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center">
              <FileText size={20} className="text-white" />
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-400">Total</span>
              <span className="font-bold text-gray-900 dark:text-white">{stats.quotationsCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-400">Value</span>
              <span className="font-bold text-gray-900 dark:text-white">
                €{stats.quotationsValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>

        <div className="glass-card p-6 rounded-2xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">Sales Orders</h3>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center">
              <FileText size={20} className="text-white" />
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-400">Total</span>
              <span className="font-bold text-gray-900 dark:text-white">{stats.salesOrdersCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-400">Value</span>
              <span className="font-bold text-gray-900 dark:text-white">
                €{stats.salesOrdersValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>

        <div className="glass-card p-6 rounded-2xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">Customers</h3>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center">
              <Users size={20} className="text-white" />
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-400">Active</span>
              <span className="font-bold text-gray-900 dark:text-white">{stats.customersCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-400">Avg. Value</span>
              <span className="font-bold text-gray-900 dark:text-white">
                €{stats.customersCount > 0 ? (stats.totalRevenue / stats.customersCount).toLocaleString('en-US', { minimumFractionDigits: 2 }) : '0.00'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
