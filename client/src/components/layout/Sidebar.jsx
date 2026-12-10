import React from 'react';
import {
  LayoutDashboard,
  ConciergeBell,
  CalendarDays,
  CalendarRange,
  BedDouble,
  Sparkles,
  Wrench,
  Users,
  Target,
  MessageSquare,
  Percent,
  ReceiptText,
  BarChart3,
  Megaphone,
  UserCheck,
  FileCheck,
  History,
  Settings,
  Building2,
  Crown,
  ShieldCheck,
  LogOut,
  X,
  FileSpreadsheet
} from 'lucide-react';
import { hasPermission } from '../../utils/permissions';

export function Sidebar({
  currentModule,
  onSelectModule,
  unreadNotifs = 0,
  unreadMsgs = 0,
  adminUser = null,
  onOpenProfile,
  onLogout,
  isOpen = false,
  onClose,
  isCollapsed = false,
  onToggleCollapse
}) {
  const isSuperadmin = String(adminUser?.role || '').toLowerCase().replace(/\s+/g, '') === 'superadmin' || adminUser?.isOwner;
  const isHotelAdmin = adminUser?.role === 'Admin';

  const allSections = [
    {
      title: 'OPERATIONS',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, perm: 'dashboard.view' },
        ...(isSuperadmin ? [{ id: 'hotels', label: 'Properties & Hotels', icon: Building2, perm: '*' }] : []),
        { id: 'front-desk', label: 'Front Desk', icon: ConciergeBell, perm: 'bookings.view' },
        { id: 'reservations', label: 'Reservations', icon: CalendarDays, perm: 'bookings.view' },
        { id: 'calendar', label: 'Calendar Grid', icon: CalendarRange, perm: 'bookings.view' },
        { id: 'rooms', label: 'Rooms & Inventory', icon: BedDouble, perm: 'rooms.view' },
        { id: 'housekeeping', label: 'Housekeeping', icon: Sparkles, perm: 'housekeeping.view' },
        { id: 'maintenance', label: 'Maintenance', icon: Wrench, perm: 'maintenance.view' },
      ]
    },
    {
      title: 'GUESTS & CRM',
      items: [
        { id: 'guests', label: 'Guests', icon: Users, perm: 'guests.view' },
        { id: 'leads', label: 'Leads & Enquiries', icon: Target, perm: 'leads.view' },
        { id: 'quotations', label: 'Quotations', icon: FileSpreadsheet, perm: 'quotations.view' },
        { id: 'communications', label: 'Communications', icon: MessageSquare, badge: unreadMsgs, perm: 'communications.view' },
      ]
    },
    {
      title: 'REVENUE & BILLING',
      items: [
        { id: 'rates', label: 'Rates & Pricing', icon: Percent, perm: 'rates.view' },
        { id: 'billing', label: 'Billing & Invoices', icon: ReceiptText, perm: 'billing.view' },
        { id: 'reports', label: 'Reports & Analytics', icon: BarChart3, perm: 'reports.view' },
        ...(isSuperadmin ? [{ id: 'marketing', label: 'Marketing', icon: Megaphone, perm: '*' }] : []),
      ]
    },
    {
      title: 'ADMIN & SYSTEM',
      items: [
        ...(isSuperadmin || isHotelAdmin || hasPermission(adminUser, 'users.manage') ? [
          { id: 'staff', label: 'Staff & Roles', icon: UserCheck, perm: 'users.manage' }
        ] : []),
        ...(isSuperadmin || hasPermission(adminUser, 'hotel_settings.view') ? [
          { id: 'settings', label: 'Hotel Settings', icon: Settings, perm: 'hotel_settings.view' }
        ] : []),
        { id: 'documents', label: 'Documents', icon: FileCheck, perm: 'dashboard.view' },
      ]
    }
  ];

  // Filter sections and items based on user's permissions
  const navSections = allSections
    .map(sec => ({
      ...sec,
      items: sec.items.filter(it => !it.perm || hasPermission(adminUser, it.perm))
    }))
    .filter(sec => sec.items.length > 0);

  const handleSelect = (id) => {
    onSelectModule(id);
    if (onClose) onClose();
  };

  const handleSignOut = () => {
    if (onLogout) onLogout();
    if (onClose) onClose();
  };

  // 1. Collapsed Desktop View
  const renderCollapsedBody = () => (
    <div className="flex flex-col h-full items-center justify-between py-3 px-2 w-full">
      {/* Top Header */}
      <div className="flex flex-col items-center justify-center w-full shrink-0 pb-2 border-b border-slate-100">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="w-10 h-10 rounded-xl bg-lime-500/15 border border-lime-300 flex items-center justify-center font-black text-lime-900 text-xs shadow-2xs hover:bg-lime-500/25 transition-colors cursor-pointer"
          title="Click to expand navigation sidebar"
          aria-label="Expand sidebar"
        >
          PMS
        </button>
      </div>

      {/* Nav Icons List - No scrollbar track ensures exact horizontal center alignment */}
      <div className="flex-1 w-full overflow-y-auto py-2.5 space-y-1 no-scrollbar flex flex-col items-center">
        {navSections.map((section, sIdx) => (
          <div key={sIdx} className="w-full flex flex-col items-center space-y-1">
            {sIdx > 0 && <div className="w-6 h-[1px] bg-slate-200/80 my-1 mx-auto" />}
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = currentModule === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item.id)}
                  className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer mx-auto ${
                    isActive
                      ? 'bg-lime-200/90 text-lime-950 font-bold shadow-2xs ring-1 ring-lime-400'
                      : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                  title={`${item.label} (${section.title})`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-lime-900' : 'text-slate-500'}`} />
                  {item.badge ? (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-600 ring-2 ring-white" />
                  ) : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Bottom Sign Out */}
      <div className="pt-2 border-t border-slate-100 flex items-center justify-center w-full shrink-0">
        <button
          onClick={handleSignOut}
          className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer mx-auto"
          title="Sign Out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  // 2. Expanded Sidebar View (Full Width)
  const renderSidebarBody = (isMobile = false) => (
    <>
      {/* Brand Header */}
      <div className={`p-4 pb-3 shrink-0 ${isMobile ? 'pt-[max(1rem,env(safe-area-inset-top))]' : ''}`}>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/bookstayo_logo.svg"
              alt="StayFlow Logo"
              className="h-8 w-auto max-w-[140px] object-contain"
            />
            <span className="text-[9px] font-black text-lime-800 bg-lime-100 border border-lime-200 px-1.5 py-0.5 rounded-md uppercase tracking-wider shrink-0">
              PMS
            </span>
          </div>

          {isMobile && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              title="Close navigation"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Navigation Groups */}
      <div className="flex-1 overflow-y-auto min-h-0 custom-scrollbar overscroll-contain px-3 py-2 space-y-4">
        {navSections.map((section, idx) => (
          <div key={idx} className="space-y-1">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-1">
              {section.title}
            </div>
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = currentModule === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item.id)}
                  className={`w-full flex items-center justify-between px-3 rounded-xl font-semibold transition-all cursor-pointer ${
                    isMobile ? 'min-h-11 py-3 text-sm' : 'py-2 text-xs'
                  } ${
                    isActive
                      ? 'bg-lime-100 text-lime-900 shadow-2xs font-bold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`${isMobile ? 'w-5 h-5' : 'w-4 h-4'} shrink-0 ${isActive ? 'text-lime-700' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge ? (
                    <span className="px-1.5 py-0.2 text-[9px] font-bold bg-rose-600 text-white rounded-full shrink-0">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Footer Profile & Logout */}
      <div className={`p-3 border-t border-slate-100 shrink-0 ${isMobile ? 'pb-[max(0.75rem,env(safe-area-inset-bottom))]' : ''}`}>
        <button
          onClick={handleSignOut}
          className={`w-full flex items-center gap-2 px-3 font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50/80 rounded-xl transition-colors cursor-pointer ${
            isMobile ? 'min-h-11 py-3 text-sm' : 'py-2 text-xs'
          }`}
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* 1. Desktop Sidebar (Expandable / Collapsible) */}
      <aside className={`hidden md:flex ${isCollapsed ? 'w-20' : 'w-64'} bg-white border-r border-slate-100 flex-col h-full shrink-0 select-none z-30 overflow-hidden transition-all duration-300 ease-in-out`}>
        {isCollapsed ? renderCollapsedBody() : renderSidebarBody(false)}
      </aside>

      {/* 2. Mobile Drawer & Backdrop */}
      {isOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          {/* Backdrop overlay */}
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            onClick={onClose}
          />

          {/* Slide-in sidebar drawer */}
          <aside className="relative flex h-full w-full max-w-full flex-col select-none overflow-hidden bg-white shadow-2xl animate-in slide-in-from-left duration-200 sm:w-80 sm:max-w-[85vw]">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}

