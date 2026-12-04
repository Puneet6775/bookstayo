import React from 'react';
import { Card } from '../common/Card';
import { MessageSquare, Mail, CheckCircle } from 'lucide-react';
import { Skeleton, SkeletonCard } from '../common/Skeleton';

export function GuestMessagesCard({ messages = null, isLoading = false, onOpenMessageCenter }) {
  if (isLoading || !messages) {
    return (
      <SkeletonCard titleWidth="w-36" className="h-full flex flex-col justify-between">
        <div className="space-y-2.5">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="p-3 bg-slate-50/70 rounded-xl border border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-2 w-12" />
              </div>
              <Skeleton className="h-2.5 w-48" />
            </div>
          ))}
        </div>
        <Skeleton className="h-8 w-full rounded-xl mt-3" />
      </SkeletonCard>
    );
  }

  const list = messages || [];
  const unreadCount = list.filter((m) => m.unread && (m.phone || m.email)).length;

  return (
    <Card
      title="Guest Messages"
      badge={
        unreadCount > 0 ? (
          <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-rose-600 text-white uppercase">
            {unreadCount} UNREAD
          </span>
        ) : null
      }
      className="h-full flex flex-col justify-between"
    >
      <div className="space-y-3">
        {list.length === 0 ? (
          <div className="py-8 flex flex-col items-center justify-center text-center space-y-2 text-slate-400">
            <CheckCircle className="w-8 h-8 text-emerald-500" />
            <p className="text-xs font-semibold text-slate-600">All messages answered</p>
            <p className="text-[11px] text-slate-400">No pending guest communications</p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[250px] overflow-y-auto custom-scrollbar pr-1 overscroll-contain">
            {list.map((m) => (
              <div
                key={m.id}
                onClick={onOpenMessageCenter}
                className={`p-3 rounded-xl border transition-colors cursor-pointer relative ${
                  m.unread
                    ? 'bg-rose-50 border-rose-300 ring-1 ring-rose-200'
                    : 'bg-slate-50 hover:bg-slate-100/80 border-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {m.unread && (
                      <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" />
                    )}
                    <span className="font-bold text-xs text-slate-900">{m.guest}</span>
                    {m.unread ? (
                      <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">Unread</span>
                    ) : null}
                  </div>
                  <span className="text-[10px] text-slate-400 font-medium shrink-0">{m.time}</span>
                </div>
                <p className={`text-xs mt-1 line-clamp-1 font-medium pl-4 ${m.unread ? 'text-rose-800' : 'text-slate-600'}`}>
                  {m.text}
                </p>
              </div>
            ))}
          </div>
        )}


        <button
          onClick={onOpenMessageCenter}
          className="w-full flex items-center justify-center gap-2 p-2.5 text-xs font-bold text-slate-700 bg-slate-100/80 hover:bg-slate-200/80 rounded-xl transition-colors mt-2"
        >
          <Mail className="w-3.5 h-3.5 text-slate-500" />
          <span>Open Message Center</span>
        </button>
      </div>
    </Card>
  );
}
