import { Search, Plus, Bell, MessageSquare, Command, Building2, Crown, ShieldCheck, User, ChevronDown, Menu } from 'lucide-react';
import { Button } from '../common/Button';

export function Header({
  moduleTitle = 'Dashboard',
  mobileTitle,
  breadcrumbs = 'Operations / Overview',
  onOpenSearch,
  onOpenNewBooking,
  onOpenNotifications,
  onOpenMessages,
  unreadNotifs = 3,
  unreadMsgs = 0,
  adminUser = null,
  onOpenProfile,
  onLogout,
  hotels = [],
  selectedHotelId = 'ALL',
  onSelectHotel,
  canCreateBooking = true,
  onToggleMobileNav,
  onToggleNav,
  isSidebarCollapsed = false
}) {
  const isSuperadmin = String(adminUser?.role || '').toLowerCase().replace(/\s+/g, '') === 'superadmin' || adminUser?.isOwner;
  const isHotelAdmin = adminUser?.role === 'Admin';

  const currentHotelName = () => {
    if (selectedHotelId === 'ALL') return 'All Properties (Group Overview)';
    const match = hotels.find(h => String(h.hotelId) === String(selectedHotelId) || String(h.id) === String(selectedHotelId));
    return match ? match.name : (adminUser?.hotelName || 'Selected Property');
  };

  const handleToggle = () => {
    if (onToggleNav) onToggleNav();
    else if (onToggleMobileNav) onToggleMobileNav();
  };

  return (
    <header className="bg-white border-b border-slate-100 shrink-0 sticky top-0 z-20 max-w-full">
      <div className="flex h-14 sm:h-16 items-center justify-between gap-2 px-2.5 sm:px-4 md:px-6">
      {/* 1. Universal Toggle Button + Breadcrumbs & Title */}
      <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={handleToggle}
          className="-ml-1 inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          title={isSidebarCollapsed ? "Expand Sidebar (Ctrl+B)" : "Collapse Sidebar"}
          aria-label="Toggle navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="text-[10px] font-semibold text-slate-400 leading-tight truncate hidden md:block">
            {breadcrumbs}
          </div>
          <h2 className="truncate text-base font-extrabold leading-snug tracking-tight text-slate-900 sm:text-base lg:text-lg">
            <span className="md:hidden">{mobileTitle || moduleTitle}</span>
            <span className="hidden md:inline">{moduleTitle}</span>
          </h2>
        </div>
      </div>

      {/* 2. Hotel & Tenant Switcher / Indicator */}
      <div className="hidden md:flex items-center gap-1 sm:gap-2 min-w-0 shrink-0">
        {isSuperadmin ? (
          <div className="relative flex items-center min-w-0">
            <div className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 bg-lime-50/80 border border-lime-200/90 rounded-xl text-xs shadow-2xs min-w-0">
              <Building2 className="w-3.5 h-3.5 text-lime-700 shrink-0" />
              <span className="text-[10px] font-black uppercase tracking-wider text-lime-800 shrink-0 hidden lg:inline">
                Property:
              </span>
              <select
                id="header-hotel-switcher"
                value={selectedHotelId || 'ALL'}
                onChange={(e) => onSelectHotel && onSelectHotel(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer pr-1 max-w-[100px] sm:max-w-[140px] md:max-w-[190px] truncate"
                title="Superadmin Group Switcher: select an individual hotel or view consolidated Group Overview"
              >
                <option value="ALL">🏢 All Hotels (Group)</option>
                {hotels.map((h) => (
                  <option key={h.hotelId || h.id} value={String(h.hotelId || h.id)}>
                    🏨 {h.name} (#{h.hotelId || h.id})
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs min-w-0">
            <Building2 className="w-3.5 h-3.5 text-slate-600 shrink-0" />
            <div className="flex flex-col text-left min-w-0">
              <span className="text-[11px] font-black text-slate-900 leading-tight max-w-[90px] sm:max-w-[140px] md:max-w-[180px] truncate">
                {adminUser?.hotelName || currentHotelName()}
              </span>
              <span className="text-[9px] font-bold text-slate-400 leading-tight hidden sm:block truncate">
                {adminUser?.designation || (adminUser?.role === 'Admin' ? 'Hotel Administrator' : 'Staff Member')}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 3. Center Search bar (Fluid & Auto-Hiding on Smaller Screens) */}
      <div className="flex-1 max-w-[220px] 2xl:max-w-xs mx-1 hidden xl:block min-w-0">
        <button
          onClick={onOpenSearch}
          className="w-full flex items-center justify-between px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100/90 border border-slate-200/80 rounded-xl text-left text-slate-400 transition-all text-xs group shadow-2xs"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-colors shrink-0" />
            <span className="font-medium text-slate-400 group-hover:text-slate-600 truncate text-[11px]">
              Search folios, guests...
            </span>
          </div>
          <kbd className="hidden 2xl:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-mono text-slate-400 bg-white border border-slate-200 rounded-md shrink-0">
            <Command className="w-2.5 h-2.5" /> K
          </kbd>
        </button>
      </div>

      {/* 4. Right Controls */}
      <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 xl:hidden"
          title="Search"
          aria-label="Search"
        >
          <Search className="h-4 w-4" />
        </button>
        {/* + New Reservation Action Button */}
        {canCreateBooking && (
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={onOpenNewBooking}
            className="hidden md:inline-flex font-bold shadow-xs shadow-lime-200 text-xs px-2 sm:px-2.5 py-1.5 shrink-0"
          >
            <span className="hidden xl:inline">New Reservation</span>
            <span className="hidden sm:inline xl:hidden">Reserve</span>
          </Button>
        )}

        {/* Notifications Icon */}
        <button
          onClick={onOpenNotifications}
          className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          title="Notifications"
          aria-label="Notifications"
        >
          <Bell className="w-4 h-4" />
          {unreadNotifs > 0 && (
            <span className="absolute top-1 right-1 w-3.5 h-3.5 bg-lime-500 text-white text-[9px] font-extrabold rounded-full flex items-center justify-center ring-2 ring-white">
              {unreadNotifs}
            </span>
          )}
        </button>

        {/* Messages Icon */}
        <button
          onClick={onOpenMessages}
          className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          title="Guest Messages"
          aria-label="Guest messages"
        >
          <MessageSquare className="w-4 h-4" />
          {unreadMsgs > 0 && (
            <span className="absolute top-1 right-1 w-3.5 h-3.5 bg-rose-600 text-white text-[9px] font-extrabold rounded-full flex items-center justify-center ring-2 ring-white">
              {unreadMsgs}
            </span>
          )}
        </button>

        {/* Admin Profile with Role Specific Symbol & Quick Logout */}
        {adminUser && (
          <div className="flex items-center gap-1.5 pl-1.5 sm:pl-2 border-l border-slate-200 shrink-0">
            <button
              type="button"
              onClick={onOpenProfile}
              className="flex items-center gap-1.5 py-1 px-1.5 sm:px-2 bg-slate-50 hover:bg-slate-100/90 rounded-xl border border-slate-200/60 hover:border-lime-500/50 transition-all cursor-pointer group text-left shadow-2xs"
              title={`Logged in as ${adminUser?.name} (${isSuperadmin ? '👑 Superadmin Owner' : isHotelAdmin ? '🛡️ Hotel Admin' : '👤 Hotel Staff'})`}
            >
              <div className="relative shrink-0">
                <img
                  src={adminUser?.avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80"}
                  alt={adminUser?.name || "User"}
                  className="w-7 h-7 rounded-full object-cover ring-2 ring-white group-hover:ring-lime-500 transition-all shadow-2xs"
                />
                <span className="absolute bottom-0 right-0 w-2 h-2 bg-emerald-500 border border-white rounded-full" />
              </div>
              <div className="hidden md:block text-left min-w-0">
                <div className="flex items-center gap-1">
                  <span className="text-xs font-bold text-slate-800 group-hover:text-slate-950 max-w-[85px] lg:max-w-[110px] truncate leading-tight">
                    {adminUser?.name || "User"}
                  </span>
                  {isSuperadmin ? (
                    <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" title="👑 Superadmin Owner / Hotel Group" />
                  ) : isHotelAdmin ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" title="🛡️ Hotel Admin" />
                  ) : (
                    <User className="w-3.5 h-3.5 text-blue-500 shrink-0" title="👤 Hotel Staff" />
                  )}
                </div>
                <div className="text-[10px] text-slate-400 group-hover:text-lime-700 font-semibold truncate leading-tight max-w-[100px] lg:max-w-[120px]">
                  <span>
                    {isSuperadmin
                      ? '👑 Superadmin'
                      : isHotelAdmin
                      ? '🛡️ Hotel Admin'
                      : `👤 ${adminUser?.designation || adminUser?.role}`}
                  </span>
                </div>
              </div>
            </button>
          </div>
        )}
      </div>
      </div>

      <div className="px-3 pb-2.5 md:hidden">
        {isSuperadmin ? (
          <label className="flex w-full min-w-0 items-center gap-2 rounded-xl border border-lime-200 bg-lime-50 px-3 py-2">
            <Building2 className="h-4 w-4 shrink-0 text-lime-700" />
            <select
              value={selectedHotelId || 'ALL'}
              onChange={(e) => onSelectHotel && onSelectHotel(e.target.value)}
              className="min-w-0 flex-1 bg-transparent text-sm font-bold text-slate-800 outline-none"
              aria-label="Property"
            >
              <option value="ALL">All hotels</option>
              {hotels.map((h) => (
                <option key={h.hotelId || h.id} value={String(h.hotelId || h.id)}>
                  {h.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <Building2 className="h-4 w-4 shrink-0 text-slate-500" />
            <span className="truncate text-sm font-bold text-slate-800">
              {adminUser?.hotelName || currentHotelName()}
            </span>
          </div>
        )}
      </div>
    </header>
  );
}
