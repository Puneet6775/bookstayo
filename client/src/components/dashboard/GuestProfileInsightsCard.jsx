import React from 'react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { Skeleton, SkeletonCard } from '../common/Skeleton';

export function GuestProfileInsightsCard({ insights = null, isLoading = false, onSelectProfile }) {
  if (isLoading || !insights) {
    return (
      <SkeletonCard titleWidth="w-36" className="h-full flex flex-col justify-between">
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-11 rounded-xl" />
          </div>
        </div>
      </SkeletonCard>
    );
  }

  const profiles = insights.topProfiles || [];

  return (
    <Card
      title="Guest Profile Insights"
      className="h-full flex flex-col justify-between"
    >
      <div className="space-y-4">
        {/* Top 3 Counters */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 bg-lime-50/70 rounded-xl border border-lime-100/60">
            <span className="text-[10px] font-medium text-slate-500">VIP Guests</span>
            <div className="text-xl font-black text-lime-800 mt-0.5">{insights.vipCount || 0}</div>
          </div>
          <div className="p-2.5 bg-emerald-50/70 rounded-xl border border-emerald-100/60">
            <span className="text-[10px] font-medium text-slate-500">Returning</span>
            <div className="text-xl font-black text-emerald-800 mt-0.5">{insights.returningCount || 0}</div>
          </div>
          <div className="p-2.5 bg-sky-50/70 rounded-xl border border-sky-100/60">
            <span className="text-[10px] font-medium text-slate-500">Local In</span>
            <div className="text-xl font-black text-sky-800 mt-0.5">{insights.localInCount || 0}</div>
          </div>
        </div>

        {/* Profile list */}
        <div className="space-y-2">
          {profiles.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              No guest profiles active today
            </div>
          ) : (
            profiles.map((p, i) => (
              <div
                key={i}
                onClick={() => onSelectProfile && onSelectProfile(p)}
                className="flex items-center justify-between p-2.5 bg-slate-50 hover:bg-slate-100/80 rounded-xl border border-slate-100 transition-colors cursor-pointer"
              >
                <div>
                  <div className="font-bold text-xs text-slate-900">{p.name}</div>
                  <div className="text-[10px] text-slate-400 font-medium">History: {p.history}</div>
                </div>
                <Badge variant={p.tier} size="xs">{p.tier}</Badge>
              </div>
            ))
          )}
        </div>
      </div>
    </Card>
  );
}
