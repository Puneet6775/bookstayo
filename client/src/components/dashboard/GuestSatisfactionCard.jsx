import React from 'react';
import { Card } from '../common/Card';
import { Star } from 'lucide-react';
import { formatDecimal } from '../../utils/format';
import { GuestSatisfactionSkeleton } from '../common/Skeleton';

export function GuestSatisfactionCard({
  satisfaction = null,
  isLoading = false
}) {
  if (isLoading || !satisfaction) {
    return <GuestSatisfactionSkeleton />;
  }

  return (
    <Card
      title="Guest Satisfaction Score"
      badge={
        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-[#ecfccb] text-[#3f6212] uppercase">
          OTA AVERAGE
        </span>
      }
      className="h-full flex flex-col justify-between"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-extrabold text-slate-900">{formatDecimal(satisfaction.score)}</span>
              <span className="text-sm font-semibold text-slate-400">/ 5</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">Based on {satisfaction.totalReviews || 0} reviews</p>
          </div>

          {/* Breakdown pills */}
          <div className="space-y-1 text-xs text-right">
            <div className="text-slate-600">Cleanliness: <span className="font-bold text-slate-900">{formatDecimal(satisfaction.cleanliness)}</span></div>
            <div className="text-slate-600">Service Rate: <span className="font-bold text-slate-900">{formatDecimal(satisfaction.serviceRate)}</span></div>
            <div className="text-slate-600">Amenities: <span className="font-bold text-slate-900">{formatDecimal(satisfaction.amenities)}</span></div>
          </div>
        </div>

        {/* Quote Callout matching hotel-crm-dashboard.png */}
        <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
          <p className="text-xs italic text-slate-700 font-medium">
            "{satisfaction.recentQuote || 'No guest satisfaction comment has been provided by the API.'}"
          </p>
          <p className="text-[10px] text-slate-400 mt-1 font-semibold">
            - {satisfaction.recentReviewer || 'API data unavailable'}
          </p>
        </div>
      </div>
    </Card>
  );
}
