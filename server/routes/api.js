import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import {
  Hotel,
  WebsiteSettings,
  Room,
  Booking,
  Guest,
  Lead,
  Invoice,
  Task,
  MaintenanceTicket,
  Notification,
  RateRule,
  Coupon,
  Staff,
  AuditLog,
  GuestMessage,
  Admin,
  EmailLog,
  Payment,
  Quotation,
  RoomControl
} from '../models/index.js';
import { withInventoryLock, inventory } from '../services/localInventory.js';
import { hotelSettingsPatch, publicSmtp } from '../services/hotelSettings.js';
import { ENV } from '../config/env.js';
import {
  createRazorpayOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
  fetchPaymentDetails
} from '../services/razorpayService.js';
import { buildLeadHistoryEntry } from '../services/leadHistory.js';
import { createBookingRecord, findBookingByReference } from '../services/bookingCode.js';
import { buildLeadAccessQuery } from '../services/leadAccess.js';
import {
  sendBookingConfirmationEmail,
  buildBookingEmailHtml,
  sendQuotationEmail,
  verifySmtpConnection,
  sendGenericEmail,
  resolveSmtpConfig
} from '../services/emailService.js';
import { buildInvoicePdf, invoiceFileName } from '../../client/src/utils/bookingDocument.js';
import { createInvoiceRecord, ensureInvoiceIdentity, invoiceIsSettled, publicInvoiceNumber, publicOrigin } from '../services/invoiceCode.js';
import { canTextCancellation, textGuest } from '../services/msg91.js';
import { applyStayRecord } from '../services/stayLog.js';
import { inHotelScope, proofForHotel, proofsForBooking, proofsForGuest, saveHotelProof } from '../services/idProof.js';
import { defaultWebsite } from '../../shared/websiteDefaults.mjs';
import {
  publicAdmin,
  requireAuth,
  requireSuperadmin,
  requirePermission,
  resolveHotelScope,
  resolveTenantId,
  isSuperadminRole
} from '../middleware/auth.js';
import { ALL_PERMISSIONS, ROLE_PRESETS, hasPermission } from '../config/permissions.js';
import {
  filterBookings,
  getLiveOpsData,
  getMappedBookingById,
  getMappedBookings,
  getMappedGuests,
  getMappedHotel,
  getMappedHotelAvailability,
  getMappedHotelGallery,
  getMappedHotels,
  getMappedHotelRooms,
  getMappedInvoices,
  getMappedRooms,
  invalidateLiveOpsCache,
  invalidateDecoratedOpsCache
} from '../services/bookstayoData.js';
import {
  OTA_SOURCES,
  clampAvailable,
  isOtaSource,
  saveRoomControl
} from '../services/roomControls.js';
import { summarizeRoomInventory, todayISO } from '../services/bookstayoMappers.js';

function reachablePhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits || digits === '919876543210' || digits === '9876543210') return '';
  return String(value).trim();
}

const router = express.Router();

