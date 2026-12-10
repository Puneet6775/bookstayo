import {
  LayoutDashboard,
  ConciergeBell,
  CalendarDays,
  BedDouble,
  Users,
  MessageSquare,
  Sparkles,
  Target,
  Menu
} from 'lucide-react';
import { hasPermission } from '../../utils/permissions';

const PRIMARY = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard, perm: 'dashboard.view' },
  { id: 'front-desk', label: 'Desk', icon: ConciergeBell, perm: 'bookings.view' },
  { id: 'reservations', label: 'Stays', icon: CalendarDays, perm: 'bookings.view' },
  { id: 'rooms', label: 'Rooms', icon: BedDouble, perm: 'rooms.view' }
];

const FILL = [
  { id: 'guests', label: 'Guests', icon: Users, perm: 'guests.view' },
  { id: 'communications', label: 'Inbox', icon: MessageSquare, perm: 'communications.view' },
  { id: 'housekeeping', label: 'HK', icon: Sparkles, perm: 'housekeeping.view' },
  { id: 'leads', label: 'Leads', icon: Target, perm: 'leads.view' }
];

export function MobileTabBar({ currentModule, onSelectModule, onOpenMore, adminUser, unread = 0 }) {
  const allowed = [...PRIMARY, ...FILL].filter((item) => hasPermission(adminUser, item.perm));
  const tabs = allowed.slice(0, 4);
  const activeInTabs = tabs.some((item) => item.id === currentModule);

  return (
    <nav className="crm-tabbar md:hidden" aria-label="Primary">
      <div className="flex">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = currentModule === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectModule(tab.id)}
              className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 ${
                active ? 'text-lime-800' : 'text-slate-500'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon className={`h-5 w-5 ${active ? 'text-lime-700' : 'text-slate-400'}`} />
              <span className="text-[10px] font-bold leading-none">{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={onOpenMore}
          className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 ${
            activeInTabs ? 'text-slate-500' : 'text-lime-800'
          }`}
          aria-label="More sections"
        >
          <span className="relative">
            <Menu className={`h-5 w-5 ${activeInTabs ? 'text-slate-400' : 'text-lime-700'}`} />
            {unread > 0 && currentModule !== 'communications' ? (
              <span className="absolute -right-1.5 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-rose-600 px-0.5 text-[8px] font-bold text-white">
                {unread > 9 ? '9+' : unread}
              </span>
            ) : null}
          </span>
          <span className="text-[10px] font-bold leading-none">More</span>
        </button>
      </div>
    </nav>
  );
}
