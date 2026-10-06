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
