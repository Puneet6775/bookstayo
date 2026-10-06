import React from 'react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';
import { History } from 'lucide-react';

export function AuditLogPage({ logs = [] }) {
  return (
    <div className="space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">System Audit Log & Activity Trail</h2>
          <p className="text-xs text-slate-500">Immutable chronological record of all booking creations, payment edits, room status switches, and cashier shifts</p>
        </div>
      </div>

      <Card title="Real-Time PMS Activity Audit Log">
        {logs.length === 0 ? <EmptyState title="No audit activity" desc="Audit events will appear here when recorded by the API." /> : (
          <div className="divide-y divide-slate-100 -mx-5 -my-2">
            {logs.map((log) => (
            <div key={log.id} className="p-4 px-5 flex items-center justify-between hover:bg-slate-50 transition-colors">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center font-bold text-slate-600 text-xs shrink-0 mt-0.5">
                  <History className="w-4 h-4 text-slate-500" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{log.user}</span>
                    <Badge variant={log.action.includes('PAYMENT') ? 'CLEAN' : log.action.includes('CHECKED') ? 'EXPECTED' : 'default'} size="xs">
                      {log.action}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-700 mt-0.5 font-medium">{log.target}</p>
                  <span className="text-[10px] text-slate-400">Terminal IP: {log.ip}</span>
                </div>
              </div>

              <span className="text-xs text-slate-400 font-medium shrink-0">{log.time}</span>
            </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
