import React from 'react';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { FileText } from 'lucide-react';

export function DocumentsPage() {
  return (
    <div className="space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Documents, Guest IDs & Registration Vault</h2>
          <p className="text-xs text-slate-500">Secure digital archive of government ID proofs, registration cards, signed contracts, and folios</p>
        </div>
      </div>

      <Card title="Digital Document Archive">
        <EmptyState icon={FileText} title="No documents available" desc="Documents will appear here when the document API is connected." />
      </Card>
    </div>
  );
}
