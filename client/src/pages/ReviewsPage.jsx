import React from 'react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';
import { Star } from 'lucide-react';
import { formatDecimal } from '../utils/format';

export function ReviewsPage({ satisfaction = {} }) {
  return (
    <div className="space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Reviews, Ratings & Reputation Management</h2>
          <p className="text-xs text-slate-500">Monitor guest sentiment across TripAdvisor, Google, Booking.com and dispatch swift responses</p>
        </div>
      </div>

      {satisfaction?.totalReviews > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle">
            <span className="text-xs font-bold text-slate-400 uppercase">Overall Rating</span>
            <div className="text-3xl font-black text-slate-900 mt-1 flex items-baseline gap-1">
              <span>{formatDecimal(satisfaction.score)}</span>
              <span className="text-xs text-slate-400 font-normal">/ 5.0</span>
            </div>
            <span className="text-[11px] text-emerald-600 font-bold">{satisfaction.totalReviews} Verified Reviews</span>
          </div>
          <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle">
            <span className="text-xs font-bold text-slate-400 uppercase">Cleanliness</span>
            <div className="text-2xl font-black text-emerald-600 mt-1">{formatDecimal(satisfaction.cleanliness)} / 5.0</div>
            <span className="text-[11px] text-slate-400">Live score</span>
          </div>
          <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle">
            <span className="text-xs font-bold text-slate-400 uppercase">Staff & Service</span>
            <div className="text-2xl font-black text-lime-800 mt-1">{formatDecimal(satisfaction.serviceRate)} / 5.0</div>
            <span className="text-[11px] text-slate-400">Live score</span>
          </div>
          <div className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle">
            <span className="text-xs font-bold text-slate-400 uppercase">Amenities & Food</span>
            <div className="text-2xl font-black text-slate-900 mt-1">{formatDecimal(satisfaction.amenities)} / 5.0</div>
            <span className="text-[11px] text-slate-400">Live score</span>
          </div>
        </div>
      ) : null}

      <Card title="Guest Reviews & Ratings">
        <EmptyState
          icon={Star}
          title="No live review sync connected"
          desc="Upstream BookStayo PMS is configured for room reservations, rates, and inventory. Guest reviews from Google and TripAdvisor can be aggregated once external review webhook credentials are provided."
        />
      </Card>
    </div>
  );
}
