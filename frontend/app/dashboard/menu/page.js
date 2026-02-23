'use client';

import { useEffect, useState } from 'react';
import api from '../../../lib/api';
import { Plus, Trash2, Save, UtensilsCrossed, Loader2, CheckCircle2 } from 'lucide-react';

const CATEGORIES = ['Starters', 'Main Course', 'Breads', 'Rice & Biryani', 'Desserts', 'Beverages', 'Specials'];
const emptyItem = () => ({ name: '', description: '', price: '', category: 'Main Course' });

export default function MenuPage() {
  const today = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(today);
  const [items, setItems] = useState([emptyItem()]);
  const [saving, setSaving] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { fetchMenu(date); }, [date]);

  async function fetchMenu(d) {
    setFetching(true);
    setError('');
    try {
      const { data } = await api.get(`/menu?date=${d}`);
      setItems(data.menu?.items?.length
        ? data.menu.items.map((i) => ({ ...i, price: i.price?.toString() ?? '' }))
        : [emptyItem()]
      );
    } catch {
      setItems([emptyItem()]);
    } finally {
      setFetching(false);
    }
  }

  function addItem() { setItems([...items, emptyItem()]); }
  function removeItem(i) { setItems(items.filter((_, idx) => idx !== i)); }
  function update(i, field, val) {
    setItems(items.map((item, idx) => idx === i ? { ...item, [field]: val } : item));
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const cleanItems = items
        .filter((i) => i.name.trim())
        .map((i) => ({ ...i, price: i.price ? parseFloat(i.price) : null }));
      await api.post('/menu', { date, items: cleanItems });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const filledCount = items.filter(i => i.name.trim()).length;

  return (
    <div className="p-8 max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Menu Manager</h1>
          <p className="text-gray-400 text-sm mt-1">Update your menu for any date. Customers see it via WhatsApp.</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving || filledCount === 0}
          className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 disabled:bg-orange-200 text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition shadow-sm shadow-orange-100"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Saving…' : 'Save Menu'}
        </button>
      </div>

      {/* Alerts */}
      {saved && (
        <div className="mb-5 p-3.5 bg-green-50 border border-green-200 text-green-700 rounded-xl text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          Menu saved! Customers can now view it by sending "1" on WhatsApp.
        </div>
      )}
      {error && (
        <div className="mb-5 p-3.5 bg-red-50 border border-red-200 text-red-600 rounded-xl text-sm">
          ⚠️ {error}
        </div>
      )}

      {/* Date Picker */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-5">
        <label className="block text-sm font-semibold text-gray-700 mb-2">Menu Date</label>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none bg-gray-50 focus:bg-white transition"
        />
      </div>

      {/* Items */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2 text-sm">
            <UtensilsCrossed className="w-4 h-4 text-orange-500" />
            Menu Items
            <span className="bg-orange-100 text-orange-600 text-xs font-bold px-2 py-0.5 rounded-full">{filledCount}</span>
          </h2>
          <button onClick={addItem} className="flex items-center gap-1.5 text-sm text-orange-500 hover:text-orange-600 font-medium">
            <Plus className="w-4 h-4" />Add Item
          </button>
        </div>

        {fetching ? (
          <div className="py-12 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-orange-400" />
          </div>
        ) : (
          <>
            {/* Column headers */}
            <div className="grid grid-cols-12 gap-3 px-5 py-2 bg-gray-50 border-b border-gray-100">
              <p className="col-span-4 text-xs font-semibold text-gray-400 uppercase tracking-wide">Name *</p>
              <p className="col-span-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Category</p>
              <p className="col-span-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">Price ₹</p>
              <p className="col-span-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">Description</p>
            </div>

            <div className="divide-y divide-gray-50">
              {items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-3 px-5 py-3.5 items-center hover:bg-gray-50/50 transition">
                  <div className="col-span-4">
                    <input
                      value={item.name}
                      onChange={(e) => update(idx, 'name', e.target.value)}
                      placeholder="e.g. Butter Chicken"
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none transition"
                    />
                  </div>
                  <div className="col-span-3">
                    <select
                      value={item.category}
                      onChange={(e) => update(idx, 'category', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none bg-white transition"
                    >
                      {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      min="0"
                      value={item.price}
                      onChange={(e) => update(idx, 'price', e.target.value)}
                      placeholder="0"
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none transition"
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      value={item.description}
                      onChange={(e) => update(idx, 'description', e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none transition"
                    />
                  </div>
                  <div className="col-span-1 flex justify-center">
                    <button
                      onClick={() => removeItem(idx)}
                      disabled={items.length === 1}
                      className="p-1.5 text-gray-300 hover:text-red-400 disabled:opacity-20 rounded-lg hover:bg-red-50 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-5 py-4 border-t border-gray-100">
              <button
                onClick={addItem}
                className="w-full border-2 border-dashed border-gray-200 hover:border-orange-300 text-gray-400 hover:text-orange-400 py-3 rounded-xl text-sm font-medium transition flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Another Item
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
