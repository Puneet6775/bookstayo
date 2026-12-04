import React from 'react';

const BADGE_VARIANTS = {
  // Booking Statuses
  'CHECKED IN': 'bg-lime-100 text-lime-800 border-lime-200 font-semibold',
  'EXPECTED': 'bg-amber-100 text-amber-800 border-amber-200 font-medium',
  'CHECKED OUT': 'bg-blue-100 text-blue-800 border-blue-200 font-medium',
  'NO SHOW': 'bg-rose-100 text-rose-800 border-rose-200 font-semibold',
  'CANCELLED': 'bg-slate-100 text-slate-700 border-slate-200 font-medium',

  // Payment Statuses
  'PAID': 'bg-emerald-100 text-emerald-800 border-emerald-200 font-semibold',
  'PENDING': 'bg-amber-100 text-amber-800 border-amber-200 font-medium',
  'PARTIAL': 'bg-orange-100 text-orange-800 border-orange-200 font-medium',
  'FAILED': 'bg-rose-100 text-rose-800 border-rose-200 font-semibold',

  // Guest Tiers
  'SUPERADMIN': 'bg-lime-100 text-lime-900 border-lime-300 font-bold tracking-wide uppercase',
  'ADMIN': 'bg-slate-100 text-slate-700 border-slate-200 font-semibold',
  'VIP GUEST': 'bg-lime-100 text-lime-900 border-lime-300 font-bold tracking-wide uppercase',
  'VIP': 'bg-lime-100 text-lime-900 border-lime-300 font-bold uppercase',
  'RETURNING': 'bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold',
  'CORPORATE': 'bg-sky-50 text-sky-700 border-sky-200 font-semibold',
  'REGULAR': 'bg-slate-100 text-slate-700 border-slate-200',

  // Housekeeping & Room Statuses
  'CLEAN': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'CLEANED': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'CLEANING': 'bg-sky-100 text-sky-800 border-sky-200',
  'DIRTY': 'bg-rose-100 text-rose-800 border-rose-200',
  'INSPECTED': 'bg-emerald-100 text-emerald-800 border-emerald-300',
  'OCCUPIED': 'bg-blue-100 text-blue-800 border-blue-200 font-semibold',
  'AVAILABLE': 'bg-lime-100 text-lime-800 border-lime-200 font-semibold',
  'SOLD OUT': 'bg-rose-100 text-rose-800 border-rose-200 font-bold',
  'RESERVED': 'bg-amber-100 text-amber-800 border-amber-200',
  'MAINTENANCE': 'bg-rose-100 text-rose-800 border-rose-200',

  // Priorities
  'HIGH': 'bg-rose-100 text-rose-800 border-rose-200 font-bold',
  'MED': 'bg-amber-100 text-amber-800 border-amber-200 font-semibold',
  'LOW': 'bg-slate-100 text-slate-700 border-slate-200 font-medium',

  // Attention Types
  'ARRIVAL': 'bg-amber-100 text-amber-800 border-amber-200 font-semibold',
  'DEPARTURE': 'bg-sky-100 text-sky-800 border-sky-200 font-semibold',
  'BILLING': 'bg-orange-100 text-orange-800 border-orange-200 font-semibold',
  'DOC': 'bg-purple-100 text-purple-800 border-purple-200 font-semibold',
  'HK': 'bg-emerald-100 text-emerald-800 border-emerald-200 font-semibold',

  // Default
  'default': 'bg-slate-100 text-slate-700 border-slate-200 font-medium'
};

export function Badge({ children, variant, size = 'sm', className = '', dot = false, dotColor }) {
  const normalizedVariant = String(variant || children || '').toUpperCase().trim();
  const style = BADGE_VARIANTS[normalizedVariant] || BADGE_VARIANTS.default;

  const sizeClasses = {
    xs: 'px-1.5 py-0.5 text-[10px]',
    sm: 'px-2.5 py-0.5 text-xs',
    md: 'px-3 py-1 text-xs font-semibold',
    lg: 'px-3.5 py-1.5 text-sm font-semibold'
  }[size] || 'px-2.5 py-0.5 text-xs';

  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border ${style} ${sizeClasses} ${className}`}>
      {dot && (
        <span className={`w-1.5 h-1.5 rounded-full ${dotColor || 'bg-current'}`} />
      )}
      {children}
    </span>
  );
}
