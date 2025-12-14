import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';
import { Save, Building2, Hash, Percent, FileText, Upload, Edit2, Trash2, Plus, Image, ToggleLeft, ToggleRight, ShoppingCart, Receipt, Settings } from 'lucide-react';
import clsx from 'clsx';

interface AccountingSettings {
  logo_url: string;
  business_name: string;
  business_address: string;
  business_phone: string;
  business_email: string;
  business_website: string;
  tax_number: string;
  default_currency: string;
  invoice_prefix: string;
  quote_prefix: string;
  so_prefix: string;
  invoice_notes: string;
  modules_enabled: {
    quotations: boolean;
    sales_orders: boolean;
    invoices: boolean;
  };
}

interface TaxRate {
  id: string;
  name: string;
  rate: number;
  is_default: boolean;
}

const CURRENCIES = [
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'CHF', symbol: 'Fr', name: 'Swiss Franc' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
];

export const AccountingSettings: React.FC = () => {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [settings, setSettings] = useState<AccountingSettings>({
    logo_url: '',
    business_name: '',
    business_address: '',
    business_phone: '',
    business_email: '',
    business_website: '',
    tax_number: '',
    default_currency: 'EUR',
    invoice_prefix: 'INV-',
    quote_prefix: 'QT-',
    so_prefix: 'SO-',
    invoice_notes: '',
    modules_enabled: {
      quotations: true,
      sales_orders: true,
      invoices: true
    }
  });
  const [taxRates, setTaxRates] = useState<TaxRate[]>([]);
  const [editingTaxRate, setEditingTaxRate] = useState<TaxRate | null>(null);
  const [newTaxRate, setNewTaxRate] = useState({ name: '', rate: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    loadSettings();
    loadTaxRates();
  }, [user?.team_id]);

  const loadSettings = async () => {
    if (!user?.team_id) return;

    const { data } = await supabase
      .from('accounting_settings')
      .select('*')
      .eq('team_id', user.team_id)
      .maybeSingle();

    if (data) {
      setSettings(data);
    }
    setLoading(false);
  };

  const loadTaxRates = async () => {
    if (!user?.team_id) return;

    const { data } = await supabase
      .from('tax_rates')
      .select('*')
      .eq('team_id', user.team_id)
      .order('name');

    if (data) {
      setTaxRates(data);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.team_id) return;

    setUploadingLogo(true);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.team_id}-logo-${Date.now()}.${fileExt}`;
      const filePath = `logos/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('accounting')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('accounting')
        .getPublicUrl(filePath);

      setSettings({ ...settings, logo_url: publicUrl });
    } catch (error) {
      console.error('Error uploading logo:', error);
      alert('Failed to upload logo');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async () => {
    if (!user?.team_id) return;
    setSaving(true);

    try {
      const { data: existing } = await supabase
        .from('accounting_settings')
        .select('id')
        .eq('team_id', user.team_id)
        .maybeSingle();

      if (existing) {
        await supabase
          .from('accounting_settings')
          .update({ ...settings, updated_at: new Date().toISOString() })
          .eq('team_id', user.team_id);
      } else {
        await supabase
          .from('accounting_settings')
          .insert({ ...settings, team_id: user.team_id });
      }

      alert('Settings saved successfully!');
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleAddTaxRate = async () => {
    if (!user?.team_id || !newTaxRate.name || newTaxRate.rate <= 0) return;

    await supabase
      .from('tax_rates')
      .insert({
        team_id: user.team_id,
        name: newTaxRate.name,
        rate: newTaxRate.rate / 100,
        is_default: false,
      });

    setNewTaxRate({ name: '', rate: 0 });
    loadTaxRates();
  };

  const handleUpdateTaxRate = async (taxRate: TaxRate) => {
    await supabase
      .from('tax_rates')
      .update({
        name: taxRate.name,
        rate: taxRate.rate,
        is_default: taxRate.is_default
      })
      .eq('id', taxRate.id);

    setEditingTaxRate(null);
    loadTaxRates();
  };

  const handleDeleteTaxRate = async (id: string) => {
    if (!confirm('Are you sure you want to delete this tax rate?')) return;

    await supabase
      .from('tax_rates')
      .delete()
      .eq('id', id);

    loadTaxRates();
  };

  const handleSetDefaultTaxRate = async (id: string) => {
    if (!user?.team_id) return;

    await supabase
      .from('tax_rates')
      .update({ is_default: false })
      .eq('team_id', user.team_id);

    await supabase
      .from('tax_rates')
      .update({ is_default: true })
      .eq('id', id);

    loadTaxRates();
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
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Accounting Settings</h1>
          <p className="text-sm sm:text-base text-gray-500 dark:text-gray-400 mt-1">Configure your business and accounting preferences</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-xl flex items-center gap-2 transition-colors min-h-[44px] w-full sm:w-auto"
        >
          <Save size={20} />
          <span>{saving ? 'Saving...' : 'Save Changes'}</span>
        </button>
      </div>

      <div className="glass-card rounded-2xl p-6">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
          <Settings size={24} className="text-blue-600 dark:text-blue-400" />
          Enabled Modules
        </h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
          Enable or disable accounting modules based on your business needs. Disabled modules will be hidden from navigation.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div
            onClick={() => setSettings({
              ...settings,
              modules_enabled: {
                ...settings.modules_enabled,
                quotations: !settings.modules_enabled.quotations
              }
            })}
            className={clsx(
              'p-4 rounded-xl border-2 cursor-pointer transition-all',
              settings.modules_enabled.quotations
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                : 'border-gray-200 dark:border-white/10 bg-white dark:bg-slate-800'
            )}
          >
            <div className="flex items-center justify-between mb-2">
              <FileText size={24} className={settings.modules_enabled.quotations ? 'text-blue-600' : 'text-gray-400'} />
              {settings.modules_enabled.quotations ? (
                <ToggleRight size={32} className="text-blue-600" />
              ) : (
                <ToggleLeft size={32} className="text-gray-400" />
              )}
            </div>
            <h3 className="font-bold text-gray-900 dark:text-white mb-1">Quotations</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Create and manage customer quotations
            </p>
          </div>

          <div
            onClick={() => setSettings({
              ...settings,
              modules_enabled: {
                ...settings.modules_enabled,
                sales_orders: !settings.modules_enabled.sales_orders
              }
            })}
            className={clsx(
              'p-4 rounded-xl border-2 cursor-pointer transition-all',
              settings.modules_enabled.sales_orders
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                : 'border-gray-200 dark:border-white/10 bg-white dark:bg-slate-800'
            )}
          >
            <div className="flex items-center justify-between mb-2">
              <ShoppingCart size={24} className={settings.modules_enabled.sales_orders ? 'text-blue-600' : 'text-gray-400'} />
              {settings.modules_enabled.sales_orders ? (
                <ToggleRight size={32} className="text-blue-600" />
              ) : (
                <ToggleLeft size={32} className="text-gray-400" />
              )}
            </div>
            <h3 className="font-bold text-gray-900 dark:text-white mb-1">Sales Orders</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Convert quotations to sales orders
            </p>
          </div>

          <div
            onClick={() => setSettings({
              ...settings,
              modules_enabled: {
                ...settings.modules_enabled,
                invoices: !settings.modules_enabled.invoices
              }
            })}
            className={clsx(
              'p-4 rounded-xl border-2 cursor-pointer transition-all',
              settings.modules_enabled.invoices
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                : 'border-gray-200 dark:border-white/10 bg-white dark:bg-slate-800'
            )}
          >
            <div className="flex items-center justify-between mb-2">
              <Receipt size={24} className={settings.modules_enabled.invoices ? 'text-blue-600' : 'text-gray-400'} />
              {settings.modules_enabled.invoices ? (
                <ToggleRight size={32} className="text-blue-600" />
              ) : (
                <ToggleLeft size={32} className="text-gray-400" />
              )}
            </div>
            <h3 className="font-bold text-gray-900 dark:text-white mb-1">Invoices</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Generate and track customer invoices
            </p>
          </div>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-6 space-y-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Image size={24} className="text-blue-600 dark:text-blue-400" />
            Business Logo
          </h2>
          <div className="flex items-center gap-4">
            {settings.logo_url ? (
              <img
                src={settings.logo_url}
                alt="Business Logo"
                className="w-32 h-32 object-contain bg-gray-100 dark:bg-slate-700 rounded-xl border-2 border-gray-200 dark:border-white/10 p-2"
              />
            ) : (
              <div className="w-32 h-32 bg-gray-100 dark:bg-slate-700 rounded-xl border-2 border-dashed border-gray-300 dark:border-white/10 flex items-center justify-center">
                <Upload className="text-gray-400" size={32} />
              </div>
            )}
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingLogo}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg transition-colors"
              >
                {uploadingLogo ? 'Uploading...' : settings.logo_url ? 'Change Logo' : 'Upload Logo'}
              </button>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">Recommended: PNG or JPG, max 2MB</p>
            </div>
          </div>
        </div>

        <div className="border-t border-gray-200 dark:border-white/10 pt-6">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Building2 size={24} className="text-blue-600 dark:text-blue-400" />
            Business Information
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Business Name</label>
              <input
                type="text"
                value={settings.business_name}
                onChange={(e) => setSettings({ ...settings, business_name: e.target.value })}
                className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Tax Number / VAT ID</label>
              <input
                type="text"
                value={settings.tax_number}
                onChange={(e) => setSettings({ ...settings, tax_number: e.target.value })}
                className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Business Address</label>
              <textarea
                value={settings.business_address}
                onChange={(e) => setSettings({ ...settings, business_address: e.target.value })}
                rows={3}
                className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Email</label>
              <input
                type="email"
                value={settings.business_email}
                onChange={(e) => setSettings({ ...settings, business_email: e.target.value })}
                className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Phone</label>
              <input
                type="tel"
                value={settings.business_phone}
                onChange={(e) => setSettings({ ...settings, business_phone: e.target.value })}
                className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Website</label>
              <input
                type="url"
                value={settings.business_website}
                onChange={(e) => setSettings({ ...settings, business_website: e.target.value })}
                className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Default Currency</label>
              <select
                value={settings.default_currency}
                onChange={(e) => setSettings({ ...settings, default_currency: e.target.value })}
                className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
              >
                {CURRENCIES.map(currency => (
                  <option key={currency.code} value={currency.code}>
                    {currency.symbol} {currency.name} ({currency.code})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="border-t border-gray-200 dark:border-white/10 pt-6">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Hash size={24} className="text-blue-600 dark:text-blue-400" />
            Document Numbering
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Invoice Prefix</label>
              <input
                type="text"
                value={settings.invoice_prefix}
                onChange={(e) => setSettings({ ...settings, invoice_prefix: e.target.value })}
                className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Quotation Prefix</label>
              <input
                type="text"
                value={settings.quote_prefix}
                onChange={(e) => setSettings({ ...settings, quote_prefix: e.target.value })}
                className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Sales Order Prefix</label>
              <input
                type="text"
                value={settings.so_prefix}
                onChange={(e) => setSettings({ ...settings, so_prefix: e.target.value })}
                className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-gray-200 dark:border-white/10 pt-6">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <FileText size={24} className="text-blue-600 dark:text-blue-400" />
            Default Invoice Notes
          </h2>
          <textarea
            value={settings.invoice_notes}
            onChange={(e) => setSettings({ ...settings, invoice_notes: e.target.value })}
            rows={4}
            placeholder="Enter default terms and conditions or payment instructions..."
            className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </div>

        <div className="border-t border-gray-200 dark:border-white/10 pt-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Percent size={24} className="text-blue-600 dark:text-blue-400" />
              Tax Rates
            </h2>
          </div>

          <div className="space-y-3">
            {taxRates.map(rate => (
              <div key={rate.id}>
                {editingTaxRate?.id === rate.id ? (
                  <div className="flex items-center gap-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                    <input
                      type="text"
                      value={editingTaxRate.name}
                      onChange={(e) => setEditingTaxRate({ ...editingTaxRate, name: e.target.value })}
                      className="flex-1 px-3 py-2 bg-white dark:bg-slate-700 border border-gray-200 dark:border-white/10 rounded-lg text-sm"
                    />
                    <input
                      type="number"
                      value={(editingTaxRate.rate * 100).toFixed(2)}
                      onChange={(e) => setEditingTaxRate({ ...editingTaxRate, rate: parseFloat(e.target.value) / 100 })}
                      step="0.01"
                      className="w-24 px-3 py-2 bg-white dark:bg-slate-700 border border-gray-200 dark:border-white/10 rounded-lg text-sm"
                    />
                    <button
                      onClick={() => handleUpdateTaxRate(editingTaxRate)}
                      className="px-3 py-2 bg-green-600 hover:bg-green-700 text-white text-sm rounded-lg"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => setEditingTaxRate(null)}
                      className="px-3 py-2 bg-gray-400 hover:bg-gray-500 text-white text-sm rounded-lg"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-800 rounded-lg">
                    <div className="flex items-center gap-3 flex-1">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">{rate.name}</span>
                      <span className="text-sm text-gray-600 dark:text-gray-400">{(rate.rate * 100).toFixed(2)}%</span>
                      {rate.is_default && (
                        <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs rounded">Default</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {!rate.is_default && (
                        <button
                          onClick={() => handleSetDefaultTaxRate(rate.id)}
                          className="px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded"
                        >
                          Set Default
                        </button>
                      )}
                      <button
                        onClick={() => setEditingTaxRate(rate)}
                        className="p-2 text-gray-600 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        onClick={() => handleDeleteTaxRate(rate.id)}
                        className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}

            <div className="flex items-center gap-3 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border-2 border-dashed border-green-200 dark:border-green-800">
              <input
                type="text"
                placeholder="Tax rate name (e.g., VAT 21%)"
                value={newTaxRate.name}
                onChange={(e) => setNewTaxRate({ ...newTaxRate, name: e.target.value })}
                className="flex-1 px-3 py-2 bg-white dark:bg-slate-700 border border-gray-200 dark:border-white/10 rounded-lg text-sm"
              />
              <input
                type="number"
                placeholder="Rate %"
                value={newTaxRate.rate || ''}
                onChange={(e) => setNewTaxRate({ ...newTaxRate, rate: parseFloat(e.target.value) || 0 })}
                step="0.01"
                min="0"
                max="100"
                className="w-24 px-3 py-2 bg-white dark:bg-slate-700 border border-gray-200 dark:border-white/10 rounded-lg text-sm"
              />
              <button
                onClick={handleAddTaxRate}
                disabled={!newTaxRate.name || newTaxRate.rate <= 0}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-lg flex items-center gap-2 text-sm"
              >
                <Plus size={16} />
                Add
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
