import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';
import { Plus, FileText, Download, Send, Check, X, Clock, ArrowRight } from 'lucide-react';
import { format } from 'date-fns';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import { QuotationForm } from '../components/QuotationForm';

interface Quotation {
  id: string;
  quote_number: string;
  quote_date: string;
  valid_until: string | null;
  status: 'DRAFT' | 'SENT' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';
  total: number;
  customer: {
    name: string;
    company: string;
  };
}

export const Quotations: React.FC = () => {
  const { user } = useAuth();
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('ALL');
  const [showForm, setShowForm] = useState(false);
  const [converting, setConverting] = useState(false);

  useEffect(() => {
    loadQuotations();
  }, [user?.team_id]);

  const convertToSalesOrder = async (quote: any) => {
    if (!user?.team_id || converting) return;

    if (!confirm(`Convert quotation ${quote.quote_number} to a Sales Order?`)) return;

    setConverting(true);
    try {
      const { data: items } = await supabase
        .from('quotation_items')
        .select('*')
        .eq('quotation_id', quote.id)
        .order('sort_order');

      const { data: settings } = await supabase
        .from('accounting_settings')
        .select('so_prefix')
        .eq('team_id', user.team_id)
        .maybeSingle();

      const prefix = settings?.so_prefix || 'SO-';

      const { data: lastSO } = await supabase
        .from('sales_orders')
        .select('so_number')
        .eq('team_id', user.team_id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      let nextNumber = 1;
      if (lastSO?.so_number) {
        const match = lastSO.so_number.match(/\d+$/);
        if (match) nextNumber = parseInt(match[0]) + 1;
      }
      const soNumber = `${prefix}${nextNumber.toString().padStart(4, '0')}`;

      const { data: salesOrder, error: soError } = await supabase
        .from('sales_orders')
        .insert({
          team_id: user.team_id,
          customer_id: quote.customer_id,
          quotation_id: quote.id,
          so_number: soNumber,
          so_date: new Date().toISOString().split('T')[0],
          status: 'CONFIRMED',
          subtotal: quote.subtotal,
          tax_total: quote.tax_total,
          total: quote.total,
          notes: quote.notes,
          terms: quote.terms,
          created_by: user.id
        })
        .select()
        .single();

      if (soError) throw soError;

      if (items && items.length > 0 && salesOrder) {
        const soItems = items.map(item => ({
          sales_order_id: salesOrder.id,
          description: item.description,
          quantity: item.quantity,
          unit_price: item.unit_price,
          tax_rate_id: item.tax_rate_id,
          tax_rate: item.tax_rate,
          line_total: item.line_total,
          sort_order: item.sort_order
        }));

        await supabase
          .from('sales_order_items')
          .insert(soItems);
      }

      alert(`Successfully converted to Sales Order ${soNumber}!`);
      loadQuotations();
    } catch (error) {
      console.error('Error converting to sales order:', error);
      alert('Failed to convert quotation to sales order');
    } finally {
      setConverting(false);
    }
  };

  const loadQuotations = async () => {
    if (!user?.team_id) return;

    const { data, error } = await supabase
      .from('quotations')
      .select(`
        id,
        quote_number,
        quote_date,
        valid_until,
        status,
        total,
        subtotal,
        tax_total,
        customer_id,
        notes,
        terms,
        customer:customers(name, company)
      `)
      .eq('team_id', user.team_id)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setQuotations(data as any);
    }
    setLoading(false);
  };

  const filteredQuotations = quotations.filter(q =>
    filter === 'ALL' || q.status === filter
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'DRAFT': return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';
      case 'SENT': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300';
      case 'ACCEPTED': return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300';
      case 'DECLINED': return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300';
      case 'EXPIRED': return 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'ACCEPTED': return <Check size={14} />;
      case 'DECLINED': return <X size={14} />;
      case 'SENT': return <Send size={14} />;
      case 'EXPIRED': return <Clock size={14} />;
      default: return <FileText size={14} />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-500 dark:text-gray-400">Loading...</div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 px-2 sm:px-0 pb-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Quotations</h1>
          <p className="text-sm sm:text-base text-gray-500 dark:text-gray-400 mt-1">Manage customer quotes and estimates</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl flex items-center gap-2 transition-colors min-h-[44px] whitespace-nowrap"
        >
          <Plus size={20} />
          <span>New Quotation</span>
        </button>
      </div>

      <div className="flex gap-2 flex-wrap overflow-x-auto no-scrollbar pb-2">
        {['ALL', 'DRAFT', 'SENT', 'ACCEPTED', 'DECLINED', 'EXPIRED'].map(status => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={clsx(
              'px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap min-h-[44px]',
              filter === status
                ? 'bg-blue-600 text-white'
                : 'bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700'
            )}
          >
            {status}
          </button>
        ))}
      </div>

      <div className="glass-card rounded-2xl overflow-hidden">
        {filteredQuotations.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">No quotations yet</h3>
            <p className="text-gray-500 dark:text-gray-400">Create your first quotation to get started</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-slate-800/50 border-b border-gray-200 dark:border-white/10">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">Quote #</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">Customer</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">Valid Until</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">Total</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-white/10">
                {filteredQuotations.map(quote => (
                  <motion.tr
                    key={quote.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="px-6 py-4 text-sm font-medium text-gray-900 dark:text-white">{quote.quote_number}</td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900 dark:text-white">{quote.customer?.company || quote.customer?.name}</div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">{quote.customer?.name}</div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">
                      {format(new Date(quote.quote_date), 'MMM dd, yyyy')}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">
                      {quote.valid_until ? format(new Date(quote.valid_until), 'MMM dd, yyyy') : '-'}
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-gray-900 dark:text-white">
                      €{quote.total.toFixed(2)}
                    </td>
                    <td className="px-6 py-4">
                      <span className={clsx('inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium', getStatusColor(quote.status))}>
                        {getStatusIcon(quote.status)}
                        {quote.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button className="text-blue-600 hover:text-blue-700 dark:text-blue-400 p-2 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors">
                          <Download size={18} />
                        </button>
                        {quote.status === 'ACCEPTED' && (
                          <button
                            onClick={() => convertToSalesOrder(quote)}
                            className="text-green-600 hover:text-green-700 dark:text-green-400 px-3 py-1.5 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg transition-colors text-xs font-medium flex items-center gap-1"
                          >
                            Convert to SO
                            <ArrowRight size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <QuotationForm
          onClose={() => setShowForm(false)}
          onSuccess={loadQuotations}
        />
      )}
    </div>
  );
};
