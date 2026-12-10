import React, { useState } from 'react';
import { Calendar, AlertTriangle, Sparkles, CheckCircle2, Mail, Wrench, X, Check, ChevronRight, ExternalLink } from 'lucide-react';
import { Tabs } from '../common/Tabs';

export function NotificationPanel({
  isOpen,
  onClose,
  notifications = [],
  onMarkAllRead,
  onSelectNotification
}) {
  const [activeTab, setActiveTab] = useState('All');

  if (!isOpen) return null;

  const tabs = [
    { id: 'All', label: 'All' },
    { id: 'Bookings', label: 'Bookings' },
    { id: 'Payments', label: 'Payments' },
    { id: 'Leads', label: 'Leads' },
    { id: 'HK', label: 'HK' },
    { id: 'System', label: 'System' }
  ];

  const filtered = notifications.filter(n => {
    if (activeTab === 'All') return true;
    return n.category === activeTab;
  });

  const unreadCount = notifications.filter(n => n.unread).length;

  const getIcon = (iconName) => {
    switch (iconName) {
      case 'calendar': return <Calendar className="w-4 h-4 text-slate-700" />;
      case 'alert': return <AlertTriangle className="w-4 h-4 text-rose-600" />;
      case 'sparkles': return <Sparkles className="w-4 h-4 text-amber-600" />;
      case 'check': return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
      case 'mail': return <Mail className="w-4 h-4 text-sky-600" />;
      case 'tool': return <Wrench className="w-4 h-4 text-slate-700" />;
      default: return <Calendar className="w-4 h-4 text-slate-700" />;
    }
  };

  const getActionHint = (item) => {
    const text = `${item.title} ${item.desc}`.toLowerCase();
    if (text.includes('bk-') || item.category === 'Bookings') return 'Open Booking';
    if (text.includes('payment') || text.includes('charge') || text.includes('₹') || item.category === 'Payments') return 'View Payment';
    if (text.includes('maintenance') || item.icon === 'tool') return 'View Maintenance';
    if (text.includes('room') || item.category === 'HK' || item.icon === 'sparkles') return 'Inspect Room';
    if (text.includes('message') || text.includes('whatsapp') || item.icon === 'mail') return 'Open Chat';
    return 'View Details';
  };

  return (
    <div className="fixed inset-0 z-[60] overflow-hidden">
      <div
        className="fixed inset-0 bg-slate-900/30 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+7.25rem)] z-[60] w-auto sm:inset-x-auto sm:right-8 sm:top-20 sm:w-full sm:max-w-sm">
        <div className="max-h-[calc(100dvh-9rem)] overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-drawer animate-in fade-in slide-in-from-top-4 duration-200">
          {/* Header */}
          <div className="p-4 px-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-800 text-base">Notifications</h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-lime-100 text-lime-800">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="text-xs font-semibold text-lime-600 hover:text-lime-700 hover:underline cursor-pointer"
                >
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="p-3 px-5 border-b border-slate-50 bg-slate-50/50">
            <Tabs
              tabs={tabs}
              activeTab={activeTab}
              onChange={setActiveTab}
              size="sm"
            />
          </div>

          {/* Notifications List */}
          <div className="max-h-[min(420px,calc(100dvh-14rem))] divide-y divide-slate-100/70 overflow-y-auto custom-scrollbar overscroll-contain">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No notifications in {activeTab}
              </div>
            ) : (
              filtered.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => onSelectNotification && onSelectNotification(item)}
                  className={`w-full text-left p-4 px-5 hover:bg-lime-50/50 transition-all flex items-start gap-3 relative group cursor-pointer border-l-[3px] ${
                    item.unread ? 'bg-lime-50/20 border-lime-500' : 'border-transparent'
                  }`}
                >
                  {/* Unread dot */}
                  {item.unread && (
                    <span className="w-2 h-2 rounded-full bg-lime-600 absolute left-1.5 top-5 ring-2 ring-white" />
                  )}

                  <div className="w-8 h-8 rounded-xl bg-slate-100 group-hover:bg-white group-hover:shadow-2xs flex items-center justify-center shrink-0 mt-0.5 transition-all">
                    {getIcon(item.icon)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <h4 className="text-xs font-bold text-slate-800 truncate group-hover:text-lime-900 transition-colors">
                        {item.title}
                      </h4>
                      <span className="text-[10px] text-slate-400 shrink-0 font-medium">{item.time}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 leading-snug line-clamp-2">
                      {item.desc}
                    </p>
                    <div className="flex items-center gap-1 text-[10px] font-bold text-lime-700 mt-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                      <span>{getActionHint(item)}</span>
                      <ChevronRight className="w-3 h-3 transform group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between px-5">
            <span className="text-[11px] text-slate-400 font-medium">Click any item to open</span>
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-bold text-lime-700 hover:text-lime-800 cursor-pointer"
            >
              Close Panel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
