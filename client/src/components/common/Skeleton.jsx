import React from 'react';

/**
 * Base primitive Skeleton component with pulsing animation and subtle shimmer
 */
export function Skeleton({ className = '', style = {}, rounded = 'rounded-xl', ...props }) {
  return (
    <div
      className={`animate-pulse bg-slate-200/80 dark:bg-slate-700/60 ${rounded} ${className}`}
      style={style}
      {...props}
    />
  );
}

/**
 * Skeleton container card matching the StayFlow Card aesthetic
 */
export function SkeletonCard({ className = '', children, titleWidth = 'w-36', subtitle = false, action = false }) {
  return (
    <div className={`bg-white rounded-2xl p-5 border border-slate-100 shadow-subtle ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <div className="space-y-1.5">
          <Skeleton className={`h-4 ${titleWidth}`} />
          {subtitle && <Skeleton className="h-2.5 w-24" />}
        </div>
        {action && <Skeleton className="h-7 w-20 rounded-xl" />}
      </div>
      {children}
    </div>
  );
}

/**
 * 1. KPI Top Row Skeletons (5 cards)
 */
export function KPICardsSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {[...Array(5)].map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-2xl p-5 border border-slate-100 shadow-subtle space-y-3"
        >
          <div className="flex items-center justify-between">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="w-8 h-8 rounded-xl" />
          </div>
          <div className="flex items-baseline justify-between pt-1">
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-4 w-12 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * 2. Room Availability Card Skeleton
 */
export function RoomAvailabilitySkeleton() {
  return (
    <SkeletonCard titleWidth="w-36" subtitle action className="h-full">
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="p-3.5 bg-slate-50/70 rounded-2xl border border-slate-100 space-y-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-6 w-12" />
            </div>
          ))}
        </div>
        <Skeleton className="w-full h-2.5 rounded-full" />
        <div className="space-y-3 pt-1">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-4">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="flex-1 h-2 rounded-full" />
              <Skeleton className="h-3 w-10" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonCard>
  );
}

/**
 * 3. Attention Required Card Skeleton
 */
export function AttentionRequiredSkeleton() {
  return (
    <SkeletonCard titleWidth="w-36" action className="h-full">
      <div className="space-y-3">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="p-3 bg-slate-50/80 rounded-xl border border-slate-100 flex items-center justify-between">
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-2.5 w-24" />
            </div>
            <Skeleton className="h-6 w-16 rounded-lg" />
          </div>
        ))}
      </div>
    </SkeletonCard>
  );
}

/**
 * 4. Revenue Overview Card Skeleton
 */
export function RevenueOverviewSkeleton() {
  const heights = ['60%', '75%', '50%', '85%', '68%', '100%', '82%'];
  return (
    <SkeletonCard titleWidth="w-36" action className="h-full">
      <div className="space-y-6">
        <div className="h-44 flex items-end justify-between gap-3 pt-4 px-2">
          {heights.map((h, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
              <Skeleton className="w-full max-w-[28px] rounded-t-lg" style={{ height: h }} />
              <Skeleton className="h-2.5 w-6" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-100">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-2.5 w-12" />
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-2 w-28" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonCard>
  );
}

/**
 * 5. Booking Sources Card Skeleton
 */
export function BookingSourcesSkeleton() {
  return (
    <SkeletonCard titleWidth="w-32" action className="h-full">
      <div className="space-y-3.5">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-2.5 w-24" />
            </div>
            <Skeleton className="w-full h-2 rounded-full" />
          </div>
        ))}
      </div>
    </SkeletonCard>
  );
}

/**
 * 6. Trends & Stats Skeleton
 */
export function TrendsStatsSkeleton() {
  return (
    <SkeletonCard titleWidth="w-32" action className="h-full">
      <div className="flex items-center justify-between gap-4 py-2">
        <div className="w-32 h-32 rounded-full border-8 border-slate-200 animate-pulse flex items-center justify-center shrink-0">
          <Skeleton className="w-16 h-16 rounded-full" />
        </div>
        <div className="flex-1 space-y-2.5">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Skeleton className="w-2.5 h-2.5 rounded-full" />
                <Skeleton className="h-3 w-16" />
              </div>
              <Skeleton className="h-3 w-8" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonCard>
  );
}

/**
 * 7. Guest Satisfaction Skeleton
 */
export function GuestSatisfactionSkeleton() {
  return (
    <SkeletonCard titleWidth="w-44" action className="h-full flex flex-col justify-between">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1.5">
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-2.5 w-28" />
          </div>
          <div className="space-y-1.5 text-right">
            <Skeleton className="h-3 w-28 ml-auto" />
            <Skeleton className="h-3 w-28 ml-auto" />
            <Skeleton className="h-3 w-28 ml-auto" />
          </div>
        </div>
        <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-2.5 w-36" />
        </div>
      </div>
    </SkeletonCard>
  );
}

/**
 * 8. Today's Bookings Table Skeleton
 */
export function TodaysBookingsTableSkeleton() {
  return (
    <SkeletonCard titleWidth="w-48" action className="h-full">
      <div className="overflow-x-auto -mx-5 -my-2">
        <div className="p-4 space-y-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0 gap-4">
              <div className="flex items-center gap-3 w-44">
                <Skeleton className="w-8 h-8 rounded-full shrink-0" />
                <div className="space-y-1">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-2 w-16" />
                </div>
              </div>
              <Skeleton className="h-3 w-20 hidden sm:block" />
              <Skeleton className="h-3 w-28 hidden md:block" />
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-4 w-16 ml-auto" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonCard>
  );
}

/**
 * Complete Full Dashboard Skeleton Layout
 */
export function DashboardSkeleton() {
  return (
    <div className="space-y-6 pb-12">
      {/* 1. Top 5 KPI Stat Cards */}
      <KPICardsSkeleton />

      {/* 2. Room Availability (Left) & Attention Required (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <RoomAvailabilitySkeleton />
        </div>
        <div className="lg:col-span-5">
          <AttentionRequiredSkeleton />
        </div>
      </div>

      {/* 3. Revenue Overview (Left) & Booking Sources (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <RevenueOverviewSkeleton />
        </div>
        <div className="lg:col-span-5">
          <BookingSourcesSkeleton />
        </div>
      </div>

      {/* 4. Trends & Stats + Guest Satisfaction (Left) & Today's Bookings Table (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-6">
          <TrendsStatsSkeleton />
          <GuestSatisfactionSkeleton />
        </div>
        <div className="lg:col-span-7">
          <TodaysBookingsTableSkeleton />
        </div>
      </div>

      {/* 5. 3-Column Ops Row Skeletons */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[...Array(3)].map((_, i) => (
          <SkeletonCard key={i} titleWidth="w-36" className="h-52">
            <div className="space-y-3 pt-2">
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-8 w-full rounded-xl" />
            </div>
          </SkeletonCard>
        ))}
      </div>

      {/* 6. 2-Column Bottom Row Skeletons */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SkeletonCard titleWidth="w-36" className="h-44">
          <div className="space-y-3 pt-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="h-3 w-4/6" />
          </div>
        </SkeletonCard>
        <SkeletonCard titleWidth="w-36" className="h-44">
          <div className="space-y-3 pt-2">
            <Skeleton className="h-8 w-full rounded-xl" />
            <Skeleton className="h-8 w-full rounded-xl" />
          </div>
        </SkeletonCard>
      </div>
    </div>
  );
}

/**
 * Universal Table / Module Page Skeleton (used for Bookings, Rooms, Invoices, Guests, etc.)
 */
export function TablePageSkeleton({ title = 'Loading Module', count = 7 }) {
  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-3 w-72" />
        </div>
        <Skeleton className="h-9 w-36 rounded-xl" />
      </div>

      {/* 3-4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="p-5 bg-white rounded-2xl border border-slate-100 shadow-subtle space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-2.5 w-20" />
          </div>
        ))}
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-subtle overflow-hidden">
        {/* Search & Filter Toolbar */}
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <Skeleton className="h-8 w-64 rounded-xl" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-20 rounded-xl" />
            <Skeleton className="h-8 w-20 rounded-xl" />
          </div>
        </div>

        {/* Animated Table Rows */}
        <div className="divide-y divide-slate-100">
          {[...Array(count)].map((_, i) => (
            <div key={i} className="p-4 px-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 w-1/4">
                <Skeleton className="w-9 h-9 rounded-xl shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-2.5 w-16" />
                </div>
              </div>
              <Skeleton className="h-3 w-28 hidden sm:block" />
              <Skeleton className="h-3 w-24 hidden md:block" />
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-4 w-16 ml-auto" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Grid View Skeleton for Rooms / Properties
 */
export function RoomGridSkeleton() {
  return (
    <div className="space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-3 w-64" />
        </div>
        <Skeleton className="h-9 w-32 rounded-xl" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
        {[...Array(12)].map((_, i) => (
          <div key={i} className="p-4 bg-white rounded-2xl border border-slate-100 shadow-subtle space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-10" />
              <Skeleton className="h-4 w-14 rounded-full" />
            </div>
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-2 w-16" />
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <Skeleton className="h-3 w-12" />
              <Skeleton className="h-3 w-8" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
