import React from 'react';
import { Card } from '../common/Card';
import { AlertTriangle, CheckCircle, ArrowRight } from 'lucide-react';
import { AttentionRequiredSkeleton } from '../common/Skeleton';

export function AttentionRequiredCard({ issues = null, isLoading = false, onResolveIssue }) {
  if (isLoading || !issues) {
    return <AttentionRequiredSkeleton />;
  }

  const getSeverityDot = (type, severity) => {
    if (severity === 'high' || type === 'ARRIVAL' || type === 'DOC' || type === 'DEPARTURE') {
      return 'bg-rose-500 ring-4 ring-rose-100';
    }
    return 'bg-amber-500 ring-4 ring-amber-100';
  };

  return (
    <Card
      title={
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-500" />
          <span>Attention Required</span>
        </div>
      }
      badge={
        <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-rose-50 text-rose-600 border border-rose-150">
          {issues.length} {issues.length === 1 ? 'ISSUE' : 'ISSUES'}
        </span>
      }
      className="h-full"
    >
      {issues.length === 0 ? (
        <div className="py-8 flex flex-col items-center justify-center text-center space-y-2 text-slate-400">
          <CheckCircle className="w-8 h-8 text-emerald-500" />
          <p className="text-xs font-semibold text-slate-600">All systems clear</p>
          <p className="text-[11px] text-slate-400">No urgent issues require attention</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 -my-2 max-h-[300px] overflow-y-auto custom-scrollbar pr-1 overscroll-contain">
        {issues.map((issue) => (
          <div
            key={issue.id}
            onClick={() => onResolveIssue && onResolveIssue(issue)}
            className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50/90 active:bg-slate-100 transition-colors rounded-xl px-2 cursor-pointer group"
            title={`Click to navigate and resolve: ${issue.title}`}
          >
            <div className="flex items-start gap-3 min-w-0">
              <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${getSeverityDot(issue.type, issue.severity)}`} />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800 truncate leading-snug group-hover:text-slate-950">
                  {issue.title}
                </div>
                <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400 font-medium">
                  <span className="font-bold text-slate-500 text-[10px] uppercase">{issue.type}</span>
                  <span>•</span>
                  <span>{issue.time}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onResolveIssue && onResolveIssue(issue);
              }}
              className="text-xs font-bold text-[#65a30d] group-hover:text-[#4d7c0f] hover:bg-lime-100/70 bg-lime-50/80 px-2.5 py-1 rounded-lg shrink-0 flex items-center gap-1 transition-all"
            >
              <span>{issue.action || 'Resolve'}</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        ))}
        </div>
      )}
    </Card>
  );
}

