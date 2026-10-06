import React from 'react';
import { Card } from '../common/Card';
import { formatPercentage } from '../../utils/format';
import { BookingSourcesSkeleton } from '../common/Skeleton';

export function BookingSourcesCard({ sources = [], isLoading = false }) {
  if (isLoading) {
    return <BookingSourcesSkeleton />;
  }

  const items = sources || [];

  return (
    <Card
      title="Booking Sources"
      badge={
        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-[#ecfccb] text-[#3f6212] uppercase">
          THIS MONTH
        </span>
      }
      className="h-full"
    >
      <div className="space-y-3.5">
        {items.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No booking source channels recorded yet
          </div>
        ) : (
          items.map((src, idx) => (
            <div key={idx} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">{src.name}</span>
                <span className="text-slate-400 font-medium">
                  {src.count} Bookings ({formatPercentage(src.percentage)})
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  style={{ width: formatPercentage(src.percentage) }}
                  className="h-full bg-[#84cc16] rounded-full transition-all duration-500"
                />
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
