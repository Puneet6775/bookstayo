import React from 'react';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { Badge } from '../components/common/Badge';
import { BarChart3, Megaphone } from 'lucide-react';

export function MarketingPage({ bookings = [], coupons = [] }) {
  const channels = bookings.reduce((result, booking) => {
    const source = booking.source || 'Unattributed';
    const channel = result.get(source) || { source, bookings: 0, revenue: 0 };
    channel.bookings += 1;
    channel.revenue += Number(booking.paidAmount || 0);
    result.set(source, channel);
    return result;
  }, new Map());
  const channelRows = Array.from(channels.values()).sort((a, b) => b.bookings - a.bookings);
  const currency = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;
  const today = new Date().toLocaleDateString('en-CA');

  return (
    <div className="space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Marketing & Channel Performance</h2>
          <p className="text-xs text-slate-500">Booking source performance and persisted coupon usage</p>
        </div>
      </div>

      <Card title="Booking Channel Performance" icon={BarChart3}>
        {channelRows.length ? (
          <div className="overflow-x-auto">
            <table className="stack-on-mobile w-full text-left text-xs">
              <thead className="border-b border-slate-100 text-[10px] uppercase text-slate-400">
                <tr>
                  <th className="py-3 pr-4">Booking source</th>
                  <th className="py-3 px-4 text-right">Bookings</th>
                  <th className="py-3 pl-4 text-right">Collected revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {channelRows.map((channel) => (
                  <tr key={channel.source}>
                    <td data-label="Source" className="py-3 pr-4 font-semibold text-slate-800">{channel.source}</td>
                    <td data-label="Bookings" className="py-3 px-4 text-right text-slate-600">{channel.bookings}</td>
                    <td data-label="Revenue" className="py-3 pl-4 text-right font-semibold text-slate-800">{currency(channel.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={BarChart3} title="No booking source data" desc="Channel performance will appear when bookings with source information are recorded." />
        )}
      </Card>

      <Card title="Promotions & Coupon Usage" icon={Megaphone}>
        {coupons.length ? (
          <div className="overflow-x-auto">
            <table className="stack-on-mobile w-full text-left text-xs">
              <thead className="border-b border-slate-100 text-[10px] uppercase text-slate-400">
                <tr>
                  <th className="py-3 pr-4">Code</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">Usage</th>
                  <th className="py-3 pl-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {coupons.map((coupon) => {
                  const active = !coupon.expiry || coupon.expiry >= today;
                  return (
                    <tr key={coupon._id || coupon.code}>
                      <td data-label="Code" className="py-3 pr-4 font-bold text-slate-800">{coupon.code}</td>
                      <td data-label="Discount" className="py-3 px-4 text-slate-600">{coupon.discount}</td>
                      <td data-label="Usage" className="py-3 px-4 text-slate-600">{coupon.used || 0} / {coupon.maxUses || 'Unlimited'}</td>
                      <td data-label="Status" className="py-3 pl-4 text-right">
                        <Badge variant={active ? 'success' : 'neutral'}>{active ? 'Active' : 'Expired'}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={Megaphone} title="No coupons configured" desc="Create and manage persisted coupons in Rates to see them here." />
        )}
      </Card>
    </div>
  );
}
