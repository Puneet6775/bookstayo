import React from 'react';
import { Calendar, CreditCard, Mail, Wrench, Phone, AlertCircle, Key, Inbox } from 'lucide-react';
import { Button } from './Button';

const PRESETS = {
  arrivals: {
    icon: Calendar,
    color: 'text-lime-600 bg-lime-100',
    title: 'No Arrivals Today',
    desc: 'All guests have been checked in. Great job!'
  },
  payments: {
    icon: CreditCard,
    color: 'text-emerald-600 bg-emerald-100',
    title: 'No Pending Payments',
    desc: 'All payments are up to date.'
  },
  messages: {
    icon: Mail,
    color: 'text-sky-600 bg-sky-100',
    title: 'No Unread Messages',
    desc: "You're all caught up!"
  },
  maintenance: {
    icon: Wrench,
    color: 'text-emerald-600 bg-emerald-100',
    title: 'No Maintenance Issues',
    desc: 'Everything is running smoothly.'
  },
  enquiries: {
    icon: Phone,
    color: 'text-slate-600 bg-slate-100',
    title: 'No Enquiries',
    desc: 'No new enquiries at the moment.'
  },
  error: {
    icon: AlertCircle,
    color: 'text-rose-600 bg-rose-100',
    title: 'Error Loading Data',
    desc: 'Something went wrong. Please try again.'
  },
  access: {
    icon: Key,
    color: 'text-lime-600 bg-lime-100',
    title: 'No Access',
    desc: "You don't have permission to view this section."
  },
  default: {
    icon: Inbox,
    color: 'text-slate-600 bg-slate-100',
    title: 'No Items Found',
    desc: 'There are no records to display at this time.'
  }
};

export function EmptyState({
  preset = 'default',
  icon: CustomIcon,
  title,
  desc,
  actionText,
  onAction,
  secondaryActionText,
  onSecondaryAction,
  className = ''
}) {
  const current = PRESETS[preset] || PRESETS.default;
  const Icon = CustomIcon || current.icon;
  const displayTitle = title || current.title;
  const displayDesc = desc || current.desc;

  return (
    <div className={`p-8 text-center bg-white rounded-2xl border border-slate-100 shadow-subtle flex flex-col items-center justify-center min-h-[220px] ${className}`}>
      <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-3.5 ${current.color}`}>
        <Icon className="w-6 h-6" />
      </div>
      <h4 className="text-base font-bold text-slate-800 mb-1">{displayTitle}</h4>
      <p className="text-xs text-slate-500 max-w-sm mb-4">{displayDesc}</p>

      {(actionText || secondaryActionText) && (
        <div className="flex items-center gap-2.5">
          {secondaryActionText && (
            <Button variant="outline" size="sm" onClick={onSecondaryAction}>
              {secondaryActionText}
            </Button>
          )}
          {actionText && (
            <Button variant="primary" size="sm" onClick={onAction}>
              {actionText}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
