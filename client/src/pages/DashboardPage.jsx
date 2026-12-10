import React from 'react';
import { KPICards } from '../components/dashboard/KPICards';
import { RoomAvailabilityCard } from '../components/dashboard/RoomAvailabilityCard';
import { AttentionRequiredCard } from '../components/dashboard/AttentionRequiredCard';
import { RevenueOverviewCard } from '../components/dashboard/RevenueOverviewCard';
import { BookingSourcesCard } from '../components/dashboard/BookingSourcesCard';
import { TrendsStatsCard } from '../components/dashboard/TrendsStatsCard';
import { TodaysBookingsTable } from '../components/dashboard/TodaysBookingsTable';
import { HousekeepingRealtimeCard } from '../components/dashboard/HousekeepingRealtimeCard';
import { UrgentTasksCard } from '../components/dashboard/UrgentTasksCard';
import { GuestProfileInsightsCard } from '../components/dashboard/GuestProfileInsightsCard';
import { EnquiryConversionCard } from '../components/dashboard/EnquiryConversionCard';
import { GuestMessagesCard } from '../components/dashboard/GuestMessagesCard';
import { QuickOperationLaunchers } from '../components/dashboard/QuickOperationLaunchers';
import { DashboardSkeleton } from '../components/common/Skeleton';

export function DashboardPage({
  isLoading = false,
  summary = {},
  hotelScopeName = '',
  hotels = [],
  selectedHotelId = 'ALL',
  onSelectHotel = null,
  isSuperadmin = false,
  currentUser = null,
  onSelectBooking,
  onSelectRoom,
  onResolveAttention,
  onToggleTask,
  onAddTask,
  onOpenHousekeeping,
  onManageLeads,
  onOpenMessages,
  onQuickAction
}) {
  if (isLoading || !summary || Object.keys(summary).length === 0) {
    return <DashboardSkeleton />;
  }

  const stats = summary.stats || {};

  return (
    <div className="space-y-6 pb-12">
      {/* Hotel Context Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-white border border-slate-200/90 rounded-2xl shadow-2xs">
        <div className="flex min-w-0 items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-lime-50 border border-lime-200 flex items-center justify-center text-lime-800 text-lg shrink-0">
            🏨
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-black text-slate-900 tracking-tight">
                {isSuperadmin
                  ? (selectedHotelId === 'ALL' || !selectedHotelId ? 'Consolidated Group Dashboard' : `${hotelScopeName || 'Property'} Dashboard`)
                  : `${currentUser?.hotelName || hotelScopeName || 'My Hotel'} Dashboard`}
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-lime-100 text-lime-800 border border-lime-300">
                {isSuperadmin ? (selectedHotelId === 'ALL' || !selectedHotelId ? 'Group Overview' : 'Hotel Specific') : 'Hotel Property'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 font-medium">
              {isSuperadmin
                ? 'Superadmin overview: Monitoring live occupancy, folios, leads and arrivals across properties'
                : `Active Operations Desk for ${currentUser?.hotelName || 'this property'}`}
            </p>
          </div>
        </div>

        {isSuperadmin && hotels && hotels.length > 0 && (
          <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
            <span className="text-[11px] font-bold text-slate-500 hidden sm:inline">Switch Property:</span>
            <div className="flex w-full min-w-0 items-center gap-1.5 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:w-auto sm:py-1.5">
              <select
                value={selectedHotelId || 'ALL'}
                onChange={(e) => onSelectHotel && onSelectHotel(e.target.value)}
                className="w-full min-w-0 bg-transparent font-bold text-slate-800 outline-none cursor-pointer text-xs"
              >
                <option value="ALL">🏢 All Hotels (Consolidated)</option>
                {hotels.map((h) => (
                  <option key={h.hotelId || h.id} value={String(h.hotelId || h.id)}>
                    🏨 {h.name} (#{h.hotelId || h.id})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* 1. Top 5 KPI Stat Cards */}
      <KPICards
        stats={stats}
        onSelectKPI={(kpi) => {
          if (kpi === 'check-in' || kpi === 'check-out') onQuickAction && onQuickAction('checkout');
          else if (kpi === 'revenue') onQuickAction && onQuickAction('print-folio');
          else if (kpi === 'occupancy') onQuickAction && onQuickAction('rooms');
          else if (kpi === 'new-bookings') onQuickAction && onQuickAction('reservations');
        }}
      />

      {/* 2. Room Availability (Left) & Attention Required (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <RoomAvailabilityCard
            summary={summary.roomSummary}
            forecast={stats.forecast}
            onViewGrid={() => onQuickAction && onQuickAction('rooms')}
          />
        </div>
        <div className="lg:col-span-5">
          <AttentionRequiredCard
            issues={summary.attentionRequired}
            onResolveIssue={onResolveAttention}
          />
        </div>
      </div>

      {/* 3. Revenue Overview (Left) & Booking Sources (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <RevenueOverviewCard
            chartData={summary.revenueChart}
            stats={stats}
          />
        </div>
        <div className="lg:col-span-5">
          <BookingSourcesCard
            sources={summary.bookingSources}
          />
        </div>
      </div>

      {/* 4. Trends & Stats (Left 4 cols) & Today's Bookings Table (Right 8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4">
          <TrendsStatsCard trends={summary.trendsStats} />
        </div>
        <div className="lg:col-span-8">
          <TodaysBookingsTable
            bookings={summary.todaysBookings}
            onSelectBooking={onSelectBooking}
            onSelectRoom={onSelectRoom}
          />
        </div>
      </div>

      {/* 5. 3-Column Ops Row: Housekeeping Realtime, Urgent PMS Tasks, Guest Profile Insights */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <HousekeepingRealtimeCard
          housekeeping={summary.housekeeping}
          onOpenDesk={onOpenHousekeeping}
        />
        <UrgentTasksCard
          tasks={summary.tasks}
          onToggleTask={onToggleTask}
          onAddTask={onAddTask}
        />
        <GuestProfileInsightsCard
          insights={summary.guestInsights}
          onSelectProfile={(p) => onQuickAction && onQuickAction('guests')}
        />
      </div>

      {/* 6. 2-Column Bottom Row: Enquiry Conversion & Guest Messages */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <EnquiryConversionCard
          funnel={summary.leadsFunnel}
          onManageLeads={onManageLeads}
        />
        <GuestMessagesCard
          messages={summary.guestMessages}
          onOpenMessageCenter={onOpenMessages}
        />
      </div>

      {/* 7. Bottom Sticky PMS Quick Operation Launchers */}
      <QuickOperationLaunchers
        onNewBooking={() => onQuickAction && onQuickAction('new-booking')}
        onWalkIn={() => onQuickAction && onQuickAction('walk-in')}
        onKeyAssigner={() => onQuickAction && onQuickAction('key-assigner')}
        onCheckoutDesk={() => onQuickAction && onQuickAction('checkout')}
        onLogPayment={() => onQuickAction && onQuickAction('log-payment')}
        onPrintFolio={() => onQuickAction && onQuickAction('print-folio')}
        onMaintenanceIssue={() => onQuickAction && onQuickAction('maintenance-issue')}
        onHousekeeperDispatch={() => onQuickAction && onQuickAction('hk-dispatch')}
      />
    </div>
  );
}
