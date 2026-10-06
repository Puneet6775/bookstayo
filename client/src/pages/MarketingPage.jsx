import React from 'react';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { Megaphone } from 'lucide-react';

export function MarketingPage() {
  return (
    <div className="space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Marketing Campaigns & UTM ROI Tracker</h2>
          <p className="text-xs text-slate-500">Track digital ad conversions, social traffic attribution, and promo performance</p>
        </div>
      </div>

      <Card title="Active Marketing Campaigns & Attribution Links">
        <EmptyState icon={Megaphone} title="No marketing campaigns available" desc="Campaign data will appear here when the marketing API is connected." />
      </Card>
    </div>
  );
}
