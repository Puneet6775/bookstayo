import React from 'react';
import { Card } from '../common/Card';
import { Users2 } from 'lucide-react';
import { Skeleton, SkeletonCard } from '../common/Skeleton';

export function EnquiryConversionCard({ funnel = null, isLoading = false, onManageLeads }) {
  if (isLoading || !funnel) {
    return (
      <SkeletonCard titleWidth="w-36" className="h-full flex flex-col justify-between">
        <div className="space-y-4">
          <div className="space-y-3 pt-1">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-3">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="flex-1 h-3 rounded-full" />
                <Skeleton className="h-3 w-6" />
              </div>
            ))}
          </div>
          <Skeleton className="h-9 w-full rounded-xl" />
        </div>
      </SkeletonCard>
    );
  }

  const enq = funnel.enquiries || 0;
  const cont = funnel.contacted || 0;
  const prop = funnel.proposals || 0;
  const conv = funnel.converted || 0;

  const steps = [
    { label: "New Enquiries", count: enq, width: enq > 0 ? "100%" : "0%" },
    { label: "Contacted", count: cont, width: enq > 0 ? `${Math.round((cont / enq) * 100)}%` : "0%" },
    { label: "Proposal Quoted", count: prop, width: enq > 0 ? `${Math.round((prop / enq) * 100)}%` : "0%" },
    { label: "Booking Converted", count: conv, width: enq > 0 ? `${Math.round((conv / enq) * 100)}%` : "0%" }
  ];

  return (
    <Card
      title="Enquiry Conversion"
      badge={
        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-100 text-slate-600 uppercase">
          FUNNEL
        </span>
      }
      className="h-full flex flex-col justify-between"
    >
      <div className="space-y-4">
        {/* Funnel Progress Bars */}
        <div className="space-y-3 pt-1">
          {steps.map((step, idx) => (
            <div key={idx} className="flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-slate-600 w-32 truncate shrink-0">
                {step.label}
              </span>
              <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  style={{ width: step.width }}
                  className="h-full bg-[#84cc16] rounded-full transition-all duration-500"
                />
              </div>
              <span className="font-bold text-slate-800 w-6 text-right shrink-0">
                {step.count}
              </span>
            </div>
          ))}
        </div>

        <button
          onClick={onManageLeads}
          className="w-full flex items-center justify-center gap-2 p-2.5 text-xs font-bold text-slate-700 bg-slate-100/80 hover:bg-slate-200/80 rounded-xl transition-colors mt-2"
        >
          <Users2 className="w-3.5 h-3.5 text-slate-500" />
          <span>Manage Group Leads</span>
        </button>
      </div>
    </Card>
  );
}
