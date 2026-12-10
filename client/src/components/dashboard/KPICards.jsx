import React from 'react';
import { Calendar, ArrowRight, ArrowLeft, CreditCard, Percent, TrendingUp, TrendingDown } from 'lucide-react';
import { formatPercentage } from '../../utils/format';
import { KPICardsSkeleton } from '../common/Skeleton';

export function KPICards({ stats = null, isLoading = false, onSelectKPI }) {
  if (isLoading || !stats || Object.keys(stats).length === 0) {
    return <KPICardsSkeleton />;
  }

  const cards = [
    {
      id: 'new-bookings',
      title: 'New Bookings',
      value: stats.newBookings ?? 0,
      growth: formatPercentage(stats.newBookingsGrowth || '+0.0%'),
      isPositive: true,
      icon: Calendar,
      iconBg: 'bg-slate-100 text-slate-700'
    },
    {
      id: 'check-in',
      title: 'Check-in Today',
      value: stats.checkInToday ?? 0,
      growth: formatPercentage(stats.checkInGrowth || '+0.0%'),
      isPositive: true,
      icon: ArrowRight,
      iconBg: 'bg-slate-100 text-slate-700'
    },
    {
      id: 'check-out',
      title: 'Check-out Today',
      value: stats.checkOutToday ?? 0,
      growth: formatPercentage(stats.checkOutGrowth || '-0.0%'),
      isPositive: false,
      icon: ArrowLeft,
      iconBg: 'bg-slate-100 text-slate-700'
    },
    {
      id: 'revenue',
      title: 'Total Revenue',
      value: `₹${(stats.totalRevenue || 0).toLocaleString('en-IN')}`,
      growth: formatPercentage(stats.revenueGrowth || '+0.0%'),
      isPositive: true,
      icon: CreditCard,
      iconBg: 'bg-slate-100 text-slate-700'
    },
    {
      id: 'occupancy',
      title: 'Occupancy Rate',
      value: formatPercentage(stats.occupancyRate || 0),
      growth: formatPercentage(stats.occupancyGrowth || '+0.0%'),
      isPositive: true,
      icon: Percent,
      iconBg: 'bg-slate-100 text-slate-700'
    }
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-5">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.id}
            onClick={() => onSelectKPI && onSelectKPI(card.id)}
            className={`bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-100 shadow-subtle hover:shadow-card-hover transition-all duration-200 ${
              onSelectKPI ? 'cursor-pointer hover:border-lime-200 active:scale-[0.99]' : ''
            }`}
            title={`View ${card.title} details`}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-semibold leading-tight text-slate-500 sm:text-xs">{card.title}</span>
              <div className={`w-8 h-8 rounded-xl ${card.iconBg} flex items-center justify-center`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>

            <div className="flex items-baseline justify-between">
              <div className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                {card.value}
              </div>
              <div className={`flex items-center text-xs font-bold gap-0.5 ${
                card.isPositive ? 'text-emerald-600' : 'text-rose-500'
              }`}>
                {card.isPositive ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                <span>{card.growth}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
