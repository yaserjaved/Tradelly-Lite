import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';
import { Plus, ShoppingCart, Download, Package, Truck, CheckCircle, XCircle, ArrowRight } from 'lucide-react';
import { format } from 'date-fns';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import { SalesOrderForm } from '../components/SalesOrderForm';

interface SalesOrder {
  id: string;
  so_number: string;
  so_date: string;
  delivery_date: string | null;
  status: 'DRAFT' | 'CONFIRMED' | 'IN_PROGRESS' | 'DELIVERED' | 'CANCELLED';
  total: number;
  customer: {
    name: string;
    company: string;
  };
}

export const SalesOrders: React.FC = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('ALL');
  const [showForm, setShowForm] = useState(false);
  const [converting, setConverting] = useState(false);

  useEffect(() => {
    loadOrders();
  }, [user?.team_id]);

  const convertToInvoice = async (order: any) => {
    if (!user?.team_id || converting) return;

    if (!confirm(`Convert sales order ${order.so_number} to an Invoice?`)) return;

    setConverting(true);
    try {
      const { data: items } = await supabase
        .from('sales_order_items')
        .select('*')
        .eq('sales_order_id', order.id)
        .order('sort_order');

      const { data: settings } = await supabase
        .from('accounting_settings')
        .select('invoice_prefix')
        .eq('team_id', user.team_id)
        .maybeSingle();

      const prefix = settings?.invoice_prefix || 'INV-';

      const { data: lastInvoice } = await supabase
        .from('invoices')
        .select('invoice_number')
        .eq('team_id', user.team_id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      let nextNumber = 1;
      if (lastInvoice?.invoice_number) {
        const match = lastInvoice.invoice_number.match(/\d+$/);
        if (match) nextNumber = parseInt(match[0]) + 1;
      }
      const invoiceNumber = `${prefix}${nextNumber.toString().padStart(4, '0')}`;

      const invoiceDate = new Date();
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 30);

      const { data: invoice, error: invError } = await supabase
        .from('invoices')
        .insert({
          team_id: user.team_id,
          customer_id: order.customer_id,
          sales_order_id: order.id,
          quotation_id: order.quotation_id,
          invoice_number: invoiceNumber,
          invoice_date: invoiceDate.toISOString().split('T')[0],
          due_date: dueDate.toISOString().split('T')[0],
          status: 'DRAFT',
          subtotal: order.subtotal,
          tax_total: order.tax_total,
          total: order.total,
          amount_paid: 0,
          balance_due: order.total,
          notes: order.notes,
          terms: order.terms,
          created_by: user.id
        })
        .select()
        .single();

      if (invError) throw invError;

      if (items && items.length > 0 && invoice) {
        const invoiceItems = items.map(item => ({
          invoice_id: invoice.id,
          description: item.description,
          quantity: item.quantity,
          unit_price: item.unit_price,
          tax_rate_id: item.tax_rate_id,
          tax_rate: item.tax_rate,
          line_total: item.line_total,
          sort_order: item.sort_order
        }));

        await supabase
          .from('invoice_items')
          .insert(invoiceItems);
      }

      alert(`Successfully converted to Invoice ${invoiceNumber}!`);
      loadOrders();
    } catch (error) {
      console.error('Error converting to invoice:', error);
      alert('Failed to convert sales order to invoice');
    } finally {
      setConverting(false);
    }
  };

  const loadOrders = async () => {
    if (!user?.team_id) return;

    const { data, error } = await supabase
      .from('sales_orders')
      .select(`
        id,
        so_number,
        so_date,
        delivery_date,
        status,
        total,
        subtotal,
        tax_total,
        customer_id,
        quotation_id,
        notes,
        terms,
        customer:customers(name, company)
      `)
      .eq('team_id', user.team_id)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setOrders(data as any);
    }
    setLoading(false);
  };

  const filteredOrders = orders.filter(o =>
    filter === 'ALL' || o.status === filter
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'DRAFT': return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';
      case 'CONFIRMED': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300';
      case 'IN_PROGRESS': return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300';
      case 'DELIVERED': return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300';
      case 'CANCELLED': return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'CONFIRMED': return <CheckCircle size={14} />;
      case 'IN_PROGRESS': return <Package size={14} />;
      case 'DELIVERED': return <Truck size={14} />;
      case 'CANCELLED': return <XCircle size={14} />;
      default: return <ShoppingCart size={14} />;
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
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Sales Orders</h1>
          <p className="text-sm sm:text-base text-gray-500 dark:text-gray-400 mt-1">Track and manage customer orders</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl flex items-center gap-2 transition-colors min-h-[44px] whitespace-nowrap"
        >
          <Plus size={20} />
          <span>New Order</span>
        </button>
      </div>

      <div className="flex gap-2 flex-wrap overflow-x-auto no-scrollbar pb-2">
        {['ALL', 'DRAFT', 'CONFIRMED', 'IN_PROGRESS', 'DELIVERED', 'CANCELLED'].map(status => (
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
            {status.replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className="glass-card rounded-2xl overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-12 text-center">
            <ShoppingCart className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">No sales orders yet</h3>
            <p className="text-gray-500 dark:text-gray-400">Create your first sales order to get started</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-slate-800/50 border-b border-gray-200 dark:border-white/10">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">Order #</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">Customer</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">Order Date</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">Delivery Date</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">Total</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-white/10">
                {filteredOrders.map(order => (
                  <motion.tr
                    key={order.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="px-6 py-4 text-sm font-medium text-gray-900 dark:text-white">{order.so_number}</td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900 dark:text-white">{order.customer?.company || order.customer?.name}</div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">{order.customer?.name}</div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">
                      {format(new Date(order.so_date), 'MMM dd, yyyy')}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">
                      {order.delivery_date ? format(new Date(order.delivery_date), 'MMM dd, yyyy') : '-'}
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-gray-900 dark:text-white">
                      €{order.total.toFixed(2)}
                    </td>
                    <td className="px-6 py-4">
                      <span className={clsx('inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium', getStatusColor(order.status))}>
                        {getStatusIcon(order.status)}
                        {order.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button className="text-blue-600 hover:text-blue-700 dark:text-blue-400 p-2 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors">
                          <Download size={18} />
                        </button>
                        {['CONFIRMED', 'IN_PROGRESS', 'DELIVERED'].includes(order.status) && (
                          <button
                            onClick={() => convertToInvoice(order)}
                            className="text-green-600 hover:text-green-700 dark:text-green-400 px-3 py-1.5 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg transition-colors text-xs font-medium flex items-center gap-1"
                          >
                            Convert to Invoice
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
        <SalesOrderForm
          onClose={() => setShowForm(false)}
          onSuccess={loadOrders}
        />
      )}
    </div>
  );
};