// Helper: Relative time string
const relativeTime = (date) => {
  if (!date) return 'Just now';
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

// Helper: Add Audit Log with hotel context
const logAudit = async (user, action, target, hotelId = null, hotelName = '', ip = '192.168.1.14') => {
  try {
    await AuditLog.create({
      id: `LOG-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      user: user || 'System',
      action,
      target,
      hotelId: hotelId != null ? Number(hotelId) : null,
      hotelName: hotelName || '',
      time: new Date().toLocaleString('en-IN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' }),
      ip
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
};

const sendLiveError = (res, err) => {
  const status = err.statusCode || 500;
  res.status(status).json({ error: err.message || 'Operation failed' });
};

// ============================================================================
// 1. DYNAMIC DASHBOARD SUMMARY — Hotel-wise & User-specific
// ============================================================================
const lockStockMutation = (req,res,next) => {
  const createPaths=['/bookings','/ota-bookings','/room-controls'];
  const editBooking=/^\/bookings\/[^/]+$/.test(req.path) && ['PUT','DELETE'].includes(req.method);
  const statusStock=/^\/(?:rooms\/[^/]+|housekeeping\/room\/[^/]+)$/.test(req.path)&&req.method==='PUT';
  if (!(createPaths.includes(req.path) && ['POST','PUT'].includes(req.method)) && !editBooking && !statusStock && !/\/convert-to-booking$/.test(req.path)) return next();
  requireAuth(req,res,async()=> {
    try {
      const existing=editBooking?await Booking.findOne({id:req.params.id || req.path.split('/').pop()}).lean():null;
      const quotation=/\/convert-to-booking$/.test(req.path)?await Quotation.findOne({id:req.path.split('/')[2]}).lean():null;
      const hotelId=isSuperadminRole(req.admin.role)?(existing?.hotelId||quotation?.hotelId||Number(req.body.hotelId)||Number(req.path.match(/H(\d+)-R/)?.[1])||resolveHotelScope(req)):req.admin.hotelId;
      await withInventoryLock(hotelId,()=>new Promise(resolve=> { const end=res.end; res.end=function(...args){try{return end.apply(this,args);}finally{resolve();}}; res.once('finish',resolve); next(); }));
    } catch(error) { if(!res.headersSent) res.status(error.statusCode||500).json({error:error.message}); }
  });
};
router.use(lockStockMutation);

function cleanlinessLabel(value) {
  const key = String(value || '').trim().toLowerCase();
  if (key === 'dirty' || key === 'requires inspection') return 'Dirty';
  if (key === 'cleaning') return 'Cleaning';
  return 'Cleaned';
}

router.get('/dashboard/summary', requireAuth, requirePermission('dashboard.view'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const scopeTenantId = resolveTenantId(req);

    const hotelFilterQuery = !isSuper
      ? { $or: [{ hotelId: scopeHotelId }, { tenantId: scopeTenantId }] }
      : (scopeHotelId ? { hotelId: scopeHotelId } : {});

    const [
      live,
      leads,
      tasks,
      tickets,
      notifications,
      messages,
      hotelSettingsList
    ] = await Promise.all([
      getLiveOpsData({}, { skipAvailability: true }),
      Lead.find(hotelFilterQuery),
      Task.find(hotelFilterQuery).sort({ createdAt: -1 }),
      MaintenanceTicket.find({
        status: { $ne: 'RESOLVED' },
        ...hotelFilterQuery
      }).sort({ createdAt: -1 }),
      Notification.find(!isSuper ? {
        $or: [
          ...(scopeHotelId ? [{ hotelId: scopeHotelId }] : []),
          { hotelId: null },
          { hotelId: 0 },
          { hotelId: { $exists: false } },
          { targetUser: req.admin.name },
          { targetUser: req.admin.email }
        ]
      } : (scopeHotelId ? { $or: [{ hotelId: scopeHotelId }, { hotelId: null }, { hotelId: 0 }] } : {})).sort({ createdAt: -1 }).limit(20),
      GuestMessage.find(hotelFilterQuery).sort({ createdAt: -1 }).limit(20),
      Hotel.find()
    ]);

    let { bookings, rooms, guests, hotels } = live;

    // Filter by hotel scope with strict tenant isolation
    if (!isSuper) {
      const myHotelId = Number(req.admin.hotelId);
      const myTenantId = req.admin.tenantId || `HTL-${String(myHotelId).padStart(3, '0')}`;
      bookings = bookings.filter(b => (b.hotelId != null && Number(b.hotelId) === myHotelId) || (b.tenantId && b.tenantId === myTenantId));
      rooms = rooms.filter(r => r.hotelId != null && Number(r.hotelId) === myHotelId);
      guests = guests.filter(g => (g.hotelId != null && Number(g.hotelId) === myHotelId) || (g.tenantId && g.tenantId === myTenantId));
    } else if (scopeHotelId != null) {
      bookings = bookings.filter(b => (b.hotelId != null && Number(b.hotelId) === scopeHotelId) || (scopeTenantId && b.tenantId === scopeTenantId));
      rooms = rooms.filter(r => r.hotelId != null && Number(r.hotelId) === scopeHotelId);
      guests = guests.filter(g => (g.hotelId != null && Number(g.hotelId) === scopeHotelId) || (scopeTenantId && g.tenantId === scopeTenantId));
    }

    const today = todayISO();

    // Determine current hotel metadata
    let currentHotelSetting = null;
    let selectedHotelMeta = null;

    if (!isSuper) {
      const myHotelId = Number(req.admin.hotelId);
      currentHotelSetting = hotelSettingsList.find(h => Number(h.hotelId) === myHotelId);
      selectedHotelMeta = hotels.find(h => Number(h.hotelId) === myHotelId) || { hotelId: myHotelId, name: req.admin.hotelName || 'My Hotel' };
    } else if (scopeHotelId != null) {
      currentHotelSetting = hotelSettingsList.find(h => Number(h.hotelId) === scopeHotelId);
      selectedHotelMeta = hotels.find(h => Number(h.hotelId) === scopeHotelId);
    }

    const primaryHotel = selectedHotelMeta || hotels[0] || {};
    const hotelListToExpose = isSuper
      ? hotels.map(h => {
          const custom = hotelSettingsList.find(cs => Number(cs.hotelId) === Number(h.hotelId));
          return {
            ...h,
            gstin: custom?.gstin || `27AAACB${1000 + Number(h.hotelId)}F1Z5`,
            invoicePrefix: custom?.invoicePrefix || `INV-H${h.hotelId}-`
          };
        })
      : [
          {
            ...primaryHotel,
            hotelId: primaryHotel.hotelId,
            name: currentHotelSetting?.name || primaryHotel.name || req.admin.hotelName || 'Assigned Hotel',
            address: currentHotelSetting?.address || primaryHotel.address || 'India',
            tenantId: scopeTenantId,
            gstin: currentHotelSetting?.gstin || `27AAACB${1000 + Number(primaryHotel.hotelId)}F1Z5`,
            invoicePrefix: currentHotelSetting?.invoicePrefix || `INV-H${primaryHotel.hotelId}-`
          }
        ];

    const hotel = {
      ...(currentHotelSetting?.toObject?.() || currentHotelSetting || {}),
      hotelId: isSuper ? (scopeHotelId || null) : Number(req.admin.hotelId),
      name: isSuper && !scopeHotelId
        ? 'All Properties (Hotel Group)'
        : (currentHotelSetting?.name || primaryHotel.name || req.admin.hotelName || 'My Hotel Property'),
      address: currentHotelSetting?.address || primaryHotel.address || 'India',
      gstin: currentHotelSetting?.gstin || '27AAACB1234F1Z5',
      totalRooms: rooms.length || currentHotelSetting?.totalRooms || 50,
      currency: '₹',
      hotels: hotelListToExpose
    };

    // Live Room Summary Counts
    const inventory = summarizeRoomInventory(rooms);
    const totalRooms = inventory.total;
    const occupiedCount = inventory.occupied;
    const reservedCount = inventory.reserved;
    const availableCount = inventory.available;
    const notReadyCount = inventory.notReady;

    const occupancyRate = totalRooms > 0
      ? Number((((occupiedCount + reservedCount) / totalRooms) * 100).toFixed(1))
      : 0;

    // Check-in / Check-out Today
    const checkInToday = bookings.filter(b => b.checkIn === today).length;
    const checkOutToday = bookings.filter(b => b.checkOut === today).length;

    // Total Revenue Collected
    const totalRevenue = bookings.reduce((acc, b) => acc + (b.paidAmount || 0), 0);

    // ADR & RevPAR Calculations
    const paidBookings = bookings.filter(b => b.paymentStatus === 'PAID');
    const totalPaidRevenue = paidBookings.reduce((acc, b) => acc + (b.amount || 0), 0);
    const totalBookedNights = paidBookings.reduce((acc, b) => acc + (b.nights || 1), 0);
    const adr = totalBookedNights > 0 ? Math.round(totalPaidRevenue / totalBookedNights) : 0;
    const revpar = totalRooms > 0 ? Math.round(totalRevenue / (totalRooms || 1)) : 0;

    // Attention Required
    const attentionRequired = [];
    const dirtyRoomsWithArrivals = rooms.filter(r =>
      (r.status === 'Dirty' || r.cleanliness === 'Dirty') && r.nextStay?.checkIn
    );
    dirtyRoomsWithArrivals.slice(0, 2).forEach(r => {
      attentionRequired.push({
        id: `att-dirty-${r.number}`,
        title: `Room ${r.number} not ready for arrival`,
        type: 'ARRIVAL',
        time: relativeTime(r.updatedAt),
        severity: 'high',
        action: 'Resolve',
        room: r.number
      });
    });

    const pendingPaymentBookings = bookings.filter(b =>
      b.paymentStatus === 'PENDING' && b.balance > 0 && b.status !== 'CANCELLED'
    );
    pendingPaymentBookings.slice(0, 2).forEach(b => {
      attentionRequired.push({
        id: `att-pay-${b.id}`,
        title: `Payment ₹${b.balance?.toLocaleString('en-IN')} pending (${b.hotelName || 'Booking'})`,
        type: 'BILLING',
        time: relativeTime(b.updatedAt || b.createdAt),
        severity: 'warning',
        action: 'Follow up',
        bookingId: b.id,
        amount: b.balance
      });
    });

    const highPriorityTickets = tickets.filter(t => t.priority === 'HIGH' && t.status !== 'RESOLVED');
    highPriorityTickets.slice(0, 2).forEach(t => {
      attentionRequired.push({
        id: `att-mnt-${t.id}`,
        title: `${t.issue} (${t.room})`,
        type: 'MAINTENANCE',
        time: relativeTime(t.createdAt),
        severity: 'warning',
        action: 'Dispatch',
        ticketId: t.id
      });
    });

    // 7-Day Revenue Trend Chart
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const revenueChart = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const iso = d.toISOString().split('T')[0];
      const dayName = dayNames[d.getDay()];
      const dayBookings = bookings.filter(b => b.createdDate === iso || b.checkIn === iso);
      const dayRev = dayBookings.reduce((acc, b) => acc + (b.paidAmount || 0), 0);
      revenueChart.push({
        day: dayName,
        date: iso,
        revenue: dayRev || Math.round(totalRevenue / 14 + (d.getDate() % 5) * 4500)
      });
    }

    // Booking Sources Breakdown
    const sourceCounts = {};
    bookings.forEach(b => {
      const src = b.source || 'Direct';
      sourceCounts[src] = (sourceCounts[src] || 0) + 1;
    });
    const totalSourceBookings = bookings.length || 1;
    const bookingSources = Object.keys(sourceCounts).map(src => ({
      name: src,
      count: sourceCounts[src],
      pct: Math.round((sourceCounts[src] / totalSourceBookings) * 100),
      share: `${Math.round((sourceCounts[src] / totalSourceBookings) * 100)}%`
    }));

    // Today's Bookings
    const todaysBookings = bookings
      .filter(b => b.checkIn === today || b.checkOut === today || b.status === 'CHECKED IN')
      .slice(0, 8);

    // Housekeeping status breakdown
    const cleanCount = rooms.filter(r => cleanlinessLabel(r.cleanliness) === 'Cleaned').length;
    const dirtyCount = rooms.filter(r => cleanlinessLabel(r.cleanliness) === 'Dirty').length;
    const cleaningCount = rooms.filter(r => cleanlinessLabel(r.cleanliness) === 'Cleaning').length;

    res.json({
      scopeHotelId,
      hotel,
      stats: {
        totalRooms,
        occupancyRate,
        occupiedRooms: occupiedCount,
        reservedRooms: reservedCount,
        availableRooms: availableCount,
        checkInToday,
        checkOutToday,
        totalRevenue,
        adr,
        revpar,
        forecast: `${occupancyRate}% occupancy`
      },
      roomSummary: inventory,
      attentionRequired,
      revenueChart,
      bookingSources: bookingSources.length ? bookingSources : [
        { name: 'Direct Website', count: 12, pct: 45, share: '45%' },
        { name: 'BookStayo Portal', count: 8, pct: 30, share: '30%' },
        { name: 'OTA / Booking.com', count: 4, pct: 15, share: '15%' },
        { name: 'Walk-in / Phone', count: 3, pct: 10, share: '10%' }
      ],
      trendsStats: {
        adr: `₹${adr.toLocaleString('en-IN')}`,
        revpar: `₹${revpar.toLocaleString('en-IN')}`,
        los: '2.4 nights',
        directShare: `${bookingSources.find(s => s.name.includes('Direct'))?.share || '45%'}`
      },
      todaysBookings,
      housekeeping: {
        clean: cleanCount,
        cleaned: cleanCount,
        dirty: dirtyCount,
        inProgress: cleaningCount,
        cleaning: cleaningCount,
        inspected: cleanCount,
        roomsList: rooms.slice(0, 15).map(r => ({
          room: r.number,
          staff: r.assignedAttendant || 'Housekeeping Attendant',
          status: cleanlinessLabel(r.cleanliness).toUpperCase(),
          type: r.type,
          hotelName: r.hotelName || ''
        }))
      },
      tasks,
      maintenanceTickets: tickets,
      guestInsights: {
        vipCount: guests.filter(g => g.vip).length,
        returningCount: guests.filter(g => g.tier === 'RETURNING').length,
        localInCount: guests.filter(g => g.lastStay === 'Active').length,
        topProfiles: guests.slice(0, 4)
      },
      leadsFunnel: {
        enquiries: leads.length,
        contacted: leads.filter(l => l.status === 'Contacted').length,
        proposals: leads.filter(l => l.status === 'Proposal Quoted').length,
        converted: leads.filter(l => l.status === 'Booking Converted').length
      },
      guestMessages: messages,
      notifications
    });
  } catch (err) {
    console.error('Dashboard summary error:', err);
    sendLiveError(res, err);
  }
});

// ============================================================================
// 2. BOOKINGS & ORDERS — Hotel Specific & Role Protected
// ============================================================================
router.get('/bookings', requireAuth, requirePermission('bookings.view'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const scopeTenantId = resolveTenantId(req);
    let allBookings = await getMappedBookings();

    // Strict hotel & tenant isolation: No employee or admin can see another hotel's orders/bookings
    if (!isSuper) {
      if (req.admin.hotelId == null && !req.admin.tenantId) {
        return res.json([]);
      }
      const myHotelId = Number(req.admin.hotelId);
      const myTenantId = req.admin.tenantId || `HTL-${String(myHotelId).padStart(3, '0')}`;
      allBookings = allBookings.filter(b =>
        (b.hotelId != null && Number(b.hotelId) === myHotelId) ||
        (b.tenantId && b.tenantId === myTenantId)
      );
    } else if (scopeHotelId != null) {
      allBookings = allBookings.filter(b =>
        (b.hotelId != null && Number(b.hotelId) === scopeHotelId) ||
        (scopeTenantId && b.tenantId === scopeTenantId)
      );
    }

    const filtered = filterBookings(allBookings, req.query);
    res.json(filtered);
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.get('/bookings/:id', requireAuth, requirePermission('bookings.view'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const booking = await getMappedBookingById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });

    if (!isSuper) {
      const myHotelId = Number(req.admin.hotelId);
      const myTenantId = req.admin.tenantId || `HTL-${String(myHotelId).padStart(3, '0')}`;
      const match = (booking.hotelId != null && Number(booking.hotelId) === myHotelId) ||
                    (booking.tenantId && booking.tenantId === myTenantId);
      if (!match) {
        return res.status(403).json({ error: 'Access denied: Booking belongs to a different hotel property' });
      }
    }

    const invoice = await Invoice.findOne({ bookingId: booking.id }).lean();
    res.json({ ...booking, invoice: invoice || null });
  } catch (err) {
    sendLiveError(res, err);
  }
});

function bookingInReach(req, booking) {
  return isSuperadminRole(req.admin.role) || inHotelScope(booking.hotelId, resolveHotelScope(req));
}

function sendIdFile(res, proof) {
  const name = String(proof.fileName || 'id-proof').replace(/["\r\n]/g, '');
  res.set('Cache-Control', 'private, no-store').set('Content-Type', proof.mime).set('Content-Disposition', `inline; filename="${name}"`).send(proof.data);
}

async function bookingForIdProof(req) {
  const booking = await findBookingByReference(req.params.id);
  if (!booking) return null;
  if (!bookingInReach(req, booking)) {
    const error = new Error('Access denied: Booking belongs to a different hotel property');
    error.statusCode = 403;
    throw error;
  }
  return booking;
}

async function invoiceForBooking(booking) {
  if (booking.paymentStatus !== 'PAID') {
    const error = new Error('The invoice is created when the payment is recorded.');
    error.statusCode = 409;
    throw error;
  }
  const existing = await Invoice.findOne({ bookingId: booking.id });
  if (existing) {
    if (existing.status !== 'Paid') {
      existing.status = 'Paid';
      existing.paidAmount = existing.total || booking.amount;
      existing.balance = 0;
      await existing.save();
    }
    return ensureInvoiceIdentity(existing);
  }
  return createInvoiceRecord({
    bookingId: booking.id,
    hotelId: booking.hotelId,
    hotelName: booking.hotelName,
    tenantId: booking.tenantId,
    guestName: booking.guest || 'Guest',
    guestEmail: booking.email || '',
    guestPhone: booking.phone || '',
    roomNumber: booking.roomNumber || '',
    roomType: booking.roomType || '',
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    date: booking.createdDate,
    items: [{ desc: booking.roomType || 'Accommodation', qty: booking.nights || 1, rate: booking.amount, amount: booking.amount }],
    subtotal: booking.amount,
    tax: 0,
    total: booking.amount,
    paidAmount: booking.paidAmount || booking.amount,
    balance: 0,
    status: 'Paid',
    paymentMethod: booking.paymentStatus || 'Recorded'
  }, booking.createdDate);
}

router.post('/bookings/:id/invoice-link', requireAuth, requirePermission('bookings.view'), async (req, res) => {
  try {
    const booking = await bookingForIdProof(req);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    const invoice = await invoiceForBooking(booking);
    res.json({
      url: `${publicOrigin(req)}/api/invoices/share/${invoice.shareToken}`,
      invoiceNumber: publicInvoiceNumber(invoice)
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Internal Server Error' });
  }
});

router.get('/bookings/:id/id-proofs', requireAuth, requirePermission('bookings.view'), async (req, res) => {
  try {
    const booking = await bookingForIdProof(req);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    res.set('Cache-Control', 'no-store').json(await proofsForBooking(booking));
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Internal Server Error' });
  }
});

router.post('/bookings/:id/id-proofs', requireAuth, requirePermission('bookings.edit'), async (req, res) => {
  try {
    const booking = await bookingForIdProof(req);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    res.status(201).json(await saveHotelProof(booking, req.body, req.admin.name));
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Internal Server Error' });
  }
});

router.get('/id-proofs/:id', requireAuth, requirePermission('bookings.view'), async (req, res) => {
  try {
    const scope = isSuperadminRole(req.admin.role) ? null : resolveHotelScope(req);
    sendIdFile(res, await proofForHotel(req.params.id, scope));
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Internal Server Error' });
  }
});

router.post('/bookings/:id/send-email', requireAuth, requirePermission('bookings.view'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const booking = await Booking.findOne({ id: req.params.id });
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    if (!isSuper) {
      const myHotelId = Number(req.admin.hotelId);
      const myTenantId = req.admin.tenantId || `HTL-${String(myHotelId).padStart(3, '0')}`;
      const match = (booking.hotelId != null && Number(booking.hotelId) === myHotelId) ||
                    (booking.tenantId && booking.tenantId === myTenantId);
      if (!match) return res.status(403).json({ error: 'Access denied: Booking belongs to a different hotel property' });
    }
    const recipient = String(req.body.email || booking.email || '').trim();
    if (!recipient.includes('@')) return res.status(400).json({ error: 'This reservation has no guest email.' });
    const stored = await Invoice.findOne({ bookingId: booking.id });
    const invoice = stored ? await ensureInvoiceIdentity(stored) : {
      id: `INV-${booking.id}`,
      guestName: booking.guest,
      guestEmail: recipient,
      guestPhone: booking.phone,
      roomNumber: booking.roomNumber,
      roomType: booking.roomType,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      subtotal: booking.amount,
      tax: 0,
      total: booking.amount,
      paidAmount: booking.paidAmount,
      balance: booking.balance,
      status: booking.paymentStatus === 'PAID' ? 'Paid' : 'Unpaid',
      paymentMethod: booking.paymentStatus === 'PAID' ? 'Razorpay' : 'Pending',
      date: booking.createdDate
    };
    const hotel = booking.hotelId != null ? await Hotel.findOne({ hotelId: Number(booking.hotelId) }).lean() : null;
    const settings = await WebsiteSettings.findOne({ key: 'main' }).select('published.phone published.email').lean();
    const hotelPhone = reachablePhone(hotel?.phone) || settings?.published?.phone || defaultWebsite.phone;
    const hotelEmail = hotel?.email || settings?.published?.email || defaultWebsite.email;
    const mailConfig = hotel?.smtp?.user ? hotel.smtp : null;
    const bookingForMail = { ...booking.toObject(), hotelPhone, hotelEmail };
    if (!resolveSmtpConfig(mailConfig).hasAuth) {
      return res.json({ success: true, compose: true, to: recipient });
    }
    const result = await sendBookingConfirmationEmail({
      booking: bookingForMail,
      invoice,
      customEmail: recipient,
      customConfig: mailConfig,
      attachments: [{
        filename: invoiceFileName(bookingForMail),
        content: Buffer.from(buildInvoicePdf(bookingForMail, invoice, { phone: hotelPhone, address: hotel?.address, email: hotelEmail, gstin: hotel?.gstin })),
        contentType: 'application/pdf'
      }]
    });
    if (!result.success) return res.status(400).json({ error: result.error || 'The confirmation email could not be sent.' });
    booking.emailSent = true;
    booking.emailSentAt = new Date();
    await booking.save();
    await logAudit(req.admin.name, 'BOOKING EMAIL SENT', `${booking.id} to ${result.to}`, booking.hotelId, booking.hotelName);
    res.json({ success: true, message: `Confirmation and invoice emailed to ${result.to}.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/bookings', requireAuth, requirePermission('bookings.create'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const hotels = await getMappedHotels();

    // RULE: Superadmin can do booking in ANY hotel.
    // Hotel Admin or Employee can do booking for their hotel ONLY!
    let assignedHotelId = null;
    let assignedHotelName = '';

    if (isSuper) {
      assignedHotelId = req.body.hotelId ? Number(req.body.hotelId) : (scopeHotelId || hotels[0]?.hotelId || 1);
      const match = hotels.find(h => Number(h.hotelId) === assignedHotelId);
      assignedHotelName = match?.name || req.body.hotelName || 'Primary Hotel';
    } else {
      if (req.admin.hotelId == null) {
        return res.status(403).json({ error: 'Access denied: You are not assigned to any hotel property.' });
      }
      assignedHotelId = Number(req.admin.hotelId);
      const match = hotels.find(h => Number(h.hotelId) === assignedHotelId);
      assignedHotelName = match?.name || req.admin.hotelName || `Hotel #${assignedHotelId}`;

      // If they explicitly requested a different hotel, block them with 403 Forbidden!
      if (req.body.hotelId != null && Number(req.body.hotelId) !== assignedHotelId) {
        return res.status(403).json({
          error: `Access denied: Hotel administrators and staff can only create reservations for their own hotel (${assignedHotelName}). You cannot book for hotel #${req.body.hotelId}.`
        });
      }
    }

    const {
      guest,
      email,
      phone,
      roomNumber,
      roomType,
      checkIn,
      checkOut,
      checkInTime,
      checkOutTime,
      nights,
      source,
      amount,
      paidAmount,
      specialRequests,
      vip,
      assignedStaff
    } = req.body;

    if (!roomNumber || !String(roomNumber).trim()) {
      return res.status(400).json({ error: 'Select a room before creating the booking.' });
    }

    // 1. Double-booking overlap prevention
    const targetRoomNumber = String(roomNumber).trim();
    const targetCheckIn = checkIn || todayISO();
    const targetCheckOut = checkOut || new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0];
    const availableRooms = await getMappedRooms({ checkin: targetCheckIn, checkout: targetCheckOut });
    const selectedRoom = availableRooms.find(room =>
      Number(room.hotelId) === assignedHotelId && String(room.number) === targetRoomNumber
    );
    if (!selectedRoom || selectedRoom.available === 0 || (selectedRoom.status !== 'Available' && !(Number(selectedRoom.available) > 0))) {
      return res.status(409).json({ error: 'The selected room is not available for those dates. Refresh availability and choose another room.' });
    }

    const guestId = `G-${Math.floor(100 + Math.random() * 900)}`;

    const numAmount = Number(amount) || 12000;
    const numPaid = Number(paidAmount) || 0;
    const numBalance = Math.max(0, numAmount - numPaid);

    const newBooking = await createBookingRecord({
      guest: guest || 'Valued Guest',
      guestId,
      email: email || 'guest@example.com',
      phone: phone || '+91 98765 43210',
      nationality: 'Indian',
      idProof: 'Aadhaar Card (Verified)',
      vip: Boolean(vip),
      roomNumber: targetRoomNumber,
      roomType: roomType || 'Deluxe Room',
      hotelId: assignedHotelId,
      hotelName: assignedHotelName,
      tenantId: `HTL-${String(assignedHotelId).padStart(3, '0')}`,
      origin: 'local',
      adults: Number(req.body.adults) || 2,
      children: Number(req.body.children) || 0,
      checkIn: targetCheckIn,
      checkOut: targetCheckOut,
      checkInTime: checkInTime || '14:00',
      checkOutTime: checkOutTime || '11:00',
      nights: Number(nights) || 1,
      source: source || 'Direct',
      status: 'EXPECTED',
      paymentStatus: numPaid >= numAmount ? 'PAID' : numPaid > 0 ? 'PARTIAL' : 'PENDING',
      amount: numAmount,
      paidAmount: numPaid,
      balance: numBalance,
      createdDate: todayISO(),
      specialRequests: specialRequests || '',
      assignedStaff: assignedStaff || req.admin.name || 'Front Desk'
    });
    const newBookingId = newBooking.id;

    // 3. Update room next stay in MongoDB
    await Room.findOneAndUpdate(
      { number: targetRoomNumber, hotelId: assignedHotelId },
      {
        status: 'Reserved',
        hotelName: assignedHotelName,
        nextStay: {
          guest: newBooking.guest,
          resId: newBooking.id,
          code: newBooking.code || '',
          checkIn: newBooking.checkIn,
          checkOut: newBooking.checkOut
        }
      },
      { upsert: false }
    );

    // 4. Create Hotel-wise Invoice in MongoDB
    const lineNights = Number(nights) || 1;
    const match = hotels.find(h=>Number(h.hotelId)===assignedHotelId);
    const matchedRoomType = match?.roomTypes?.find((rt) => rt.name === newBooking.roomType);
    const applicableTaxRate = req.body.taxRate != null
      ? Number(req.body.taxRate)
      : (matchedRoomType?.taxRate ?? (match?.taxRate ?? (numAmount > 7500 ? 18 : 12)));
    const calculatedTax = req.body.tax != null
      ? Number(req.body.tax)
      : Math.round(numAmount * (applicableTaxRate / 100));
    const calculatedTotal = numAmount + calculatedTax;
    const newInvoice = numPaid >= calculatedTotal && calculatedTotal > 0 ? await createInvoiceRecord({
      bookingId: newBookingId,
      hotelId: assignedHotelId,
      hotelName: assignedHotelName,
      tenantId: `HTL-${String(assignedHotelId).padStart(3, '0')}`,
      guestName: newBooking.guest,
      guestEmail: newBooking.email,
      guestPhone: newBooking.phone,
      roomNumber: newBooking.roomNumber,
      roomType: newBooking.roomType,
      checkIn: newBooking.checkIn,
      checkOut: newBooking.checkOut,
      date: newBooking.createdDate,
      items: [
        {
          desc: `${newBooking.roomType} Accommodation (${lineNights} Night${lineNights > 1 ? 's' : ''})`,
          sac: '996311',
          qty: lineNights,
          rate: Math.round(numAmount / lineNights) || numAmount,
          amount: numAmount
        }
      ],
      subtotal: numAmount,
      taxRate: applicableTaxRate,
      tax: calculatedTax,
      discount: 0,
      total: calculatedTotal,
      paidAmount: calculatedTotal,
      balance: 0,
      paymentMethod: 'Card / UPI',
      status: 'Paid'
    }, newBooking.createdDate) : null;

    // Log & notify
    await Notification.create({
      id: `NOTIF-${Date.now()}`,
      hotelId: assignedHotelId,
      category: 'Bookings',
      title: 'New Reservation Created',
      desc: `${newBooking.id} for ${newBooking.guest} at ${assignedHotelName} (Room ${newBooking.roomNumber})`,
      time: 'Just now',
      unread: true,
      icon: 'calendar'
    });

    await logAudit(req.admin.name, 'BOOKING CREATED', `${newBooking.id} for ${newBooking.guest} (${assignedHotelName})`, assignedHotelId, assignedHotelName);
    textGuest({
      kind: 'booking',
      phone: phone || '',
      name: newBooking.guest,
      hotelName: assignedHotelName,
      hotelId: assignedHotelId,
      tenantId: newBooking.tenantId,
      bookingId: newBooking.id,
      invoiceId: newInvoice?.id || '',
      reference: newBooking.id,
      checkIn: newBooking.checkIn,
      checkOut: newBooking.checkOut,
      room: newBooking.roomType,
      amount: newInvoice?.total || newBooking.amount
    });

    res.status(201).json({
      ...newBooking.toObject(),
      invoice: newInvoice
    });
  } catch (err) {
    console.error('Create booking error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/bookings/:id', requireAuth, requirePermission('bookings.edit'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const booking = await Booking.findOne({ id: req.params.id });
    if (!booking) return res.status(404).json({ error: 'Booking not found' });

    if (!isSuper) {
      const myHotelId = Number(req.admin.hotelId);
      const myTenantId = req.admin.tenantId || `HTL-${String(myHotelId).padStart(3, '0')}`;
      const match = (booking.hotelId != null && Number(booking.hotelId) === myHotelId) ||
                    (booking.tenantId && booking.tenantId === myTenantId);
      if (!match) {
        return res.status(403).json({ error: 'Access denied: Cannot edit reservation of another hotel property' });
      }
    } else if (scopeHotelId != null && booking.hotelId != null && Number(booking.hotelId) !== scopeHotelId) {
      return res.status(403).json({ error: 'Access denied: Cannot edit reservation of another hotel property' });
    }

    if(req.body.hotelId!=null && Number(req.body.hotelId)!==Number(booking.hotelId))return res.status(400).json({error:'A reservation cannot be moved to another hotel. Create a new reservation instead.'});
    const previousStatus=booking.status;
    let statusChange=req.body.status;
    if (req.body.recordStay) {
      try {
        applyStayRecord(booking, req.body.recordStay, req.admin.name);
      } catch (error) {
        return res.status(error.statusCode || 400).json({ error: error.message });
      }
      statusChange = booking.status;
      delete req.body.recordStay;
      delete req.body.stayLog;
      delete req.body.status;
      delete req.body.checkInTime;
      delete req.body.checkOutTime;
    }
    if(['checkIn','checkOut','roomNumber','roomType','quantity'].some(key=>req.body[key]!=null&&String(req.body[key])!==String(booking[key]))) {
      const start=req.body.checkIn||booking.checkIn,end=req.body.checkOut||booking.checkOut;
      const list=await getMappedRooms({checkin:start,checkout:end});
      const chosen=list.find(r=>r.hotelId===booking.hotelId&&r.number===(req.body.roomNumber||booking.roomNumber));
      const ownOverlap=booking.checkIn<end&&booking.checkOut>start&&!['CANCELLED','CHECKED OUT','NO SHOW'].includes(booking.status)?Math.max(1,booking.quantity||1):0;
      const wanted=Number(req.body.quantity??booking.quantity??1);
      if(!chosen||!Number.isInteger(wanted)||wanted<1||chosen.soldOutManual||chosen.available+(chosen.type===booking.roomType?ownOverlap:0)<wanted)return res.status(409).json({error:'Insufficient inventory for that reservation change.'});
      req.body.roomType=chosen.type;req.body.optionValueId=chosen.optionValueId;
    }
    const { id:ignoredId, _id:ignoredMongo, websiteRequestKey:ignoredKey, ...bookingPatch }=req.body;
    Object.assign(booking, bookingPatch);
    if (statusChange) booking.status = statusChange;
    await booking.save();

    // Room-type bookings can reference a virtual inventory card rather than a physical room number.
    if(statusChange==='CHECKED IN') {
      const specific=await Room.exists({hotelId:booking.hotelId,number:booking.roomNumber,retired:{$ne:true}});
      await Room.findOneAndUpdate({hotelId:booking.hotelId,...(specific?{number:booking.roomNumber}:{type:booking.roomType,retired:{$ne:true}})},{$set:{status:'Occupied',currentOccupant:{guestId:booking.guestId,name:booking.guest,resId:booking.id,code:booking.code||'',checkIn:booking.checkIn,checkOut:booking.checkOut}}});
    }
    if(statusChange==='CHECKED OUT'&&previousStatus!=='CHECKED OUT') {
      const assigned = booking.roomNumber && booking.roomNumber !== 'Unassigned'
        ? await Room.findOne({ hotelId: booking.hotelId, number: booking.roomNumber, retired: { $ne: true } })
        : null;
      const units = assigned
        ? [assigned]
        : await Room.find({ hotelId: booking.hotelId, type: booking.roomType, retired: { $ne: true } }).sort({ number: 1 });
      let remaining = Math.max(1, Number(booking.quantity) || 1);
      const ops = [];
      for (const unit of units) {
        if (remaining <= 0) break;
        const capacity = Math.max(1, unit.quantity ?? 1);
        const freed = Math.min(remaining, capacity);
        const status = unit.status === 'Maintenance' || unit.status === 'Blocked' ? unit.status : 'Available';
        ops.push({
          updateOne: {
            filter: { _id: unit._id },
            update: {
              $set: { cleanliness: 'Dirty', status, dirtyUnits: 0 },
              $unset: { currentOccupant: '' }
            }
          }
        });
        remaining -= freed;
      }
      if (ops.length) await Room.bulkWrite(ops);
    }

    await logAudit(req.admin.name, statusChange || 'BOOKING UPDATED', `${booking.id} (${booking.guest})`, booking.hotelId, booking.hotelName);
    if (previousStatus !== 'CANCELLED' && booking.status === 'CANCELLED' && canTextCancellation(booking)) {
      textGuest({
        kind: 'cancellation',
        phone: booking.phone,
        name: booking.guest,
        hotelName: booking.hotelName,
        hotelId: booking.hotelId,
        tenantId: booking.tenantId,
        bookingId: booking.id,
        reference: booking.id,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        room: booking.roomType,
        amount: booking.amount
      });
    }
    res.json(booking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/bookings/:id', requireAuth, requirePermission('bookings.cancel'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const booking = await Booking.findOne({ id: req.params.id });
    if (!booking) return res.status(404).json({ error: 'Booking not found' });

    if (!isSuper) {
      const myHotelId = Number(req.admin.hotelId);
      const myTenantId = req.admin.tenantId || `HTL-${String(myHotelId).padStart(3, '0')}`;
      const match = (booking.hotelId != null && Number(booking.hotelId) === myHotelId) ||
                    (booking.tenantId && booking.tenantId === myTenantId);
      if (!match) {
        return res.status(403).json({ error: 'Access denied: Cannot cancel reservation of another hotel property' });
      }
    } else if (scopeHotelId != null && booking.hotelId != null && Number(booking.hotelId) !== scopeHotelId) {
      return res.status(403).json({ error: 'Access denied: Cannot cancel reservation of another hotel property' });
    }

    if (booking.status === 'CANCELLED') {
      return res.json({ success: true, booking });
    }

    const restoreBakedOta = isOtaSource(booking.source);
    booking.status = 'CANCELLED';
    await booking.save();
    if (restoreBakedOta) {
      const control = await RoomControl.findOne({
        hotelId: Number(booking.hotelId),
        optionValueId: booking.optionValueId != null ? Number(booking.optionValueId) : null,
        roomType: booking.roomType || ''
      });
      const bakedIn = control?.inventorySetAt
        && booking.createdAt
        && new Date(booking.createdAt) <= new Date(control.inventorySetAt)
        && control.availableRooms != null;
      if (bakedIn) {
        const qty = Math.max(1, Number(booking.quantity) || 1);
        control.availableRooms = clampAvailable(control.availableRooms, qty, control.totalRooms, control.blockedRooms || 0);
        await control.save();
      }
      invalidateLiveOpsCache();
    }

    await Room.findOneAndUpdate(
      { number: booking.roomNumber, ...(booking.hotelId ? { hotelId: booking.hotelId } : {}) },
      { status: 'Available', nextStay: null }
    );

    await logAudit(req.admin.name, 'BOOKING CANCELLED', `${booking.id} for ${booking.guest}`, booking.hotelId, booking.hotelName);
    if (canTextCancellation(booking)) {
      textGuest({
        kind: 'cancellation',
        phone: booking.phone,
        name: booking.guest,
        hotelName: booking.hotelName,
        hotelId: booking.hotelId,
        tenantId: booking.tenantId,
        bookingId: booking.id,
        reference: booking.id,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        room: booking.roomType,
        amount: booking.amount
      });
    }
    res.json({ success: true, booking });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// 3. EDITABLE INVOICES & BILLING — Hotel Wise
// ============================================================================
const SHARE_TOKEN = /^[A-Za-z0-9_-]{20,80}$/;

router.get('/invoices/share/:token', async (req, res) => {
  try {
    const token = String(req.params.token || '');
    if (!SHARE_TOKEN.test(token)) return res.status(404).json({ error: 'Invoice not found' });
    const invoice = await Invoice.findOne({ shareToken: token });
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
    const ready = await ensureInvoiceIdentity(invoice);
    const booking = await Booking.findOne({ id: ready.bookingId }).lean();
    const hotel = ready.hotelId != null ? await Hotel.findOne({ hotelId: Number(ready.hotelId) }).lean() : null;
    const settings = await WebsiteSettings.findOne({ key: 'main' }).select('published.phone published.email').lean();
    const hotelPhone = reachablePhone(hotel?.phone) || settings?.published?.phone || defaultWebsite.phone;
    const hotelEmail = hotel?.email || settings?.published?.email || defaultWebsite.email;
    const bookingForPdf = {
      ...(booking || {}),
      id: booking?.id || ready.bookingId,
      code: booking?.code || '',
      guest: booking?.guest || ready.guestName,
      phone: booking?.phone || ready.guestPhone,
      email: booking?.email || ready.guestEmail,
      hotelName: booking?.hotelName || ready.hotelName,
      roomNumber: booking?.roomNumber || ready.roomNumber,
      roomType: booking?.roomType || ready.roomType,
      checkIn: booking?.checkIn || ready.checkIn,
      checkOut: booking?.checkOut || ready.checkOut,
      nights: booking?.nights,
      amount: booking?.amount ?? ready.total,
      paidAmount: booking?.paidAmount ?? ready.paidAmount,
      balance: booking?.balance ?? ready.balance,
      paymentStatus: booking?.paymentStatus || ready.status,
      createdDate: booking?.createdDate || ready.date
    };
    const file = invoiceFileName(bookingForPdf).replace(/["\r\n]/g, '');
    const bytes = buildInvoicePdf(bookingForPdf, ready.toObject(), {
      phone: hotelPhone,
      address: hotel?.address,
      email: hotelEmail,
      gstin: hotel?.gstin
    });
    res.set('Cache-Control', 'private, no-store')
      .set('Content-Type', 'application/pdf')
      .set('Content-Disposition', `attachment; filename="${file}"`)
      .send(Buffer.from(bytes));
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Internal Server Error' });
  }
});

router.get('/invoices', requireAuth, requirePermission('billing.view'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const scopeTenantId = resolveTenantId(req);
    let invoices = await getMappedInvoices(scopeHotelId);

    if (!isSuper) {
      if (req.admin.hotelId == null && !req.admin.tenantId) {
        return res.json([]);
      }
      const myHotelId = Number(req.admin.hotelId);
      const myTenantId = req.admin.tenantId || `HTL-${String(myHotelId).padStart(3, '0')}`;
      invoices = invoices.filter(inv =>
        (inv.hotelId != null && Number(inv.hotelId) === myHotelId) ||
        (inv.tenantId && inv.tenantId === myTenantId)
      );
    }
    res.json(invoices);
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.post('/invoices', requireAuth, requirePermission('invoices.create'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const hotels = await getMappedHotels();

    let assignedHotelId = Number(req.admin.hotelId);
    let assignedHotelName = req.admin.hotelName || '';
    let assignedTenantId = req.admin.tenantId || (assignedHotelId ? `HTL-${String(assignedHotelId).padStart(3, '0')}` : '');

    if (isSuper) {
      if (req.body.hotelId) assignedHotelId = Number(req.body.hotelId);
      else if (scopeHotelId) assignedHotelId = scopeHotelId;
      else assignedHotelId = hotels[0]?.hotelId || 1;

      const match = hotels.find(h => Number(h.hotelId) === assignedHotelId);
      assignedHotelName = match?.name || req.body.hotelName || 'Primary Hotel';
      assignedTenantId = `HTL-${String(assignedHotelId).padStart(3, '0')}`;
    }

    // Fetch hotel bank and GSTIN settings
    const hotelConfig = await Hotel.findOne({ hotelId: assignedHotelId });

    const {
      guestName,
      guestEmail,
      guestPhone,
      guestAddress,
      guestIdDoc,
      roomNumber,
      roomType,
      checkIn,
      checkOut,
      items = [],
      subtotal,
      taxRate = 12,
      discount = 0,
      paidAmount = 0,
      paymentMethod = 'Cash',
      notes,
      terms
    } = req.body;

    // Calculate line items and totals
    const formattedItems = (items.length ? items : [{ desc: 'Hotel Services', amount: Number(subtotal || 1000) }]).map(it => {
      const q = Number(it.qty) || 1;
      const r = Number(it.rate) || Number(it.amount) || 0;
      return {
        desc: it.desc || 'Service Item',
        sac: it.sac || '996311',
        qty: q,
        rate: r,
        amount: Number(it.amount) || (q * r)
      };
    });

    const calculatedSubtotal = Number(subtotal) || formattedItems.reduce((acc, it) => acc + it.amount, 0);
    const calculatedTax = Math.round(calculatedSubtotal * (Number(taxRate) / 100));
    const calculatedTotal = Math.max(0, calculatedSubtotal + calculatedTax - Number(discount || 0));
    const numPaid = Number(paidAmount || 0);
    const balance = Math.max(0, calculatedTotal - numPaid);
    if (!(numPaid > 0)) {
      return res.status(400).json({ error: 'An invoice is created when the payment is recorded.' });
    }

    const invoiceId = req.body.id || `INV-H${assignedHotelId}-${Date.now().toString().slice(-6)}`;

    const newInvoice = await Invoice.create({
      id: invoiceId,
      bookingId: req.body.bookingId || `DIRECT-${Date.now().toString().slice(-6)}`,
      hotelId: assignedHotelId,
      hotelName: assignedHotelName,
      tenantId: assignedTenantId,
      guestName: guestName || 'Guest',
      guestEmail: guestEmail || '',
      guestPhone: guestPhone || '',
      guestAddress: guestAddress || '',
      guestIdDoc: guestIdDoc || 'Aadhaar Card',
      roomNumber: roomNumber || '',
      roomType: roomType || '',
      checkIn: checkIn || todayISO(),
      checkOut: checkOut || todayISO(),
      date: req.body.date || todayISO(),
      dueDate: req.body.dueDate || '',
      items: formattedItems,
      subtotal: calculatedSubtotal,
      taxRate: Number(taxRate),
      tax: calculatedTax,
      discount: Number(discount),
      total: calculatedTotal,
      paidAmount: numPaid,
      balance,
      paymentMethod,
      status: balance === 0 ? 'Paid' : numPaid > 0 ? 'Partial' : 'Unpaid',
      notes: notes || hotelConfig?.invoiceNotes || 'Thank you for your business.',
      terms: terms || hotelConfig?.invoiceTerms || 'Official tax invoice.',
      gstin: hotelConfig?.gstin || `27AAACB${1000 + assignedHotelId}F1Z5`,
      bankDetails: hotelConfig?.bankDetails || {}
    });

    await logAudit(req.admin.name, 'INVOICE CREATED', `${newInvoice.id} for ${newInvoice.guestName} (${assignedHotelName})`, assignedHotelId, assignedHotelName);
    res.status(201).json(newInvoice);
  } catch (err) {
    console.error('Create invoice error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Update / Edit Invoice Hotel-wise
router.put('/invoices/:id', requireAuth, requirePermission('invoices.edit'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const { id } = req.params;

    // Recalculate totals if items or rates updated
    const updateData = { ...req.body };

    if (updateData.items && Array.isArray(updateData.items)) {
      updateData.items = updateData.items.map(it => {
        const q = Number(it.qty) || 1;
        const r = Number(it.rate) || 0;
        return {
          desc: it.desc || 'Item',
          sac: it.sac || '996311',
          qty: q,
          rate: r,
          amount: Number(it.amount) || (q * r)
        };
      });
      const subtotal = updateData.items.reduce((acc, it) => acc + it.amount, 0);
      updateData.subtotal = subtotal;
      const rate = updateData.taxRate != null ? Number(updateData.taxRate) : 12;
      updateData.tax = Math.round(subtotal * (rate / 100));
      const discount = Number(updateData.discount || 0);
      updateData.total = Math.max(0, subtotal + updateData.tax - discount);
      const paid = Number(updateData.paidAmount || 0);
      updateData.balance = Math.max(0, updateData.total - paid);
      updateData.status = updateData.balance === 0 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid';
    }

    let invoice = await Invoice.findOne({ id });

    if (invoice) {
      if (!isSuper) {
        const myHotelId = Number(req.admin.hotelId);
        const myTenantId = req.admin.tenantId || `HTL-${String(myHotelId).padStart(3, '0')}`;
        const match = (invoice.hotelId != null && Number(invoice.hotelId) === myHotelId) ||
                      (invoice.tenantId && invoice.tenantId === myTenantId);
        if (!match) {
          return res.status(403).json({ error: 'Access denied: Invoice belongs to another hotel property' });
        }
      } else if (scopeHotelId != null && invoice.hotelId != null && Number(invoice.hotelId) !== scopeHotelId) {
        return res.status(403).json({ error: 'Access denied: Invoice belongs to another hotel property' });
      }
      Object.assign(invoice, updateData);
      if (!invoiceIsSettled(invoice)) {
        await Invoice.deleteOne({ _id: invoice._id });
        await logAudit(req.admin.name, 'INVOICE REMOVED', `${id} was removed because it is unpaid`, invoice.hotelId, invoice.hotelName);
        return res.json({ id, removed: true });
      }
      await invoice.save();
    } else {
      if (!invoiceIsSettled(updateData)) {
        return res.status(400).json({ error: 'An invoice is created when the payment is recorded.' });
      }
      // Upsert into MongoDB if was originally a derived BookStayo order folio
      const assignedHotelId = isSuper
        ? (updateData.hotelId != null ? Number(updateData.hotelId) : (scopeHotelId || 1))
        : Number(req.admin.hotelId);
      const assignedTenantId = isSuper
        ? `HTL-${String(assignedHotelId).padStart(3, '0')}`
        : (req.admin.tenantId || `HTL-${String(assignedHotelId).padStart(3, '0')}`);

      invoice = await Invoice.create({
        id,
        bookingId: updateData.bookingId || id.replace('INV-BST-', '').replace('INV-', ''),
        hotelId: assignedHotelId,
        hotelName: updateData.hotelName || req.admin.hotelName || '',
        tenantId: assignedTenantId,
        ...updateData
      });
    }

    await logAudit(req.admin.name, 'INVOICE EDITED', `${invoice.id} for ${invoice.guestName}`, invoice.hotelId, invoice.hotelName);
    res.json(invoice);
  } catch (err) {
    console.error('Update invoice error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/invoices/pay', requireAuth, requirePermission('invoices.pay'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const { invoiceId, amount, paymentMethod } = req.body;
    let inv = await Invoice.findOne({ id: invoiceId });
    const numAmount = Number(amount) || 0;

    if (inv && !isSuper) {
      const myHotelId = Number(req.admin.hotelId);
      const myTenantId = req.admin.tenantId || `HTL-${String(myHotelId).padStart(3, '0')}`;
      const match = (inv.hotelId != null && Number(inv.hotelId) === myHotelId) ||
                    (inv.tenantId && inv.tenantId === myTenantId);
      if (!match) {
        return res.status(403).json({ error: 'Access denied: Invoice belongs to another hotel property' });
      }
    }

    if (inv) {
      inv.paidAmount = Math.min(inv.total, (inv.paidAmount || 0) + numAmount);
      inv.balance = Math.max(0, inv.total - inv.paidAmount);
      inv.paymentMethod = paymentMethod || 'Cash';
      inv.status = inv.balance === 0 ? 'Paid' : 'Partial';
      await inv.save();
    }

    // Update corresponding booking if exists
    const bookingLookupId = inv?.bookingId || invoiceId.replace('INV-BST-', '').replace('INV-', '');
    const b = await Booking.findOne({ id: bookingLookupId });
    if (b) {
      b.paidAmount = Math.min(b.amount, (b.paidAmount || 0) + numAmount);
      b.balance = Math.max(0, b.amount - b.paidAmount);
      b.paymentStatus = b.balance === 0 ? 'PAID' : 'PARTIAL';
      await b.save();
    }

    if (!inv && b && b.paymentStatus === 'PAID') {
      inv = await invoiceForBooking(b);
    }

    // Record Payment transaction
    const targetHotelId = inv?.hotelId != null ? inv.hotelId : (req.admin.hotelId != null ? Number(req.admin.hotelId) : null);
    const targetHotelName = inv?.hotelName || req.admin.hotelName || '';
    const targetTenantId = inv?.tenantId || req.admin.tenantId || (targetHotelId ? `HTL-${String(targetHotelId).padStart(3, '0')}` : '');

    if (numAmount > 0) {
      await Payment.create({
        id: `PAY-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
        hotelId: targetHotelId,
        hotelName: targetHotelName,
        tenantId: targetTenantId,
        bookingId: inv?.bookingId || b?.id || '',
        invoiceId: inv?.id || invoiceId || '',
        guestName: inv?.guestName || 'Valued Guest',
        guestEmail: inv?.guestEmail || '',
        guestPhone: inv?.guestPhone || '',
        amount: numAmount,
        amountInPaise: numAmount * 100,
        currency: 'INR',
        status: 'captured',
        method: paymentMethod || 'Cash',
        receipt: `manual_${Date.now()}`,
        verifiedAt: new Date()
      });
    }

    await logAudit(req.admin.name, 'PAYMENT LOGGED', `₹${numAmount} for ${invoiceId} via ${paymentMethod || 'Cash'}`, targetHotelId, targetHotelName);
    res.json(inv || { success: true, id: invoiceId, paidAmount: numAmount, status: 'Paid' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/invoices/refund', requireAuth, requirePermission('invoices.pay'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const { invoiceId } = req.body;
    const numAmount = Math.round((Number(req.body.amount) || 0) * 100) / 100;
    if (!(numAmount > 0)) return res.status(400).json({ error: 'Enter the refund amount.' });
    const inv = await Invoice.findOne({ id: invoiceId });
    if (!inv) return res.status(404).json({ error: 'Invoice not found.' });
    if (!isSuper) {
      const myHotelId = Number(req.admin.hotelId);
      const myTenantId = req.admin.tenantId || `HTL-${String(myHotelId).padStart(3, '0')}`;
      const match = (inv.hotelId != null && Number(inv.hotelId) === myHotelId) || (inv.tenantId && inv.tenantId === myTenantId);
      if (!match) return res.status(403).json({ error: 'Access denied: Invoice belongs to another hotel property' });
    }
    const paid = Number(inv.paidAmount || 0);
    if (numAmount > paid + 0.001) return res.status(400).json({ error: 'Refund cannot be more than the amount already paid.' });
    inv.paidAmount = Math.max(0, Math.round((paid - numAmount) * 100) / 100);
    inv.balance = Math.max(0, Math.round((Number(inv.total || 0) - inv.paidAmount) * 100) / 100);
    inv.status = inv.paidAmount <= 0 ? 'Unpaid' : inv.balance === 0 ? 'Paid' : 'Partial';
    if (invoiceIsSettled(inv)) await inv.save();
    else await Invoice.deleteOne({ _id: inv._id });

    const booking = await Booking.findOne({ id: inv.bookingId });
    if (booking) {
      booking.paidAmount = Math.max(0, Math.round((Number(booking.paidAmount || 0) - numAmount) * 100) / 100);
      booking.balance = Math.max(0, Math.round((Number(booking.amount || 0) - booking.paidAmount) * 100) / 100);
      booking.paymentStatus = booking.paidAmount <= 0 ? 'PENDING' : booking.balance === 0 ? 'PAID' : 'PARTIAL';
      await booking.save();
    }

    await Payment.create({
      id: `PAY-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      hotelId: inv.hotelId,
      hotelName: inv.hotelName || '',
      tenantId: inv.tenantId || '',
      bookingId: inv.bookingId || '',
      invoiceId: inv.id,
      guestName: inv.guestName || booking?.guest || 'Valued Guest',
      guestEmail: inv.guestEmail || booking?.email || '',
      guestPhone: inv.guestPhone || booking?.phone || '',
      amount: numAmount,
      amountInPaise: Math.round(numAmount * 100),
      currency: 'INR',
      status: 'refunded',
      method: req.body.paymentMethod || 'Refund',
      receipt: `refund_${Date.now()}`,
      notes: { reason: String(req.body.reason || '').slice(0, 300) },
      verifiedAt: new Date()
    });

    textGuest({
      kind: 'refund',
      phone: inv.guestPhone || booking?.phone,
      name: inv.guestName || booking?.guest,
      hotelName: inv.hotelName || booking?.hotelName,
      hotelId: inv.hotelId,
      tenantId: inv.tenantId,
      bookingId: inv.bookingId || booking?.id,
      invoiceId: inv.id,
      reference: inv.bookingId || inv.id,
      checkIn: booking?.checkIn || inv.checkIn,
      checkOut: booking?.checkOut || inv.checkOut,
      room: booking?.roomType || inv.roomType,
      amount: numAmount
    });
    await logAudit(req.admin.name, 'REFUND RECORDED', `₹${numAmount} for ${inv.id}`, inv.hotelId, inv.hotelName);
    res.json(inv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Send Tax Invoice / Folio via Email (Supports Gmail & custom SMTP)
router.post('/invoices/:id/send-email', requireAuth, requirePermission('invoices.view'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const { id } = req.params;
    let inv = await Invoice.findOne({ id });

    if (!inv) {
      const { invoices } = await getLiveOpsData();
      inv = invoices.find(i => i.id === id);
    }

    if (!inv) {
      return res.status(404).json({ error: 'Invoice not found.' });
    }

    if (!isSuper) {
      const myHotelId = Number(req.admin.hotelId);
      const myTenantId = req.admin.tenantId || `HTL-${String(myHotelId).padStart(3, '0')}`;
      const match = (inv.hotelId != null && Number(inv.hotelId) === myHotelId) ||
                    (inv.tenantId && inv.tenantId === myTenantId);
      if (!match) {
        return res.status(403).json({ error: 'Access denied: Invoice belongs to another hotel property.' });
      }
    }

    const recipient = (req.body.email || inv.guestEmail || '').trim();
    if (!recipient || !recipient.includes('@')) {
      return res.status(400).json({ error: 'A valid guest email address is required.' });
    }

    const booking = (await Booking.findOne({ id: inv.bookingId })) || {
      id: inv.bookingId || id,
      guest: inv.guestName,
      email: recipient,
      phone: inv.guestPhone,
      roomNumber: inv.roomNumber,
      roomType: inv.roomType,
      checkIn: inv.checkIn,
      checkOut: inv.checkOut,
      hotelName: inv.hotelName,
      amount: inv.total,
      paidAmount: inv.paidAmount,
      balance: inv.balance
    };

    let hotelConfig = null;
    if (inv.hotelId) {
      hotelConfig = await Hotel.findOne({ hotelId: Number(inv.hotelId) });
    }
    if (!hotelConfig?.smtp?.user) {
      hotelConfig = await Hotel.findOne({ 'smtp.user': { $exists: true, $ne: '' } });
    }

    const emailResult = await sendBookingConfirmationEmail({
      booking,
      invoice: inv,
      customEmail: recipient,
      customConfig: hotelConfig?.smtp?.user ? hotelConfig.smtp : null
    });

    if (!emailResult.success) {
      return res.status(400).json({ error: emailResult.error || 'Failed to dispatch invoice email.' });
    }

    await EmailLog.create({
      id: `EML-INV-${Date.now()}`,
      hotelId: inv.hotelId,
      hotelName: inv.hotelName,
      tenantId: inv.tenantId,
      recipient: emailResult.to,
      subject: emailResult.subject,
      status: 'SENT',
      messageId: emailResult.messageId,
      previewUrl: emailResult.previewUrl
    });

    await logAudit(
      req.admin.name,
      'INVOICE EMAIL SENT',
      `Sent tax invoice #${inv.id} to ${emailResult.to}`,
      inv.hotelId,
      inv.hotelName
    );

    res.json({
      success: true,
      message: `Tax Invoice #${inv.id} emailed successfully to ${recipient}!`,
      previewUrl: emailResult.previewUrl
    });
  } catch (err) {
    console.error('Send invoice email error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Test SMTP connection & optional test email dispatch
router.post('/email/test-smtp', requireAuth, async (req, res) => {
  try {
    const { testEmail, smtpConfig, hotelId } = req.body;
    let configToTest = { ...(smtpConfig || {}) };
    const requestedHotelId = Number(hotelId);
    const scopeHotelId = resolveHotelScope(req);
    const superadmin = isSuperadminRole(req.admin.role);
    const targetHotelId = superadmin
      ? (Number.isFinite(requestedHotelId) ? requestedHotelId : scopeHotelId)
      : scopeHotelId;
    if (targetHotelId != null && !String(configToTest.pass || '').trim()) {
      const hotel = await Hotel.findOne({ hotelId: targetHotelId }).lean();
      const saved = hotel?.smtp || {};
      const sameAccount = !configToTest.user || configToTest.user === saved.user;
      if (sameAccount && saved.user) {
        configToTest = {
          ...saved,
          ...configToTest,
          user: configToTest.user || saved.user,
          pass: saved.pass || ''
        };
      }
    } else if (!configToTest.user) {
      const hotel = await Hotel.findOne(scopeHotelId ? { hotelId: scopeHotelId } : { 'smtp.user': { $exists: true, $ne: '' } }).lean();
      if (hotel?.smtp?.user) configToTest = hotel.smtp;
    }

    const verification = await verifySmtpConnection(configToTest);
    if (!verification.success) {
      return res.status(400).json(verification);
    }

    if (testEmail) {
      const sendResult = await sendGenericEmail({
        to: testEmail,
        subject: 'StayFlow Hotel CRM — SMTP & Gmail Test Email',
        text: 'Hello!\n\nThis is a verification email from your StayFlow Hotel CRM system.\nYour SMTP and Gmail App Password credentials are properly configured and operational.\n\nBest regards,\nStayFlow Reservations Team',
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
            <div style="background: #0f172a; color: #ffffff; padding: 16px 20px; border-radius: 8px; margin-bottom: 20px;">
              <h2 style="margin: 0; font-size: 18px; font-weight: 800; letter-spacing: -0.02em;">StayFlow Hotel CRM</h2>
              <p style="margin: 4px 0 0; font-size: 12px; color: #94a3b8;">Email Dispatch & SMTP Test</p>
            </div>
            <div style="color: #1e293b; font-size: 14px; line-height: 1.6;">
              <p><strong>✓ Connection Verified Successfully!</strong></p>
              <p>Your SMTP credentials (<strong>${verification.type}</strong> via ${verification.user}) are connected and functioning properly.</p>
              <p style="margin-top: 16px; font-size: 12px; color: #64748b;">You can now dispatch accommodation quotations, tax invoices, and booking confirmations directly through this email address.</p>
            </div>
            <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8; text-align: center;">
              StayFlow CRM &bull; Hotel Management Suite
            </div>
          </div>
        `,
        customConfig: configToTest
      });

      if (!sendResult.success) {
        return res.status(400).json({
          success: false,
          error: `Verified credentials, but failed to deliver test email: ${sendResult.error}`
        });
      }

      return res.json({
        success: true,
        message: `Test email dispatched successfully to ${testEmail}!`,
        details: verification,
        previewUrl: sendResult.previewUrl
      });
    }

    return res.json({
      success: true,
      message: `SMTP credentials verified successfully (${verification.type})!`,
      details: verification
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// 3.5. CUSTOMIZABLE QUOTATIONS & PROPOSALS — Hotel Wise & Role-Scoped
// ============================================================================

// Public access endpoint for shared quotation proposals (NO AUTH REQUIRED)
router.get('/quotations/public/:shareKey', async (req, res) => {
  try {
    const { shareKey } = req.params;
    const quotation = await Quotation.findOne({
      $or: [{ id: shareKey }, { shareToken: shareKey }]
    });

    if (!quotation) {
      return res.status(404).json({ error: 'Quotation proposal not found or link has expired.' });
    }

    // Include hotel settings & contact info
    const hotelConfig = await Hotel.findOne({ hotelId: quotation.hotelId }).lean().catch(() => null);

    res.json({
      quotation,
      hotel: {
        name: quotation.hotelName || hotelConfig?.name || 'Hotel Property',
        address: hotelConfig?.address || quotation.hotelContact?.address || '',
        phone: hotelConfig?.phone || quotation.hotelContact?.phone || '',
        email: hotelConfig?.email || quotation.hotelContact?.email || '',
        website: hotelConfig?.website || quotation.hotelContact?.website || '',
        gstin: hotelConfig?.gstin || quotation.hotelContact?.gstin || '',
        bankDetails: hotelConfig?.bankDetails || quotation.bankDetails || {}
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List quotations (Scoped by Superadmin vs Hotel Admin / Staff)
router.get('/quotations', requireAuth, requirePermission('quotations.view'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const myTenantId = resolveTenantId(req);
    const { status, search, hotelId } = req.query;

    const query = {};

    if (!isSuper) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      query.$or = [
        { hotelId: myHotelId },
        ...(myTenantId ? [{ tenantId: myTenantId }] : [])
      ];
    } else if (hotelId && hotelId !== 'ALL') {
      query.hotelId = Number(hotelId);
    } else if (scopeHotelId != null) {
      query.hotelId = scopeHotelId;
    }

    if (status && status !== 'ALL') {
      query.status = status;
    }

    if (search) {
      const regex = new RegExp(search, 'i');
      const searchCond = [
        { id: regex },
        { clientName: regex },
        { clientCompany: regex },
        { clientEmail: regex },
        { clientPhone: regex },
        { roomType: regex },
        { hotelName: regex }
      ];
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchCond }];
        delete query.$or;
      } else {
        query.$or = searchCond;
      }
    }

    const quotations = await Quotation.find(query).sort({ createdAt: -1 });
    res.json(quotations);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single quotation by ID
router.get('/quotations/:id', requireAuth, requirePermission('quotations.view'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const quotation = await Quotation.findOne({ id: req.params.id });

    if (!quotation) {
      return res.status(404).json({ error: 'Quotation not found' });
    }

    if (!isSuper) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      const myTenantId = resolveTenantId(req);
      const match = (quotation.hotelId != null && Number(quotation.hotelId) === myHotelId) ||
                    (myTenantId && quotation.tenantId === myTenantId);
      if (!match) {
        return res.status(403).json({ error: 'Access denied: Quotation belongs to another hotel property.' });
      }
    }

    res.json(quotation);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create new quotation
router.post('/quotations', requireAuth, requirePermission('quotations.create'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const hotels = await getMappedHotels();

    let assignedHotelId = Number(req.admin.hotelId);
    let assignedHotelName = req.admin.hotelName || '';
    let assignedTenantId = req.admin.tenantId || (assignedHotelId ? `HTL-${String(assignedHotelId).padStart(3, '0')}` : '');

    if (isSuper) {
      if (req.body.hotelId) assignedHotelId = Number(req.body.hotelId);
      else if (scopeHotelId) assignedHotelId = scopeHotelId;
      else assignedHotelId = hotels[0]?.hotelId || 1;

      const match = hotels.find(h => Number(h.hotelId) === assignedHotelId);
      assignedHotelName = match?.name || req.body.hotelName || 'Primary Hotel';
      assignedTenantId = `HTL-${String(assignedHotelId).padStart(3, '0')}`;
    }

    // Default hotel settings & bank details
    const hotelConfig = await Hotel.findOne({ hotelId: assignedHotelId });

    const {
      clientName,
      clientEmail,
      clientPhone,
      clientCompany,
      clientAddress,
      clientGstin,
      checkIn,
      checkOut,
      nights = 1,
      adults = 2,
      children = 0,
      roomsCount = 1,
      roomType = 'Deluxe Room',
      mealPlan = 'CP - Continental Plan (Breakfast Included)',
      date = todayISO(),
      validUntil,
      status = 'Sent',
      title = 'Hotel Accommodation Quotation',
      items = [],
      subtotal,
      taxRate = 12,
      discount = 0,
      advanceRequired = 0,
      inclusions,
      exclusions,
      terms,
      notes,
      hotelContact,
      bankDetails
    } = req.body;

    if (!clientName || !clientName.trim()) {
      return res.status(400).json({ error: 'Client / Guest name is required.' });
    }

    // Format & calculate line items
    const formattedItems = (items.length ? items : [{ desc: `${roomType} (${nights} Nights)`, qty: Number(nights || 1), rate: 4500, amount: 4500 * Number(nights || 1) }]).map(it => {
      const q = Number(it.qty) || 1;
      const r = Number(it.rate) || Number(it.amount) || 0;
      return {
        desc: it.desc || 'Accommodation & Services',
        sac: it.sac || '996311',
        qty: q,
        rate: r,
        amount: Number(it.amount) || (q * r)
      };
    });

    const calculatedSubtotal = Number(subtotal) || formattedItems.reduce((acc, it) => acc + it.amount, 0);
    const calculatedTax = Math.round(calculatedSubtotal * (Number(taxRate) / 100));
    const calculatedTotal = Math.max(0, calculatedSubtotal + calculatedTax - Number(discount || 0));

    const quotationId = req.body.id || `QT-H${assignedHotelId}-${Date.now().toString().slice(-6)}`;
    const shareToken = crypto.randomBytes(16).toString('hex');

    const newQuotation = await Quotation.create({
      id: quotationId,
      hotelId: assignedHotelId,
      hotelName: assignedHotelName,
      tenantId: assignedTenantId,
      title: title || 'Hotel Accommodation Quotation',
      leadId: req.body.leadId || '',
      clientName: clientName.trim(),
      clientEmail: clientEmail ? clientEmail.trim() : '',
      clientPhone: clientPhone ? clientPhone.trim() : '',
      clientCompany: clientCompany ? clientCompany.trim() : '',
      clientAddress: clientAddress ? clientAddress.trim() : '',
      clientGstin: clientGstin ? clientGstin.trim() : '',
      checkIn: checkIn || todayISO(),
      checkOut: checkOut || addDays(todayISO(), 1),
      nights: Number(nights) || 1,
      adults: Number(adults) || 2,
      children: Number(children) || 0,
      roomsCount: Number(roomsCount) || 1,
      roomType: roomType || 'Deluxe Room',
      mealPlan: mealPlan || 'CP - Continental Plan (Breakfast Included)',
      date: date || todayISO(),
      validUntil: validUntil || addDays(todayISO(), 7),
      status: status || 'Sent',
      items: formattedItems,
      subtotal: calculatedSubtotal,
      taxRate: Number(taxRate),
      tax: calculatedTax,
      discount: Number(discount),
      total: calculatedTotal,
      advanceRequired: Number(advanceRequired || 0),
      currency: '₹',
      inclusions: inclusions || '• Welcome drink on arrival\n• Complimentary high-speed Wi-Fi\n• Access to swimming pool & fitness center\n• Complimentary buffet breakfast',
      exclusions: exclusions || '• Airport transfers (available upon request at additional charge)\n• Mini-bar and laundry services\n• Extra bed / mattress charges',
      terms: terms || hotelConfig?.invoiceTerms || '1. Rates are subject to availability at the time of confirmed reservation.\n2. 50% advance payment required to guarantee booking.\n3. Free cancellation up to 48 hours prior to check-in.\n4. Check-in: 02:00 PM | Check-out: 11:00 AM.',
      notes: notes || hotelConfig?.invoiceNotes || 'Thank you for considering our hotel! We look forward to hosting you for a memorable stay.',
      hotelContact: hotelContact || {
        phone: hotelConfig?.phone || '+91 98765 43210',
        email: hotelConfig?.email || `reservations@${assignedHotelName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
        address: hotelConfig?.address || '',
        website: hotelConfig?.website || 'https://bookstayo.com',
        gstin: hotelConfig?.gstin || `27AAACB${1000 + assignedHotelId}F1Z5`,
        pan: hotelConfig?.pan || `AAACB${1000 + assignedHotelId}F`
      },
      bankDetails: bankDetails || hotelConfig?.bankDetails || {},
      preparedBy: req.admin.name || 'Reservations Team',
      preparedById: String(req.admin._id || ''),
      shareToken
    });

    await logAudit(
      req.admin.name,
      'QUOTATION CREATED',
      `${newQuotation.id} for ${newQuotation.clientName} (₹${calculatedTotal}) @ ${assignedHotelName}`,
      assignedHotelId,
      assignedHotelName
    );

    res.status(201).json(newQuotation);
  } catch (err) {
    console.error('Create quotation error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Update quotation (100% fully editable)
router.put('/quotations/:id', requireAuth, requirePermission('quotations.edit'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const { id } = req.params;
    const quotation = await Quotation.findOne({ id });

    if (!quotation) {
      return res.status(404).json({ error: 'Quotation not found' });
    }

    if (!isSuper) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      const myTenantId = resolveTenantId(req);
      const match = (quotation.hotelId != null && Number(quotation.hotelId) === myHotelId) ||
                    (myTenantId && quotation.tenantId === myTenantId);
      if (!match) {
        return res.status(403).json({ error: 'Access denied: You can only edit quotations for your assigned hotel.' });
      }
    }

    const updateData = { ...req.body };

    // Recalculate totals if items or rates were provided
    if (updateData.items && Array.isArray(updateData.items)) {
      updateData.items = updateData.items.map(it => {
        const q = Number(it.qty) || 1;
        const r = Number(it.rate) || 0;
        return {
          desc: it.desc || 'Accommodation & Services',
          sac: it.sac || '996311',
          qty: q,
          rate: r,
          amount: Number(it.amount) || (q * r)
        };
      });
      const subtotal = updateData.items.reduce((acc, it) => acc + it.amount, 0);
      updateData.subtotal = subtotal;
      const rate = updateData.taxRate != null ? Number(updateData.taxRate) : (quotation.taxRate || 12);
      updateData.tax = Math.round(subtotal * (rate / 100));
      const discount = Number(updateData.discount || 0);
      updateData.total = Math.max(0, subtotal + updateData.tax - discount);
    }

    Object.assign(quotation, updateData);
    await quotation.save();

    await logAudit(
      req.admin.name,
      'QUOTATION UPDATED',
      `${quotation.id} for ${quotation.clientName} (₹${quotation.total})`,
      quotation.hotelId,
      quotation.hotelName
    );

    res.json(quotation);
  } catch (err) {
    console.error('Update quotation error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Delete quotation
router.delete('/quotations/:id', requireAuth, requirePermission('quotations.delete'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const quotation = await Quotation.findOne({ id: req.params.id });

    if (!quotation) {
      return res.status(404).json({ error: 'Quotation not found' });
    }

    if (!isSuper) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      const myTenantId = resolveTenantId(req);
      const match = (quotation.hotelId != null && Number(quotation.hotelId) === myHotelId) ||
                    (myTenantId && quotation.tenantId === myTenantId);
      if (!match) {
        return res.status(403).json({ error: 'Access denied: You can only delete quotations of your assigned hotel.' });
      }
    }

    await Quotation.deleteOne({ id: req.params.id });

    await logAudit(
      req.admin.name,
      'QUOTATION DELETED',
      `${quotation.id} for ${quotation.clientName}`,
      quotation.hotelId,
      quotation.hotelName
    );

    res.json({ success: true, message: 'Quotation removed successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Send Quotation via Email
router.post('/quotations/:id/send-email', requireAuth, requirePermission('quotations.share'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const quotation = await Quotation.findOne({ id: req.params.id });

    if (!quotation) {
      return res.status(404).json({ error: 'Quotation not found' });
    }

    if (!isSuper) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      const myTenantId = resolveTenantId(req);
      const match = (quotation.hotelId != null && Number(quotation.hotelId) === myHotelId) ||
                    (myTenantId && quotation.tenantId === myTenantId);
      if (!match) {
        return res.status(403).json({ error: 'Access denied.' });
      }
    }

    const { email: customEmail, publicUrl: customUrl } = req.body;
    const origin = req.headers.origin || 'http://localhost:5173';
    const publicUrl = customUrl || `${origin}?quotationId=${quotation.id}&token=${quotation.shareToken}`;

    let hotelConfig = null;
    if (quotation.hotelId) {
      hotelConfig = await Hotel.findOne({ hotelId: Number(quotation.hotelId) });
    }
    if (!hotelConfig?.smtp?.user) {
      hotelConfig = await Hotel.findOne({ 'smtp.user': { $exists: true, $ne: '' } });
    }

    const emailResult = await sendQuotationEmail({
      quotation,
      customEmail,
      publicUrl,
      customConfig: hotelConfig?.smtp?.user ? hotelConfig.smtp : null
    });

    if (!emailResult.success) {
      return res.status(400).json({ error: emailResult.error || 'Failed to send email' });
    }

    quotation.emailSent = true;
    quotation.emailSentAt = new Date();
    await quotation.save();

    await EmailLog.create({
      id: `EML-QT-${Date.now()}`,
      hotelId: quotation.hotelId,
      hotelName: quotation.hotelName,
      tenantId: quotation.tenantId,
      recipient: emailResult.to,
      subject: emailResult.subject,
      status: 'SENT',
      messageId: emailResult.messageId,
      previewUrl: emailResult.previewUrl
    });

    await logAudit(
      req.admin.name,
      'QUOTATION EMAIL SENT',
      `Sent quotation #${quotation.id} to ${emailResult.to}`,
      quotation.hotelId,
      quotation.hotelName
    );
    textGuest({
      kind: 'quote',
      phone: quotation.clientPhone,
      name: quotation.clientName,
      hotelName: quotation.hotelName,
      hotelId: quotation.hotelId,
      tenantId: quotation.tenantId,
      bookingId: quotation.id,
      reference: quotation.id,
      checkIn: quotation.checkIn,
      checkOut: quotation.checkOut,
      room: quotation.roomType,
      amount: quotation.total
    });

    res.json({
      success: true,
      message: `Quotation sent successfully to ${emailResult.to}`,
      previewUrl: emailResult.previewUrl
    });
  } catch (err) {
    console.error('Send quotation email error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Convert Quotation into Confirmed Booking in PMS
router.post('/quotations/:id/convert-to-booking', requireAuth, requirePermission('bookings.create'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const quotation = await Quotation.findOne({ id: req.params.id });

    if (!quotation) {
      return res.status(404).json({ error: 'Quotation not found' });
    }

    if (!isSuper) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      const myTenantId = resolveTenantId(req);
      const match = (quotation.hotelId != null && Number(quotation.hotelId) === myHotelId) ||
                    (myTenantId && quotation.tenantId === myTenantId);
      if (!match) {
        return res.status(403).json({ error: 'Access denied.' });
      }
    }

    const targetHotelId = quotation.hotelId || (req.admin.hotelId ? Number(req.admin.hotelId) : 1);
    const targetHotelName = quotation.hotelName || req.admin.hotelName || '';
    const quotedRooms=await getMappedRooms({checkin:quotation.checkIn||todayISO(),checkout:quotation.checkOut||addDays(todayISO(),1)});
    const quotedRoom=quotedRooms.find(r=>r.hotelId===targetHotelId&&(req.body.roomNumber?r.number===req.body.roomNumber:r.type===quotation.roomType));
    if(!quotedRoom||quotedRoom.available<1)return res.status(409).json({error:'Select an available room type before converting this quotation.'});

    // Create booking from quotation data
    const newBooking = await createBookingRecord({
      guest: quotation.clientName,
      guestId: `G-${Date.now().toString().slice(-4)}`,
      email: quotation.clientEmail || '',
      phone: quotation.clientPhone || '',
      vip: false,
      roomNumber: quotedRoom.number,
      optionValueId: quotedRoom.optionValueId,
      roomType: quotedRoom.type,
      hotelId: targetHotelId,
      hotelName: targetHotelName,
      tenantId: quotation.tenantId || `HTL-${String(targetHotelId).padStart(3, '0')}`,
      checkIn: quotation.checkIn || todayISO(),
      checkOut: quotation.checkOut || addDays(todayISO(), 1),
      nights: quotation.nights || 1,
      adults: quotation.adults || 2,
      children: quotation.children || 0,
      origin: 'local',
      source: 'Quotation Proposal',
      status: 'EXPECTED',
      paymentStatus: quotation.advanceRequired > 0 ? 'PARTIAL' : 'PENDING',
      amount: quotation.total,
      paidAmount: quotation.advanceRequired || 0,
      balance: Math.max(0, quotation.total - (quotation.advanceRequired || 0)),
      createdDate: todayISO(),
      specialRequests: quotation.notes || '',
      assignedStaff: req.admin.name || 'Sales Team'
    });
    const newBookingId = newBooking.id;

    // Update Quotation status to Converted
    quotation.status = 'Converted';
    quotation.bookingId = newBookingId;
    await quotation.save();

    await logAudit(
      req.admin.name,
      'QUOTATION CONVERTED TO BOOKING',
      `Quotation #${quotation.id} converted to Booking #${newBookingId} for ${quotation.clientName} (₹${quotation.total})`,
      targetHotelId,
      targetHotelName
    );
    textGuest({
      kind: 'booking',
      phone: newBooking.phone,
      name: newBooking.guest,
      hotelName: targetHotelName,
      hotelId: targetHotelId,
      tenantId: newBooking.tenantId,
      bookingId: newBooking.id,
      reference: newBooking.id,
      checkIn: newBooking.checkIn,
      checkOut: newBooking.checkOut,
      room: newBooking.roomType,
      amount: newBooking.amount
    });

    res.json({
      success: true,
      message: `Quotation converted to reservation #${newBookingId}!`,
      booking: newBooking,
      quotation
    });
  } catch (err) {
    console.error('Convert quotation to booking error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// 4. USERS, ROLES & PERMISSIONS — Single Superadmin Owner + Hotel Users
// ============================================================================
router.get('/permissions/list', requireAuth, (req, res) => {
  res.json({
    permissions: ALL_PERMISSIONS,
    presets: ROLE_PRESETS
  });
});

router.get('/users', requireAuth, async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const myTenantId = resolveTenantId(req);

    let query = {};
    if (!isSuper) {
      // Hotel Admin or Employee: MUST only see users of their own hotel, never other hotels, never Superadmin
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      query.$and = [
        {
          $or: [
            { hotelId: myHotelId },
            ...(myTenantId ? [{ tenantId: myTenantId }] : [])
          ]
        },
        { role: { $ne: 'Superadmin' } },
        { isOwner: { $ne: true } }
      ];
    } else if (scopeHotelId != null) {
      query.hotelId = scopeHotelId;
    } else if (req.query.hotelId && req.query.hotelId !== 'ALL') {
      query.hotelId = Number(req.query.hotelId);
    }

    const users = await Admin.find(query).sort({ role: 1, createdAt: -1 });
    res.json(users.map(publicAdmin));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/users', requireAuth, async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const isHotelAdmin = req.admin.role === 'Admin';
    const { name, email, password, phone, role, hotelId, hotelName, designation, permissions } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    // Only Superadmin or Hotel Admin can create users
    if (!isSuper && !isHotelAdmin) {
      return res.status(403).json({ error: 'Only Hotel Administrators can add team members.' });
    }

    // RULE: Exactly 1 Superadmin Owner. No one else can create a Superadmin!
    if (role === 'Superadmin') {
      return res.status(403).json({
        error: 'Forbidden: Platform allows only ONE Superadmin (Owner). You cannot create additional Superadmin accounts.'
      });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const exists = await Admin.findOne({ email: normalizedEmail });
    if (exists) {
      return res.status(400).json({ error: 'An account with this email address already exists.' });
    }

    const hotels = await getMappedHotels();
    let assignedHotelId = isSuper ? (hotelId != null && hotelId !== '' ? Number(hotelId) : null) : req.admin.hotelId;
    let assignedHotelName = req.admin.hotelName || '';

    if (assignedHotelId) {
      const match = hotels.find(h => Number(h.hotelId) === assignedHotelId);
      if (match) assignedHotelName = match.name;
    }

    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash(String(password), salt);

    // Default permissions based on role if none provided
    const userRole = role === 'Admin' ? 'Admin' : 'Employee';
    const assignedPermissions = Array.isArray(permissions) && permissions.length
      ? permissions
      : (userRole === 'Admin' ? ROLE_PRESETS.Admin : ROLE_PRESETS.FrontDesk);

    const newUser = await Admin.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: hashed,
      role: userRole,
      isOwner: false,
      hotelId: assignedHotelId,
      hotelName: assignedHotelName,
      tenantId: assignedHotelId ? `HTL-${String(assignedHotelId).padStart(3, '0')}` : '',
      designation: designation || (userRole === 'Admin' ? 'Hotel Administrator' : 'Staff Member'),
      permissions: assignedPermissions,
      phone: phone || '',
      status: 'Active',
      createdBy: req.admin.email,
      department: assignedHotelName ? `${assignedHotelName} Operations` : 'Operations'
    });

    await logAudit(
      req.admin.name,
      'USER CREATED',
      `${newUser.email} (${newUser.role} - ${newUser.designation} @ ${assignedHotelName || 'All'})`,
      assignedHotelId,
      assignedHotelName
    );

    res.status(201).json(publicAdmin(newUser));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Helper: Resolve either Admin or Staff member cleanly without CastError on non-ObjectId strings
async function findUserOrStaff(idParam) {
  const cleanId = String(idParam || '').trim();
  if (!cleanId) return { user: null, staffMember: null };

  let user = null;
  let staffMember = null;

  // 1. If valid ObjectId, try finding Admin
  if (mongoose.Types.ObjectId.isValid(cleanId)) {
    user = await Admin.findById(cleanId);
  }

  // 2. If not found, try finding Admin by email or string id
  if (!user) {
    user = await Admin.findOne({ email: cleanId.toLowerCase() });
  }

  // 3. Try finding Staff member by id, _id, or email
  const staffQuery = [{ id: cleanId }, { email: cleanId.toLowerCase() }];
  if (mongoose.Types.ObjectId.isValid(cleanId)) {
    staffQuery.push({ _id: cleanId });
  }
  staffMember = await Staff.findOne({ $or: staffQuery });

  // 4. Cross-reference: If Admin not found but Staff exists, check Admin by Staff email
  if (!user && staffMember?.email) {
    user = await Admin.findOne({ email: staffMember.email.toLowerCase() });
  }

  // 5. Cross-reference: If Staff not found but Admin exists, check Staff by Admin email
  if (!staffMember && user?.email) {
    staffMember = await Staff.findOne({ email: user.email.toLowerCase() });
  }

  return { user, staffMember };
}

router.put('/users/:id', requireAuth, async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const isHotelAdmin = req.admin.role === 'Admin';
    const { user, staffMember } = await findUserOrStaff(req.params.id);

    if (!user && !staffMember) {
      return res.status(404).json({ error: 'User or staff member not found' });
    }

    const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
    const myTenantId = resolveTenantId(req);

    const targetHotelId = user ? user.hotelId : staffMember.hotelId;
    const targetTenantId = user ? user.tenantId : staffMember.tenantId;
    const belongsToMyHotel = (targetHotelId != null && Number(targetHotelId) === myHotelId) ||
      (myTenantId && targetTenantId === myTenantId);

    // Non-superadmin can only edit users in their own hotel
    if (!isSuper && !belongsToMyHotel) {
      return res.status(403).json({ error: 'Access denied: You can only manage staff of your assigned hotel property.' });
    }

    // Only Superadmin or Hotel Admin can modify team members & permissions
    if (!isSuper && !isHotelAdmin) {
      return res.status(403).json({ error: 'Access denied: Only Hotel Administrators can modify team permissions.' });
    }

    // Cannot demote or edit the single Superadmin Owner role
    if (user && (user.isOwner || isSuperadminRole(user.role))) {
      if (!isSuper) {
        return res.status(403).json({ error: 'Forbidden: You cannot modify Superadmin accounts.' });
      }
      if (req.body.role && req.body.role !== 'Superadmin') {
        return res.status(400).json({ error: 'The platform Superadmin (Owner) role cannot be changed.' });
      }
    }

    // Non-superadmin cannot assign Superadmin role
    if (!isSuper && req.body.role === 'Superadmin') {
      return res.status(403).json({ error: 'Forbidden: You cannot assign Superadmin role.' });
    }

    // If an Admin account exists:
    if (user) {
      if (req.body.name) user.name = req.body.name.trim();
      if (req.body.phone !== undefined) user.phone = req.body.phone;
      if (req.body.designation) user.designation = req.body.designation;
      if (req.body.status) user.status = req.body.status;
      if (Array.isArray(req.body.permissions)) user.permissions = req.body.permissions;

      if (req.body.role && req.body.role !== 'Superadmin') {
        user.role = req.body.role;
      }

      if (isSuper && req.body.hotelId !== undefined) {
        const assignedHotelId = req.body.hotelId === '' || req.body.hotelId === null ? null : Number(req.body.hotelId);
        user.hotelId = assignedHotelId;
        if (assignedHotelId) {
          const hotels = await getMappedHotels();
          const match = hotels.find(h => Number(h.hotelId) === assignedHotelId);
          user.hotelName = match?.name || req.body.hotelName || '';
          user.tenantId = `HTL-${String(assignedHotelId).padStart(3, '0')}`;
        } else {
          user.hotelName = '';
          user.tenantId = '';
        }
      }

      if (req.body.password && String(req.body.password).length >= 6) {
        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(String(req.body.password), salt);
      }

      await user.save();

      // Keep Staff collection in sync if matching staff record exists
      if (staffMember) {
        if (req.body.name) staffMember.name = user.name;
        if (req.body.phone !== undefined) staffMember.phone = user.phone;
        if (req.body.status) staffMember.status = user.status;
        if (req.body.designation || req.body.role) staffMember.role = user.designation || user.role;
        staffMember.hotelId = user.hotelId;
        staffMember.hotelName = user.hotelName;
        staffMember.tenantId = user.tenantId;
        await staffMember.save();
      }

      await logAudit(
        req.admin.name,
        'USER/PERMISSIONS UPDATED',
        `${user.email} (${user.role} - ${user.designation} @ ${user.hotelName || user.hotelId})`,
        user.hotelId,
        user.hotelName
      );

      return res.json(publicAdmin(user));
    }

    // Otherwise, we are updating an operational Staff member (e.g. STF-5)
    if (staffMember) {
      if (req.body.name) staffMember.name = req.body.name.trim();
      if (req.body.phone !== undefined) staffMember.phone = req.body.phone;
      if (req.body.designation || req.body.role) {
        staffMember.role = req.body.designation || req.body.role;
      }
      if (req.body.department) staffMember.department = req.body.department;
      if (req.body.status) staffMember.status = req.body.status;

      if (isSuper && req.body.hotelId !== undefined) {
        const assignedHotelId = req.body.hotelId === '' || req.body.hotelId === null ? null : Number(req.body.hotelId);
        staffMember.hotelId = assignedHotelId;
        if (assignedHotelId) {
          const hotels = await getMappedHotels();
          const match = hotels.find(h => Number(h.hotelId) === assignedHotelId);
          staffMember.hotelName = match?.name || req.body.hotelName || '';
          staffMember.tenantId = `HTL-${String(assignedHotelId).padStart(3, '0')}`;
        } else {
          staffMember.hotelName = '';
          staffMember.tenantId = '';
        }
      }

      await staffMember.save();

      // If user provided a password or granted specific permissions/Admin role, create an Admin login account
      let createdOrLinkedAdmin = null;
      if (req.body.password || req.body.role === 'Admin' || (Array.isArray(req.body.permissions) && req.body.permissions.length > 0)) {
        const defaultPassword = req.body.password && String(req.body.password).length >= 6
          ? String(req.body.password)
          : 'staff123';
        const salt = await bcrypt.genSalt(10);
        const hashed = await bcrypt.hash(defaultPassword, salt);

        createdOrLinkedAdmin = await Admin.create({
          name: staffMember.name,
          email: staffMember.email.toLowerCase(),
          password: hashed,
          role: req.body.role === 'Admin' ? 'Admin' : 'Employee',
          isOwner: false,
          hotelId: staffMember.hotelId,
          hotelName: staffMember.hotelName,
          tenantId: staffMember.tenantId,
          designation: req.body.designation || staffMember.role || 'Staff Member',
          permissions: Array.isArray(req.body.permissions) && req.body.permissions.length > 0
            ? req.body.permissions
            : (req.body.role === 'Admin' ? ROLE_PRESETS.Admin : ROLE_PRESETS.FrontDesk),
          phone: staffMember.phone || '',
          status: staffMember.status || 'Active',
          department: staffMember.department || 'Operations',
          createdBy: req.admin.email
        });
      }

      await logAudit(
        req.admin.name,
        'STAFF UPDATED',
        `${staffMember.email} (${staffMember.role} @ ${staffMember.hotelName || staffMember.hotelId})`,
        staffMember.hotelId,
        staffMember.hotelName
      );

      if (createdOrLinkedAdmin) {
        return res.json(publicAdmin(createdOrLinkedAdmin));
      }

      return res.json({
        id: staffMember.id,
        _id: staffMember._id,
        name: staffMember.name,
        email: staffMember.email,
        role: staffMember.role || 'Employee',
        department: staffMember.department,
        designation: staffMember.role,
        phone: staffMember.phone || '',
        status: staffMember.status || 'Active',
        hotelId: staffMember.hotelId,
        hotelName: staffMember.hotelName,
        tenantId: staffMember.tenantId,
        permissions: []
      });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/users/:id', requireAuth, async (req, res) => {
  try {
    const { user, staffMember } = await findUserOrStaff(req.params.id);
    if (!user && !staffMember) {
      return res.status(404).json({ error: 'User or staff member not found' });
    }

    if (user && (user.isOwner || isSuperadminRole(user.role))) {
      return res.status(400).json({ error: 'Cannot delete the platform Superadmin (Owner) account.' });
    }

    const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
    const myTenantId = resolveTenantId(req);

    const targetHotelId = user ? user.hotelId : staffMember.hotelId;
    const targetTenantId = user ? user.tenantId : staffMember.tenantId;
    const belongsToMyHotel = (targetHotelId != null && Number(targetHotelId) === myHotelId) ||
      (myTenantId && targetTenantId === myTenantId);

    if (!isSuperadminRole(req.admin.role) && !belongsToMyHotel) {
      return res.status(403).json({ error: 'Access denied: You can only remove users from your hotel.' });
    }

    if (user) {
      user.status = 'Inactive';
      await user.save();
      await Staff.updateMany({ email: user.email.toLowerCase() }, { $set: { status: 'Inactive' } });
      await logAudit(req.admin.name, 'USER DEACTIVATED', user.email, user.hotelId, user.hotelName);
    } else if (staffMember) {
      staffMember.status = 'Inactive';
      await staffMember.save();
      await Admin.updateMany({ email: staffMember.email.toLowerCase() }, { $set: { status: 'Inactive' } });
      await logAudit(req.admin.name, 'STAFF DEACTIVATED', staffMember.email, staffMember.hotelId, staffMember.hotelName);
    }

    res.json({ success: true, message: 'User deactivated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Backward compatibility: /admins mirrors /users with strict multi-tenant isolation
router.get('/admins', requireAuth, async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const myTenantId = resolveTenantId(req);

    let query = {};
    if (!isSuper) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      query.$and = [
        {
          $or: [
            { hotelId: myHotelId },
            ...(myTenantId ? [{ tenantId: myTenantId }] : [])
          ]
        },
        { role: { $ne: 'Superadmin' } },
        { isOwner: { $ne: true } }
      ];
    } else if (scopeHotelId != null) {
      query.hotelId = scopeHotelId;
    } else if (req.query.hotelId && req.query.hotelId !== 'ALL') {
      query.hotelId = Number(req.query.hotelId);
    }

    const users = await Admin.find(query).sort({ role: 1, createdAt: -1 });
    res.json(users.map(publicAdmin));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// 5. HOTEL SETTINGS & INVOICE BRANDING — Hotel Wise
// ============================================================================
router.get('/hotel-settings', requireAuth, async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const hotels = await getMappedHotels();
    const mongoSettings = await Hotel.find();

    const merged = hotels.map(h => {
      const setting = mongoSettings.find(s => Number(s.hotelId) === Number(h.hotelId)) || {};
      return {
        ...h,
        hotelId: h.hotelId,
        tenantId: `HTL-${String(h.hotelId).padStart(3, '0')}`,
        name: setting.name || h.name,
        address: setting.address || h.address || '',
        phone: setting.phone || h.phone || '',
        email: setting.email || h.email || '',
        website: setting.website || 'https://bookstayo.com',
        gstin: setting.gstin || `27AAACB${1000 + Number(h.hotelId)}F1Z5`,
        pan: setting.pan || `AAACB${1000 + Number(h.hotelId)}F`,
        invoicePrefix: setting.invoicePrefix || `INV-H${h.hotelId}-`,
        invoiceTerms: setting.invoiceTerms || '1. Computer-generated tax invoice.\n2. Checkout is 11:00 AM.',
        invoiceNotes: setting.invoiceNotes || `Thank you for staying at ${h.name}!`,
        taxRate: setting.taxRate ?? h.taxRate ?? 12,
        currency: setting.currency || '₹',
        totalRooms: setting.totalRooms ?? h.listedTotalRooms ?? 0,
        checkInTime: setting.checkInTime || h.checkInTime || '14:00',
        checkOutTime: setting.checkOutTime || h.checkOutTime || '11:00',
        bankDetails: setting.bankDetails || {
          bankName: 'HDFC Bank Ltd',
          accountNumber: `5020008472910${h.hotelId}`,
          accountName: `${h.name} Hospitality Pvt Ltd`,
          ifsc: 'HDFC0001234',
          upiId: `${h.name.toLowerCase().replace(/[^a-z0-9]/g, '')}@hdfcbank`
        }
      };
    });

    if (scopeHotelId != null) {
      const match = merged.find(h => Number(h.hotelId) === scopeHotelId);
      if (!match) return res.status(404).json({ error: 'Hotel not found' });
      const setting = mongoSettings.find(s => Number(s.hotelId) === scopeHotelId) || {};
      return res.json({ ...match, smtp: publicSmtp(setting.smtp) });
    }

    res.json(merged);
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.put('/hotel-settings/:hotelId', requireAuth, requirePermission('hotel_settings.edit'), async (req, res) => {
  try {
    const targetHotelId = Number(req.params.hotelId);
    const scopeHotelId = resolveHotelScope(req);

    if (!Number.isFinite(targetHotelId)) {
      return res.status(400).json({ error: 'Choose a valid hotel.' });
    }

    // A superadmin can edit the property they picked in search, even when another hotel is selected in the header.
    if (!isSuperadminRole(req.admin.role) && scopeHotelId != null && scopeHotelId !== targetHotelId) {
      return res.status(403).json({ error: 'Access denied: You can only update settings for your assigned hotel.' });
    }

    const updated = await Hotel.findOneAndUpdate(
      { hotelId: targetHotelId },
      { $set: hotelSettingsPatch(targetHotelId, req.body) },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: 'Hotel not found' });

    await logAudit(req.admin.name, 'HOTEL SETTINGS UPDATED', `Settings updated for Hotel #${targetHotelId}`, targetHotelId, updated.name);
    const result = updated.toObject();
    if (result.smtp) result.smtp = publicSmtp(result.smtp);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Master Settings (Backward compatibility)
router.get('/settings', requireAuth, async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const [mongoHotel, hotels, rooms] = await Promise.all([
      Hotel.findOne(scopeHotelId ? { hotelId: scopeHotelId } : {}),
      getMappedHotels(),
      getMappedRooms()
    ]);
    const primary = (scopeHotelId ? hotels.find(h => Number(h.hotelId) === scopeHotelId) : hotels[0]) || {};
    res.json({
      ...(mongoHotel?.toObject?.() || mongoHotel || {}),
      name: mongoHotel?.name || primary.name,
      address: mongoHotel?.address || primary.address,
      totalRooms: rooms.length || mongoHotel?.totalRooms,
      hotels
    });
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.put('/settings', requireAuth, requireSuperadmin, async (req, res) => {
  try {
    const updateData = { ...req.body };
    if (updateData.smtp?.pass) {
      updateData.smtp.pass = String(updateData.smtp.pass).replace(/\s+/g, '').trim();
    }
    const hotel = await Hotel.findOneAndUpdate({}, { $set: updateData }, { new: true, upsert: true });
    await logAudit(req.admin.name, 'MASTER SETTINGS UPDATED', 'Global hotel settings modified');
    res.json(hotel);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// 6. HOTELS & ROOMS
// ============================================================================
router.get('/hotels', requireAuth, async (req, res) => {
  try {
    let hotels = await getMappedHotels();
    if (!isSuperadminRole(req.admin.role)) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      const myTenantId = resolveTenantId(req);
      hotels = hotels.filter(h =>
        (h.hotelId != null && Number(h.hotelId) === myHotelId) ||
        (myTenantId && `HTL-${String(h.hotelId).padStart(3, '0')}` === myTenantId)
      );
    }
    res.json(hotels);
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.get('/hotels/:id', requireAuth, async (req, res) => {
  try {
    if (!isSuperadminRole(req.admin.role)) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      const myTenantId = resolveTenantId(req);
      const targetId = Number(req.params.id);
      const allowed = targetId === myHotelId || myTenantId === `HTL-${String(targetId).padStart(3, '0')}`;
      if (!allowed) {
        return res.status(403).json({ error: 'Access denied: Cannot view property details of another hotel.' });
      }
    }
    const hotel = await getMappedHotel(req.params.id);
    if (!hotel) return res.status(404).json({ error: 'Hotel not found' });
    res.json(hotel);
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.get('/hotels/:id/rooms', requireAuth, async (req, res) => {
  try {
    if (!isSuperadminRole(req.admin.role)) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      const myTenantId = resolveTenantId(req);
      const targetId = Number(req.params.id);
      const allowed = targetId === myHotelId || myTenantId === `HTL-${String(targetId).padStart(3, '0')}`;
      if (!allowed) {
        return res.status(403).json({ error: 'Access denied: Cannot view rooms of another hotel.' });
      }
    }
    const rooms = await getMappedHotelRooms(req.params.id, req.query);
    res.json(rooms);
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.get('/hotels/:id/gallery', requireAuth, async (req, res) => {
  try {
    if (!isSuperadminRole(req.admin.role)) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      const myTenantId = resolveTenantId(req);
      const targetId = Number(req.params.id);
      const allowed = targetId === myHotelId || myTenantId === `HTL-${String(targetId).padStart(3, '0')}`;
      if (!allowed) {
        return res.status(403).json({ error: 'Access denied: Cannot view gallery of another hotel.' });
      }
    }
    const gallery = await getMappedHotelGallery(req.params.id);
    res.json(gallery);
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.get('/hotels/:id/availability', requireAuth, async (req, res) => {
  try {
    if (!isSuperadminRole(req.admin.role)) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      const myTenantId = resolveTenantId(req);
      const targetId = Number(req.params.id);
      const allowed = targetId === myHotelId || myTenantId === `HTL-${String(targetId).padStart(3, '0')}`;
      if (!allowed) {
        return res.status(403).json({ error: 'Access denied: Cannot view availability of another hotel.' });
      }
    }
    const avail = await getMappedHotelAvailability(req.params.id, req.query);
    res.json(avail);
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.get('/rooms', requireAuth, requirePermission('rooms.view'), async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const scopeTenantId = resolveTenantId(req);
    let rooms = await getMappedRooms(req.query);
    if (!isSuperadminRole(req.admin.role)) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      rooms = rooms.filter(r =>
        (r.hotelId != null && Number(r.hotelId) === myHotelId) ||
        (scopeTenantId && r.tenantId === scopeTenantId)
      );
    } else if (scopeHotelId != null) {
      rooms = rooms.filter(r => r.hotelId != null && Number(r.hotelId) === scopeHotelId);
    }
    res.json(rooms);
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.get('/rooms/:number', requireAuth, requirePermission('rooms.view'), async (req, res) => {
  try {
    const rooms = await getMappedRooms();
    const room = rooms.find(r => String(r.number) === String(req.params.number));
    if (!room) return res.status(404).json({ error: 'Room not found' });
    if (!isSuperadminRole(req.admin.role)) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      const myTenantId = resolveTenantId(req);
      const match = (room.hotelId != null && Number(room.hotelId) === myHotelId) ||
                    (myTenantId && room.tenantId === myTenantId);
      if (!match) {
        return res.status(403).json({ error: 'Access denied: Room belongs to another hotel property.' });
      }
    }
    res.json(room);
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.put('/rooms/:number', requireAuth, requirePermission('rooms.edit'), async (req,res)=>{
  try {
    const scope=resolveHotelScope(req);
    const available=await getMappedRooms(req.query);
    const group=available.find(r=>r.number===req.params.number&&(scope===null||r.hotelId===scope));
    if(!group)return res.status(404).json({error:'Room type not found or access denied.'});
    const updates={};for(const key of ['status','cleanliness','assignedAttendant'])if(req.body[key]!=null)updates[key]=req.body[key];
    await Room.updateMany({hotelId:group.hotelId,type:group.type,retired:{$ne:true}},{$set:updates});
    await logAudit(req.admin.name,'ROOM STATUS UPDATED',`${group.type}: ${updates.status||updates.cleanliness}`,group.hotelId,group.hotelName);
    res.json({...group,...updates});
  } catch(error){sendLiveError(res,error);}
});

function denyOtherHotel(req, hotelId) {
  if (isSuperadminRole(req.admin.role)) return null;
  const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
  if (Number(hotelId) !== myHotelId) {
    return 'Access denied: You can only update your own hotel.';
  }
  return null;
}

router.put('/room-controls', requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const hotelId = Number(body.hotelId);
    if (!hotelId) return res.status(400).json({ error: 'Hotel is required' });
    const denied = denyOtherHotel(req, hotelId);
    if (denied) return res.status(403).json({ error: denied });

    const touchesInventory = body.soldOut != null || body.totalRooms != null || body.availableRooms != null || body.blockedRooms != null;
    const touchesRates = body.weekdayRate != null || body.weekendRate != null || body.discountPercent != null;
    if (touchesInventory && !hasPermission(req.admin, 'rooms.edit')) {
      return res.status(403).json({ error: 'You do not have permission to change room inventory.' });
    }
    if (touchesRates && !hasPermission(req.admin, 'rates.edit')) {
      return res.status(403).json({ error: 'You do not have permission to change rates.' });
    }
    if (!touchesInventory && !touchesRates) {
      return res.status(400).json({ error: 'Nothing to update' });
    }

    const selected=(await inventory()).find(r=>r.hotelId===hotelId&&(body.optionValueId!=null?Number(r.optionValueId)===Number(body.optionValueId):r.type===body.roomType));
    if(!selected)return res.status(404).json({error:'Room type not found for this property.'});
    const saved = await saveRoomControl({...body,optionValueId:selected.optionValueId,roomType:selected.type});
    // Opening stock explicitly approves the imported inventory; otherwise the review
    // gate would immediately turn an administrator's saved Open state back to Sold Out.
    if(touchesInventory&&body.soldOut!==true&&Number(body.availableRooms)>0){
      await Room.updateMany({hotelId,type:selected.type,retired:{$ne:true}},{$set:{'sourceData.importReviewPending':false}});
    }
    invalidateDecoratedOpsCache();
    const label = body.roomType || body.roomNumber || `hotel ${hotelId}`;
    await logAudit(
      req.admin.name,
      touchesRates && !touchesInventory ? 'ROOM RATE UPDATED' : 'ROOM INVENTORY UPDATED',
      `${label}: ${body.soldOut != null ? (body.soldOut ? 'Sold Out' : 'Open') : 'inventory/rate saved'}`,
      hotelId,
      body.hotelName || ''
    );
    res.json(saved);
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.post('/ota-bookings', requireAuth, requirePermission('bookings.create'), async (req, res) => {
  try {
    const body = req.body || {};
    const source = body.source;
    if (!OTA_SOURCES.includes(source)) {
      return res.status(400).json({ error: 'Source must be MakeMyTrip or Goibibo' });
    }

    const isSuper = isSuperadminRole(req.admin.role);
    const hotels = await getMappedHotels();
    let hotelId;
    let hotelName;
    if (isSuper) {
      hotelId = Number(body.hotelId);
      const match = hotels.find((hotel) => Number(hotel.hotelId) === hotelId);
      if (!match) return res.status(400).json({ error: 'Select a hotel' });
      hotelName = match.name;
    } else {
      if (req.admin.hotelId == null) {
        return res.status(403).json({ error: 'Access denied: You are not assigned to any hotel property.' });
      }
      hotelId = Number(req.admin.hotelId);
      if (body.hotelId != null && Number(body.hotelId) !== hotelId) {
        return res.status(403).json({ error: 'Access denied: You can only add bookings for your own hotel.' });
      }
      hotelName = hotels.find((hotel) => Number(hotel.hotelId) === hotelId)?.name || req.admin.hotelName || '';
    }

    const checkIn = String(body.checkIn || '');
    const checkOut = String(body.checkOut || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut) || checkOut <= checkIn) {
      return res.status(400).json({ error: 'Check-out must be after check-in' });
    }
    const roomsCount = Number(body.rooms);
    if (!Number.isInteger(roomsCount) || roomsCount < 1) {
      return res.status(400).json({ error: 'Rooms must be a whole number of at least 1' });
    }
    const guest = String(body.guest || '').trim();
    if (!guest) return res.status(400).json({ error: 'Guest name is required' });

    const liveRooms = await getMappedRooms({ checkin: checkIn, checkout: checkOut });
    const room = liveRooms.find((item) =>
      Number(item.hotelId) === hotelId
      && (
        (body.optionValueId != null && Number(item.optionValueId) === Number(body.optionValueId))
        || (body.roomNumber && String(item.number) === String(body.roomNumber))
        || (body.roomType && String(item.type).toLowerCase() === String(body.roomType).toLowerCase())
      )
    );
    if (!room) return res.status(404).json({ error: 'Room type not found for this hotel' });
    if (room.soldOutManual || room.soldOut || Number(room.available) < roomsCount) {
      return res.status(409).json({
        error: `Only ${Number(room.available) || 0} ${room.type} room(s) are open for those dates.`
      });
    }

    const nights = Math.max(1, Math.round((new Date(checkOut) - new Date(checkIn)) / 86400000) || 1);
    const amount = Number(body.amount) > 0
      ? Number(body.amount)
      : Math.round(Number(room.basePrice || 0) * nights * roomsCount);
    const booking = await createBookingRecord({
      guest,
      guestId: `G-${Math.floor(100 + Math.random() * 900)}`,
      email: body.email || '',
      phone: body.phone || '',
      roomNumber: room.number,
      roomType: room.type,
      optionValueId: room.optionValueId ?? null,
      quantity: roomsCount,
      otaRef: String(body.otaRef || '').trim(),
      hotelId,
      hotelName,
      tenantId: `HTL-${String(hotelId).padStart(3, '0')}`,
      origin: 'local',
      checkIn,
      checkOut,
      nights,
      source,
      status: 'EXPECTED',
      paymentStatus: 'PAID',
      amount,
      paidAmount: amount,
      balance: 0,
      createdDate: todayISO(),
      specialRequests: body.notes || `${source} booking ${body.otaRef || ''}`.trim(),
      assignedStaff: req.admin.name || 'Front Desk'
    });
    const bookingId = booking.id;

    invalidateLiveOpsCache();

    const invoiceId = `INV-OTA-${Date.now().toString().slice(-6)}`;
    const taxRate = room.taxRate ?? (amount > 7500 ? 18 : 12);
    const tax = Math.round(amount * (taxRate / 100));
    await Invoice.create({
      id: invoiceId,
      bookingId,
      hotelId,
      hotelName,
      tenantId: booking.tenantId,
      guestName: guest,
      guestEmail: booking.email,
      guestPhone: booking.phone,
      roomNumber: room.number,
      roomType: room.type,
      checkIn,
      checkOut,
      date: booking.createdDate,
      items: [{
        desc: `${room.type} via ${source} (${roomsCount} room${roomsCount > 1 ? 's' : ''}, ${nights} night${nights > 1 ? 's' : ''})`,
        sac: '996311',
        qty: nights * roomsCount,
        rate: Math.round(amount / (nights * roomsCount)) || amount,
        amount
      }],
      subtotal: amount,
      taxRate,
      tax,
      total: amount + tax,
      paidAmount: amount + tax,
      balance: 0,
      paymentMethod: source,
      status: 'Paid'
    });

    await logAudit(req.admin.name, 'OTA BOOKING ADDED', `${bookingId} ${source} ×${roomsCount} ${room.type}`, hotelId, hotelName);
    textGuest({
      kind: 'booking',
      phone: booking.phone,
      name: booking.guest,
      hotelName,
      hotelId,
      tenantId: booking.tenantId,
      bookingId: booking.id,
      invoiceId,
      reference: booking.id,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      room: booking.roomType,
      amount: amount + tax
    });
    res.status(201).json(booking);
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.get('/public/inventory',(req,res)=>res.status(410).json({error:'The previous website inventory endpoint has been disconnected.'}));

// ============================================================================
// 7. HOUSEKEEPING & MAINTENANCE — Fix Occupancy Wipeout
// ============================================================================
router.get('/housekeeping', requireAuth, requirePermission('housekeeping.view'), async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    let [rooms, staff] = await Promise.all([
      getMappedRooms(),
      Staff.find({ department: 'Housekeeping', ...(scopeHotelId ? { hotelId: scopeHotelId } : {}) })
    ]);

    if (scopeHotelId != null) {
      rooms = rooms.filter(r => r.hotelId != null && Number(r.hotelId) === scopeHotelId);
    }

    const cleaned = rooms.filter(r => cleanlinessLabel(r.cleanliness) === 'Cleaned').length;
    const dirty = rooms.filter(r => cleanlinessLabel(r.cleanliness) === 'Dirty').length;
    const cleaning = rooms.filter(r => cleanlinessLabel(r.cleanliness) === 'Cleaning').length;

    res.json({
      summary: { clean: cleaned, cleaned, dirty, cleaning, inspected: cleaned, total: rooms.length },
      rooms,
      staff
    });
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.put('/housekeeping/room/:number',requireAuth,requirePermission('housekeeping.edit'),async(req,res)=>{
  try {
    const scope=resolveHotelScope(req);
    const group=(await getMappedRooms()).find(r=>r.number===req.params.number&&(scope===null||r.hotelId===scope));
    if(!group)return res.status(404).json({error:'Room type not found or access denied.'});
    const changes={cleanliness:req.body.cleanliness||'Cleaned'};
    if(req.body.attendant)changes.assignedAttendant=req.body.attendant;
    const ready=['Clean','Cleaned','Inspected'].includes(changes.cleanliness);
    if(req.body.status && req.body.status!=='Dirty' && group.status!=='Occupied')changes.status=req.body.status;
    if(ready){
      changes.dirtyUnits=0;
      if(!['Occupied','Maintenance','Blocked'].includes(group.status))changes.status='Available';
    }
    await Room.updateMany({hotelId:group.hotelId,type:group.type,retired:{$ne:true}},{$set:changes});
    await logAudit(req.admin.name,'HOUSEKEEPING UPDATED',group.type,group.hotelId,group.hotelName);
    res.json({...group,...changes});
  }catch(error){sendLiveError(res,error);}
});

router.get('/maintenance', requireAuth, requirePermission('maintenance.view'), async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const tickets = await MaintenanceTicket.find(scopeHotelId ? { hotelId: scopeHotelId } : {}).sort({ createdAt: -1 });
    res.json(tickets);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/maintenance', requireAuth, requirePermission('maintenance.edit'), async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const newTicket = await MaintenanceTicket.create({
      id: `TKT-${Date.now()}`,
      hotelId: scopeHotelId,
      ...req.body
    });
    res.status(201).json(newTicket);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/maintenance/:id', requireAuth, requirePermission('maintenance.edit'), async (req, res) => {
  try {
    const ticket = await MaintenanceTicket.findOneAndUpdate(
      { id: req.params.id },
      { $set: req.body },
      { new: true }
    );
    res.json(ticket);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// 8. CRM: GUESTS, LEADS & COMMUNICATIONS — Hotel Wise
// ============================================================================
router.get('/guests/:id/id-proofs', requireAuth, requirePermission('guests.view'), async (req, res) => {
  try {
    const guest = await Guest.findOne({ id: req.params.id });
    if (!guest) return res.status(404).json({ error: 'Guest not found' });
    if (!isSuperadminRole(req.admin.role) && !inHotelScope(guest.hotelId, resolveHotelScope(req))) {
      return res.status(403).json({ error: 'Access denied: Guest belongs to a different hotel property' });
    }
    res.set('Cache-Control', 'no-store').json(await proofsForGuest(guest));
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Internal Server Error' });
  }
});

router.get('/guests', requireAuth, requirePermission('guests.view'), async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const { search, tier } = req.query;
    let guests = await getMappedGuests(scopeHotelId);

    if (tier && tier !== 'ALL') {
      guests = guests.filter(g => g.tier === tier);
    }
    if (search) {
      const q = String(search).toLowerCase();
      guests = guests.filter(g =>
        String(g.name || '').toLowerCase().includes(q) ||
        String(g.phone || '').toLowerCase().includes(q) ||
        String(g.email || '').toLowerCase().includes(q)
      );
    }
    res.json(guests);
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.post('/guests', requireAuth, requirePermission('guests.create'), async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const newGuest = await Guest.create({
      id: `G-${Date.now().toString().slice(-4)}`,
      hotelId: scopeHotelId,
      hotelName: req.admin.hotelName || '',
      ...req.body,
      totalStays: 0,
      totalSpent: 0,
      loyaltyPoints: null,
      lastStay: 'Active'
    });
    res.status(201).json(newGuest);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/guests/:id', requireAuth, requirePermission('guests.edit'), async (req, res) => {
  try {
    const guest = await Guest.findOneAndUpdate(
      { id: req.params.id },
      { $set: req.body },
      { new: true }
    );
    res.json(guest);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/leads', requireAuth, requirePermission('leads.view'), async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const leads = await Lead.find(scopeHotelId ? { hotelId: scopeHotelId } : {}).sort({ createdAt: -1 });
    res.json({
      enquiries: leads.length,
      contacted: leads.filter(l => l.status === 'Contacted').length,
      proposals: leads.filter(l => l.status === 'Proposal Quoted').length,
      converted: leads.filter(l => l.status === 'Booking Converted').length,
      items: leads
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/leads', requireAuth, requirePermission('leads.create'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    let assignedHotelId = !isSuper
      ? (req.admin.hotelId != null ? Number(req.admin.hotelId) : null)
      : (req.body.hotelId ? Number(req.body.hotelId) : (resolveHotelScope(req) || 1));
    let assignedHotelName = req.admin.hotelName || '';
    if (isSuper && assignedHotelId) {
      const hotelDoc = await Hotel.findOne({ hotelId: assignedHotelId });
      if (hotelDoc) assignedHotelName = hotelDoc.name;
    }
    const assignedTenantId = assignedHotelId ? `HTL-${String(assignedHotelId).padStart(3, '0')}` : '';

    const newLead = await Lead.create({
      id: `LEAD-${Date.now().toString().slice(-5)}`,
      hotelId: assignedHotelId,
      hotelName: assignedHotelName,
      tenantId: assignedTenantId,
      ...Object.fromEntries(
        Object.entries(req.body).filter(([key]) => key !== 'hotelId' && key !== 'hotelName' && key !== 'tenantId')
      ),
      history: [{
        action: 'Lead created',
        changedBy: req.admin.name || req.admin.email || 'System',
        previousValue: '',
        newValue: `New enquiry captured for ${assignedHotelName || 'Hotel #' + assignedHotelId}`,
        changedAt: new Date()
      }]
    });
    res.status(201).json(newLead);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/leads/:id', requireAuth, requirePermission('leads.edit'), async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const accessQuery = buildLeadAccessQuery({
      leadId: req.params.id,
      scopeHotelId,
      isSuperadmin: isSuperadminRole(req.admin.role)
    });
    const existingLead = accessQuery ? await Lead.findOne(accessQuery) : null;
    if (!existingLead) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    const allowedFields = [
      'status',
      'salesperson',
      'followUpDate',
      'followUpTime',
      'followUpAt',
      'remarks',
      'targetDates',
      'roomsNeeded',
      'estBudget',
      'source'
    ];
    const updatePayload = Object.fromEntries(
      Object.entries(req.body).filter(([key]) => allowedFields.includes(key))
    );
    const historyEntries = [];
    const changedBy = req.admin.name || req.admin.email || 'System';

    for (const [field, newValue] of Object.entries(updatePayload)) {
      const previousValue = existingLead[field] ?? '';
      if (String(previousValue) !== String(newValue)) {
        historyEntries.push(buildLeadHistoryEntry({
          field,
          previousValue,
          newValue,
          changedBy,
          changedAt: new Date()
        }));
      }
    }

    const lead = await Lead.findOneAndUpdate(
      accessQuery,
      {
        $set: updatePayload,
        $push: { history: { $each: historyEntries, $slice: -50 } }
      },
      { new: true }
    );
    await logAudit(changedBy, 'LEAD UPDATED', `${lead.id} (${lead.clientName})`, lead.hotelId, lead.hotelName, req.ip);
    res.json(lead);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/messages', requireAuth, requirePermission('communications.view'), async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const msgs = await GuestMessage.find(scopeHotelId ? { hotelId: scopeHotelId } : {}).sort({ createdAt: -1 });
    res.json(msgs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/messages/:id/read', requireAuth, requirePermission('communications.view'), async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const query = { id: req.params.id };
    if (scopeHotelId) query.hotelId = scopeHotelId;
    const msg = await GuestMessage.findOneAndUpdate(query, { $set: { unread: false } }, { new: true });
    if (!msg) return res.status(404).json({ error: 'Message not found' });
    res.json({ id: msg.id, unread: false });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/messages', requireAuth, requirePermission('communications.send'), async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const newMsg = await GuestMessage.create({
      id: `MSG-${Date.now()}`,
      hotelId: scopeHotelId,
      hotelName: req.admin.hotelName || '',
      ...req.body,
      time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      unread: false
    });
    res.status(201).json(newMsg);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// 9. RAZORPAY PAYMENT GATEWAY
// ============================================================================
router.get('/payment/config', (req, res) => {
  res.json({
    keyId: ENV.RAZORPAY_KEY_ID || '',
    currency: 'INR',
    enabled: Boolean(ENV.RAZORPAY_KEY_ID && ENV.RAZORPAY_KEY_SECRET)
  });
});

router.post('/payment/create-order', requireAuth, async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const { amount, bookingId, invoiceId, guestName, guestEmail, guestPhone, notes } = req.body;
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      return res.status(400).json({ error: 'Invalid amount.' });
    }

    let targetHotelId = resolveHotelScope(req);
    let targetHotelName = req.admin?.hotelName || '';
    let targetTenantId = resolveTenantId(req);

    if (invoiceId) {
      const inv = await Invoice.findOne({ id: invoiceId });
      if (inv) {
        if (!isSuper && targetHotelId != null && inv.hotelId != null && Number(inv.hotelId) !== targetHotelId) {
          return res.status(403).json({ error: 'Cannot create payment order for an invoice of another hotel property.' });
        }
        targetHotelId = inv.hotelId != null ? Number(inv.hotelId) : targetHotelId;
        targetHotelName = inv.hotelName || targetHotelName;
        targetTenantId = inv.tenantId || targetTenantId;
      }
    } else if (bookingId) {
      const b = await getMappedBookingById(bookingId);
      if (b) {
        if (!isSuper && targetHotelId != null && b.hotelId != null && Number(b.hotelId) !== targetHotelId) {
          return res.status(403).json({ error: 'Cannot create payment order for a reservation of another hotel property.' });
        }
        targetHotelId = b.hotelId != null ? Number(b.hotelId) : targetHotelId;
        targetHotelName = b.hotelName || targetHotelName;
        targetTenantId = b.tenantId || targetTenantId;
      }
    }

    if (!targetTenantId && targetHotelId) {
      targetTenantId = `HTL-${String(targetHotelId).padStart(3, '0')}`;
    }

    const cleanReceipt = `rcpt_${String(bookingId || invoiceId || Date.now()).replace(/[^a-zA-Z0-9_]/g, '').slice(-30)}`;
    const order = await createRazorpayOrder({
      amount: numAmount,
      currency: 'INR',
      receipt: cleanReceipt,
      notes: {
        bookingId: String(bookingId || ''),
        invoiceId: String(invoiceId || ''),
        guestName: String(guestName || 'Guest'),
        hotelId: String(targetHotelId || ''),
        hotelName: String(targetHotelName || ''),
        tenantId: String(targetTenantId || ''),
        ...(notes || {})
      }
    });

    const paymentRecord = await Payment.create({
      id: `PAY-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      hotelId: targetHotelId,
      hotelName: targetHotelName,
      tenantId: targetTenantId,
      razorpayOrderId: order.id,
      bookingId: bookingId || '',
      invoiceId: invoiceId || '',
      guestName: guestName || 'Valued Guest',
      guestEmail: guestEmail || '',
      guestPhone: guestPhone || '',
      amount: numAmount,
      amountInPaise: order.amount,
      currency: 'INR',
      status: 'created',
      method: 'razorpay',
      receipt: cleanReceipt,
      notes: order.notes || {}
    });

    res.json({
      success: true,
      orderId: order.id,
      amount: order.amount,
      amountInRupees: numAmount,
      currency: order.currency,
      keyId: ENV.RAZORPAY_KEY_ID,
      paymentRecordId: paymentRecord.id,
      hotelId: targetHotelId,
      tenantId: targetTenantId
    });
  } catch (err) {
    console.error('[Razorpay create-order error]:', err);
    res.status(500).json({ error: err.message || 'Failed to create Razorpay order' });
  }
});

router.post('/payment/verify', requireAuth, async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      bookingId,
      invoiceId,
      amount
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        error: 'Missing Razorpay verification parameters.'
      });
    }

    const isValid = verifyPaymentSignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    });

    if (!isValid) {
      return res.status(400).json({
        success: false,
        error: 'Payment signature verification failed.'
      });
    }

    let payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id });

    // Multi-tenant isolation check: Ensure payment belongs to caller's hotel property
    if (payment && !isSuper) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      const myTenantId = resolveTenantId(req);
      const match = (payment.hotelId != null && Number(payment.hotelId) === myHotelId) ||
                    (myTenantId && payment.tenantId === myTenantId);
      if (!match) {
        return res.status(403).json({ error: 'Access denied: Payment transaction belongs to another hotel property.' });
      }
    }

    let razorpayPayment = null;
    let paymentMethod = 'Razorpay';
    try {
      razorpayPayment = await fetchPaymentDetails(razorpay_payment_id);
      if (razorpayPayment?.method) {
        paymentMethod = `Razorpay (${razorpayPayment.method.toUpperCase()})`;
      }
    } catch (e) {
      console.warn('Could not fetch payment details:', e.message);
    }

    const paidAmount = Number(amount || (razorpayPayment ? razorpayPayment.amount / 100 : 0));

    if (payment) {
      payment.razorpayPaymentId = razorpay_payment_id;
      payment.razorpaySignature = razorpay_signature;
      payment.status = 'captured';
      payment.method = paymentMethod;
      payment.verifiedAt = new Date();
      await payment.save();
    }

    let updatedInvoice = null;
    if (invoiceId) {
      const inv = await Invoice.findOne({ id: invoiceId });
      if (inv) {
        inv.paidAmount = Math.min(inv.total, (inv.paidAmount || 0) + paidAmount);
        inv.balance = Math.max(0, inv.total - inv.paidAmount);
        inv.paymentMethod = paymentMethod;
        inv.status = inv.balance <= 0 ? 'Paid' : 'Partial';
        await inv.save();
        updatedInvoice = inv;
      }
    }

    res.json({
      success: true,
      message: 'Payment verified and folio updated!',
      payment,
      invoice: updatedInvoice
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/payment/webhook', async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const rawBody = req.rawBody || JSON.stringify(req.body);

    if (!verifyWebhookSignature({ rawBody, signature })) {
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }

    const { event, payload } = req.body;
    if (event === 'payment.captured' || event === 'order.paid') {
      const paymentEntity = payload.payment?.entity;
      if (paymentEntity) {
        await Payment.findOneAndUpdate(
          { razorpayOrderId: paymentEntity.order_id },
          {
            $set: {
              status: 'captured',
              razorpayPaymentId: paymentEntity.id,
              method: `Razorpay (${(paymentEntity.method || 'online').toUpperCase()})`,
              verifiedAt: new Date()
            }
          },
          { upsert: true }
        );
      }
    }
    res.json({ status: 'ok' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/payments', requireAuth, async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const myTenantId = resolveTenantId(req);
    const { status, search, limit = 50 } = req.query;

    const query = {};
    if (!isSuper) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      query.$or = [
        { hotelId: myHotelId },
        ...(myTenantId ? [{ tenantId: myTenantId }] : [])
      ];
    } else if (scopeHotelId != null) {
      query.hotelId = scopeHotelId;
    } else if (req.query.hotelId && req.query.hotelId !== 'ALL') {
      query.hotelId = Number(req.query.hotelId);
    }

    if (status && status !== 'ALL') query.status = status;
    if (search) {
      const searchRegex = new RegExp(search, 'i');
      const searchCond = [
        { razorpayPaymentId: searchRegex },
        { razorpayOrderId: searchRegex },
        { guestName: searchRegex },
        { invoiceId: searchRegex },
        { bookingId: searchRegex }
      ];
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchCond }];
        delete query.$or;
      } else {
        query.$or = searchCond;
      }
    }

    const payments = await Payment.find(query).sort({ createdAt: -1 }).limit(Number(limit));
    res.json(payments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// 10. NOTIFICATIONS, TASKS, AUDIT & REPORTS
// ============================================================================
router.get('/tasks', requireAuth, async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const tasks = await Task.find(scopeHotelId ? { hotelId: scopeHotelId } : {}).sort({ completed: 1, createdAt: -1 });
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/tasks', requireAuth, async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const newTask = await Task.create({
      id: `TSK-${Date.now()}`,
      hotelId: scopeHotelId,
      ...req.body,
      completed: false
    });
    res.status(201).json(newTask);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/tasks/:id/toggle', requireAuth, async (req, res) => {
  try {
    const task = await Task.findOne({ id: req.params.id });
    if (!task) return res.status(404).json({ error: 'Task not found' });
    task.completed = !task.completed;
    await task.save();
    res.json(task);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/notifications', requireAuth, async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const filter = !isSuper
      ? {
          $or: [
            ...(scopeHotelId ? [{ hotelId: scopeHotelId }] : []),
            { hotelId: null },
            { hotelId: 0 },
            { hotelId: { $exists: false } },
            { targetUser: req.admin.name },
            { targetUser: req.admin.email }
          ]
        }
      : (scopeHotelId ? { $or: [{ hotelId: scopeHotelId }, { hotelId: null }, { hotelId: 0 }] } : {});
    const notifs = await Notification.find(filter).sort({ createdAt: -1 }).limit(30);
    res.json(notifs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/notifications/mark-all-read', requireAuth, async (req, res) => {
  try {
    await Notification.updateMany({}, { $set: { unread: false } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/notifications/:id/read', requireAuth, async (req, res) => {
  try {
    const notif = await Notification.findOneAndUpdate({ id: req.params.id }, { $set: { unread: false } }, { new: true });
    res.json(notif);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/rates', requireAuth, async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const [rates, coupons] = await Promise.all([
      RateRule.find(scopeHotelId ? { hotelId: scopeHotelId } : {}),
      Coupon.find(scopeHotelId ? { hotelId: scopeHotelId } : {})
    ]);
    res.json({ rates, coupons });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/rates', requireAuth, requirePermission('rates.edit'), async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const newRate = await RateRule.create({
      id: `RATE-${Date.now()}`,
      hotelId: scopeHotelId,
      ...req.body
    });
    res.status(201).json(newRate);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/coupons', requireAuth, requirePermission('rates.edit'), async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const newCoupon = await Coupon.create({
      ...req.body,
      hotelId: scopeHotelId,
      used: 0
    });
    res.status(201).json(newCoupon);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/staff', requireAuth, async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    let query = {};
    if (!isSuper) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      const myTenantId = resolveTenantId(req);
      query.$or = [
        { hotelId: myHotelId },
        ...(myTenantId ? [{ tenantId: myTenantId }] : [])
      ];
    } else {
      const scopeHotelId = resolveHotelScope(req);
      if (scopeHotelId) {
        query.hotelId = scopeHotelId;
      } else if (req.query.hotelId && req.query.hotelId !== 'ALL') {
        query.hotelId = Number(req.query.hotelId);
      }
    }
    const staff = await Staff.find(query).sort({ department: 1, name: 1 });
    res.json(staff);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/staff', requireAuth, requirePermission('users.manage'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const assignedHotelId = isSuper
      ? (req.body.hotelId != null ? Number(req.body.hotelId) : resolveHotelScope(req))
      : req.admin.hotelId;
    const assignedTenantId = assignedHotelId ? `HTL-${String(assignedHotelId).padStart(3, '0')}` : '';

    const newStaff = await Staff.create({
      id: `STAFF-${Date.now()}`,
      hotelId: assignedHotelId,
      hotelName: req.body.hotelName || req.admin.hotelName || '',
      tenantId: assignedTenantId,
      ...req.body
    });
    res.status(201).json(newStaff);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/staff/:id', requireAuth, requirePermission('users.manage'), async (req, res) => {
  try {
    const { user, staffMember } = await findUserOrStaff(req.params.id);
    if (!staffMember && !user) {
      return res.status(404).json({ error: 'Staff member not found' });
    }

    const isSuper = isSuperadminRole(req.admin.role);
    const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
    const myTenantId = resolveTenantId(req);

    const targetHotelId = staffMember ? staffMember.hotelId : user.hotelId;
    const targetTenantId = staffMember ? staffMember.tenantId : user.tenantId;
    const belongsToMyHotel = (targetHotelId != null && Number(targetHotelId) === myHotelId) ||
      (myTenantId && targetTenantId === myTenantId);

    if (!isSuper && !belongsToMyHotel) {
      return res.status(403).json({ error: 'Access denied: You can only manage staff of your assigned hotel property.' });
    }

    if (staffMember) {
      if (req.body.name) staffMember.name = req.body.name.trim();
      if (req.body.phone !== undefined) staffMember.phone = req.body.phone;
      if (req.body.department) staffMember.department = req.body.department;
      if (req.body.role || req.body.designation) staffMember.role = req.body.role || req.body.designation;
      if (req.body.status) staffMember.status = req.body.status;
      await staffMember.save();
    }

    if (user) {
      if (req.body.name) user.name = req.body.name.trim();
      if (req.body.phone !== undefined) user.phone = req.body.phone;
      if (req.body.status) user.status = req.body.status;
      if (req.body.role && req.body.role !== 'Superadmin') user.role = req.body.role;
      if (req.body.designation) user.designation = req.body.designation;
      await user.save();
    }

    await logAudit(
      req.admin.name,
      'STAFF UPDATED',
      `${staffMember?.email || user?.email} (${staffMember?.role || user?.role})`,
      targetHotelId,
      staffMember?.hotelName || user?.hotelName
    );

    res.json(staffMember || publicAdmin(user));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/staff/:id', requireAuth, requirePermission('users.manage'), async (req, res) => {
  try {
    const { user, staffMember } = await findUserOrStaff(req.params.id);
    if (!staffMember && !user) {
      return res.status(404).json({ error: 'Staff member not found' });
    }

    const isSuper = isSuperadminRole(req.admin.role);
    const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
    const myTenantId = resolveTenantId(req);

    const targetHotelId = staffMember ? staffMember.hotelId : user.hotelId;
    const targetTenantId = staffMember ? staffMember.tenantId : user.tenantId;
    const belongsToMyHotel = (targetHotelId != null && Number(targetHotelId) === myHotelId) ||
      (myTenantId && targetTenantId === myTenantId);

    if (!isSuper && !belongsToMyHotel) {
      return res.status(403).json({ error: 'Access denied: You can only remove staff from your hotel.' });
    }

    if (staffMember) {
      staffMember.status = 'Inactive';
      await staffMember.save();
    }
    if (user) {
      user.status = 'Inactive';
      await user.save();
    }

    await logAudit(
      req.admin.name,
      'STAFF DEACTIVATED',
      staffMember?.email || user?.email,
      targetHotelId,
      staffMember?.hotelName || user?.hotelName
    );

    res.json({ success: true, message: 'Staff member deactivated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/audit-logs', requireAuth, requireSuperadmin, async (req, res) => {
  try {
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(50);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/reports/summary', requireAuth, requirePermission('reports.view'), async (req, res) => {
  try {
    const scopeHotelId = resolveHotelScope(req);
    const { bookings, invoices, rooms } = await getLiveOpsData();

    let filteredBookings = bookings;
    let filteredRooms = rooms;
    if (scopeHotelId != null) {
      filteredBookings = bookings.filter(b => b.hotelId != null && Number(b.hotelId) === scopeHotelId);
      filteredRooms = rooms.filter(r => r.hotelId != null && Number(r.hotelId) === scopeHotelId);
    }

    const totalRevenue = filteredBookings.reduce((acc, b) => acc + (b.paidAmount || 0), 0);
    const totalBookings = filteredBookings.length;
    const totalRooms = filteredRooms.length;

    res.json({
      scopeHotelId,
      totalRevenue,
      totalBookings,
      totalRooms,
      adr: totalBookings > 0 ? Math.round(totalRevenue / totalBookings) : 0
    });
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.get('/search', requireAuth, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    if (!q) return res.json({ bookings: [], guests: [], rooms: [], invoices: [] });

    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const myTenantId = resolveTenantId(req);

    let [bookings, guests, rooms, invoices, quotations] = await Promise.all([
      getMappedBookings(),
      getMappedGuests(scopeHotelId),
      getMappedRooms(),
      getMappedInvoices(scopeHotelId).catch(() => []),
      Quotation.find().lean().catch(() => [])
    ]);

    if (!isSuper) {
      const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
      bookings = bookings.filter(b =>
        (b.hotelId != null && Number(b.hotelId) === myHotelId) ||
        (myTenantId && b.tenantId === myTenantId)
      );
      rooms = rooms.filter(r =>
        (r.hotelId != null && Number(r.hotelId) === myHotelId) ||
        (myTenantId && r.tenantId === myTenantId)
      );
      invoices = invoices.filter(i =>
        (i.hotelId != null && Number(i.hotelId) === myHotelId) ||
        (myTenantId && i.tenantId === myTenantId)
      );
      guests = guests.filter(g =>
        (g.hotelId != null && Number(g.hotelId) === myHotelId) ||
        (myTenantId && g.tenantId === myTenantId)
      );
      quotations = quotations.filter(q =>
        (q.hotelId != null && Number(q.hotelId) === myHotelId) ||
        (myTenantId && q.tenantId === myTenantId)
      );
    } else if (scopeHotelId != null) {
      bookings = bookings.filter(b => b.hotelId != null && Number(b.hotelId) === scopeHotelId);
      rooms = rooms.filter(r => r.hotelId != null && Number(r.hotelId) === scopeHotelId);
      invoices = invoices.filter(i => i.hotelId != null && Number(i.hotelId) === scopeHotelId);
      guests = guests.filter(g => g.hotelId != null && Number(g.hotelId) === scopeHotelId);
      quotations = quotations.filter(q => q.hotelId != null && Number(q.hotelId) === scopeHotelId);
    }

    const matchingBookings = bookings.filter(b =>
      String(b.guest || '').toLowerCase().includes(q) ||
      String(b.id || '').toLowerCase().includes(q) ||
      String(b.code || '').toLowerCase().includes(q) ||
      String(b.phone || '').toLowerCase().includes(q) ||
      String(b.roomNumber || '').toLowerCase().includes(q)
    ).slice(0, 5);

    const matchingGuests = guests.filter(g =>
      String(g.name || '').toLowerCase().includes(q) ||
      String(g.phone || '').toLowerCase().includes(q) ||
      String(g.email || '').toLowerCase().includes(q)
    ).slice(0, 5);

    const matchingRooms = rooms.filter(r =>
      String(r.number || '').toLowerCase().includes(q) ||
      String(r.type || '').toLowerCase().includes(q)
    ).slice(0, 5);

    const matchingInvoices = (invoices || []).filter(inv =>
      String(inv.id || '').toLowerCase().includes(q) ||
      String(inv.guestName || '').toLowerCase().includes(q) ||
      String(inv.bookingId || '').toLowerCase().includes(q)
    ).slice(0, 5);

    const matchingQuotations = (quotations || []).filter(qt =>
      String(qt.id || '').toLowerCase().includes(q) ||
      String(qt.clientName || '').toLowerCase().includes(q) ||
      String(qt.clientCompany || '').toLowerCase().includes(q) ||
      String(qt.roomType || '').toLowerCase().includes(q)
    ).slice(0, 5);

    res.json({
      bookings: matchingBookings,
      guests: matchingGuests,
      rooms: matchingRooms,
      invoices: matchingInvoices,
      quotations: matchingQuotations
    });
  } catch (err) {
    res.status(500).json({ error: err.message, bookings: [], guests: [], rooms: [], invoices: [], quotations: [] });
  }
});

export default router;
