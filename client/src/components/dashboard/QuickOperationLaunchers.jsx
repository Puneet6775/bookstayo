import React from 'react';
import {
  Plus,
  UserPlus,
  Key,
  LogOut,
  CreditCard,
  Printer,
  Wrench,
  Sparkles
} from 'lucide-react';

export function QuickOperationLaunchers({
  onNewBooking,
  onWalkIn,
  onKeyAssigner,
  onCheckoutDesk,
  onLogPayment,
  onPrintFolio,
  onMaintenanceIssue,
  onHousekeeperDispatch
}) {
  const launchers = [
    {
      id: 'new-booking',
      label: 'New Booking',
      icon: Plus,
      onClick: onNewBooking,
      isPrimary: true
    },
    {
      id: 'walk-in',
      label: 'Walk-In Registration',
      icon: UserPlus,
      onClick: onWalkIn
    },
    {
      id: 'key-assigner',
      label: 'Room Key Assigner',
      icon: Key,
      onClick: onKeyAssigner
    },
    {
      id: 'checkout',
      label: 'Guest Checkout desk',
      icon: LogOut,
      onClick: onCheckoutDesk
    },
    {
      id: 'log-payment',
      label: 'Log Cash Payment',
      icon: CreditCard,
      onClick: onLogPayment
    },
    {
      id: 'print-folio',
      label: 'Print Folio/Invoice',
      icon: Printer,
      onClick: onPrintFolio
    },
    {
      id: 'maintenance',
      label: 'Raise Maintenance Issue',
      icon: Wrench,
      onClick: onMaintenanceIssue
    },
    {
      id: 'hk-dispatch',
      label: 'Housekeeper dispatch',
      icon: Sparkles,
      onClick: onHousekeeperDispatch
    }
  ];

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-subtle space-y-3">
      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
        PMS Quick Operation Launchers
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
        {launchers.map((btn) => {
          const Icon = btn.icon;
          if (btn.isPrimary) {
            return (
              <button
                key={btn.id}
                onClick={btn.onClick}
                className="flex items-center justify-center gap-1.5 p-3 rounded-xl bg-[#84cc16] hover:bg-[#65a30d] text-white text-xs font-bold transition-all shadow-sm shadow-lime-200 active:scale-95 truncate"
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{btn.label}</span>
              </button>
            );
          }

          return (
            <button
              key={btn.id}
              onClick={btn.onClick}
              className="flex items-center justify-center gap-1.5 p-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold transition-all hover:border-slate-300 active:scale-95 truncate shadow-2xs"
            >
              <Icon className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="truncate">{btn.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
