'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../lib/auth';
import api from '../../lib/api';
import { CalendarCheck, Clock, CheckCircle, TrendingUp, MessageSquare, Copy, Check } from 'lucide-react';

function StatCard({ label, value, icon: Icon, colorClass }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <p className="text-sm text-gray-500 font-medium">{label}</p>
        <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${colorClass}`}>
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <p className="text-3xl font-bold text-gray-900">{value ?? <span className="text-gray-300">—</span>}</p>
    </div>
  );
}

function StatusBadge({ status }) {
  const map = {
    PENDING:   'bg-amber-50 text-amber-700 border-amber-200',
    CONFIRMED: 'bg-green-50 text-green-700 border-green-200',
    CANCELLED: 'bg-red-50 text-red-600 border-red-200',
    COMPLETED: 'bg-gray-50 text-gray-600 border-gray-200',
  };
  return (
    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${map[status] || map.PENDING}`}>
      {status}
    </span>
  );
}

export default function DashboardPage() {
  const { restaurant } = useAuth();
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [copied, setCopied] = useState(false);

  const webhookUrl = `${process.env.NEXT_PUBLIC_API_URL?.replace('/api', '')}/webhook/${restaurant?.id}`;

  useEffect(() => {
    async function load() {
      try {
        const [s, r] = await Promise.all([
          api.get('/reservations/stats'),
          api.get('/reservations?limit=5'),
        ]);
        setStats(s.data.stats);
        setRecent(r.data.reservations);
      } catch (err) {
        console.error(err);
      }
    }
    load();
  }, []);

  function copyWebhook() {
    navigator.clipboard.writeText(webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const todayStr = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  return (
    <div className="p-8 max-w-6xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          Good day, {restaurant?.name}! 👋
        </h1>
        <p className="text-gray-400 text-sm mt-1">{todayStr}</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Today's Reservations" value={stats?.totalToday} icon={CalendarCheck} colorClass="bg-orange-50 text-orange-500" />
        <StatCard label="Pending"              value={stats?.totalPending}   icon={Clock}        colorClass="bg-blue-50 text-blue-500"   />
        <StatCard label="Confirmed"            value={stats?.totalConfirmed} icon={CheckCircle}  colorClass="bg-green-50 text-green-500" />
        <StatCard label="All-Time Total"       value={stats?.totalAll}       icon={TrendingUp}   colorClass="bg-purple-50 text-purple-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Reservations */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-900 text-sm">Recent Reservations</h2>
            <a href="/dashboard/reservations" className="text-xs text-orange-500 hover:underline font-medium">
              View all →
            </a>
          </div>

          {recent.length === 0 ? (
            <div className="py-12 text-center">
              <MessageSquare className="w-10 h-10 text-gray-200 mx-auto mb-3" />
              <p className="text-gray-400 text-sm">No reservations yet.</p>
              <p className="text-gray-300 text-xs mt-1">They'll appear when customers message via WhatsApp.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {recent.map((r) => (
                <div key={r.id} className="flex items-center justify-between px-5 py-3.5 hover:bg-gray-50 transition">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center text-orange-600 text-xs font-bold flex-shrink-0">
                      {r.customer_name?.charAt(0)?.toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{r.customer_name}</p>
                      <p className="text-xs text-gray-400">
                        {new Date(r.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                        {' · '}{r.time}{' · '}{r.party_size} guests
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* WhatsApp Webhook Card */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 bg-green-100 rounded-xl flex items-center justify-center">
              <MessageSquare className="w-4 h-4 text-green-600" />
            </div>
            <h2 className="font-semibold text-gray-900 text-sm">WhatsApp Webhook</h2>
          </div>

          <p className="text-xs text-gray-500 mb-3">
            Register this URL in your Meta WhatsApp Business settings to receive messages:
          </p>

          <div className="bg-gray-50 rounded-xl p-3 mb-3">
            <p className="text-xs font-mono text-gray-600 break-all leading-relaxed">{webhookUrl}</p>
          </div>

          <button
            onClick={copyWebhook}
            className="w-full flex items-center justify-center gap-2 py-2 text-xs font-semibold text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy URL'}
          </button>

          <div className="mt-4 pt-4 border-t border-gray-100">
            <p className="text-xs text-gray-400 font-medium mb-2">Customer commands:</p>
            <div className="space-y-1.5">
              {[['1', "Today's Menu"], ['2', 'Make Reservation'], ['3', 'Human Rep']].map(([k, v]) => (
                <div key={k} className="flex items-center gap-2">
                  <span className="w-5 h-5 bg-orange-100 text-orange-600 text-xs font-bold rounded-md flex items-center justify-center flex-shrink-0">{k}</span>
                  <span className="text-xs text-gray-500">{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
