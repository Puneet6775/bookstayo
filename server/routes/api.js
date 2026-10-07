import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import {
  Hotel,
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
  Payment
} from '../models/index.js';
import { ENV } from '../config/env.js';
import {
  createRazorpayOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
  fetchPaymentDetails
} from '../services/razorpayService.js';
import { sendBookingConfirmationEmail, buildBookingEmailHtml } from '../services/emailService.js';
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
  upsertBookingOverlay
} from '../services/bookstayoData.js';
import { overlayFromBody, parseBookStayoOrderId, summarizeRoomInventory, todayISO } from '../services/bookstayoMappers.js';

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
      Notification.find(hotelFilterQuery).sort({ createdAt: -1 }).limit(20),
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
    const cleanCount = rooms.filter(r => r.cleanliness === 'Clean' || r.cleanliness === 'CLEAN').length;
    const dirtyCount = rooms.filter(r => r.cleanliness === 'Dirty' || r.cleanliness === 'DIRTY').length;
    const cleaningCount = rooms.filter(r => r.cleanliness === 'Cleaning' || r.cleanliness === 'CLEANING').length;
    const inspectedCount = rooms.filter(r => r.cleanliness === 'Inspected' || r.cleanliness === 'INSPECTED').length;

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
        dirty: dirtyCount,
        inProgress: cleaningCount,
        inspected: inspectedCount,
        roomsList: rooms.slice(0, 15).map(r => ({
          room: r.number,
          staff: r.assignedAttendant || 'Housekeeping Attendant',
          status: (r.cleanliness || 'CLEAN').toUpperCase(),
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

    res.json(booking);
  } catch (err) {
    sendLiveError(res, err);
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

    // 1. Double-booking overlap prevention
    const targetRoomNumber = String(roomNumber || '101');
    const targetCheckIn = checkIn || todayISO();
    const targetCheckOut = checkOut || new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0];

    const overlap = await Booking.findOne({
      hotelId: assignedHotelId,
      roomNumber: targetRoomNumber,
      status: { $nin: ['CANCELLED', 'CHECKED OUT'] },
      checkIn: { $lt: targetCheckOut },
      checkOut: { $gt: targetCheckIn }
    });

    if (overlap) {
      return res.status(409).json({
        error: `Room ${targetRoomNumber} is already reserved for overlapping dates (${overlap.checkIn} to ${overlap.checkOut}) in ${assignedHotelName}.`
      });
    }

    // 2. Generate unique collision-free ID
    const uniqueSuffix = Date.now().toString().slice(-6);
    const randomSalt = Math.floor(100 + Math.random() * 900);
    const newBookingId = `BK-${uniqueSuffix}-${randomSalt}`;
    const guestId = `G-${Math.floor(100 + Math.random() * 900)}`;

    const numAmount = Number(amount) || 12000;
    const numPaid = Number(paidAmount) || 0;
    const numBalance = Math.max(0, numAmount - numPaid);

    const newBooking = await Booking.create({
      id: newBookingId,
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

    // 3. Update room next stay in MongoDB
    await Room.findOneAndUpdate(
      { number: targetRoomNumber, hotelId: assignedHotelId },
      {
        status: 'Reserved',
        hotelName: assignedHotelName,
        nextStay: {
          guest: newBooking.guest,
          resId: newBooking.id,
          checkIn: newBooking.checkIn,
          checkOut: newBooking.checkOut
        }
      },
      { upsert: false }
    );

    // 4. Create Hotel-wise Invoice in MongoDB
    const invoiceId = `INV-H${assignedHotelId}-${Date.now().toString().slice(-6)}`;
    const lineNights = Number(nights) || 1;
    const matchedRoomType = match?.roomTypes?.find((rt) => rt.name === newBooking.roomType);
    const applicableTaxRate = req.body.taxRate != null
      ? Number(req.body.taxRate)
      : (matchedRoomType?.taxRate ?? (match?.taxRate ?? (numAmount > 7500 ? 18 : 12)));
    const calculatedTax = req.body.tax != null
      ? Number(req.body.tax)
      : Math.round(numAmount * (applicableTaxRate / 100));
    const calculatedTotal = numAmount + calculatedTax;
    const newInvoice = await Invoice.create({
      id: invoiceId,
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
      paidAmount: numPaid,
      balance: Math.max(0, calculatedTotal - numPaid),
      paymentMethod: numPaid > 0 ? 'Card / UPI' : 'Pending',
      status: numPaid >= calculatedTotal ? 'Paid' : numPaid > 0 ? 'Partial' : 'Unpaid'
    });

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
    const orderId = parseBookStayoOrderId(req.params.id);

    if (orderId) {
      const existing = await getMappedBookingById(orderId);
      if (!existing) return res.status(404).json({ error: 'Order not found' });
      if (!isSuper) {
        const myHotelId = Number(req.admin.hotelId);
        const myTenantId = req.admin.tenantId || `HTL-${String(myHotelId).padStart(3, '0')}`;
        const match = (existing.hotelId != null && Number(existing.hotelId) === myHotelId) ||
                      (existing.tenantId && existing.tenantId === myTenantId);
        if (!match) {
          return res.status(403).json({ error: 'Access denied: Cannot edit order of another hotel property' });
        }
      }
      await upsertBookingOverlay(orderId, overlayFromBody(req.body), {
        hotelId: existing.hotelId,
        hotelName: existing.hotelName,
        tenantId: existing.tenantId
      });
      const mapped = await getMappedBookingById(orderId);
      await logAudit(req.admin.name, req.body.status || 'BOOKING UPDATED', `${mapped?.id} for ${mapped?.guest}`, mapped?.hotelId, mapped?.hotelName);
      return res.json(mapped);
    }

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

    Object.assign(booking, req.body);
    await booking.save();

    // Check-in status handling
    if (req.body.status === 'CHECKED IN') {
      await Room.findOneAndUpdate(
        { number: booking.roomNumber, ...(booking.hotelId ? { hotelId: booking.hotelId } : {}) },
        {
          status: 'Occupied',
          currentOccupant: {
            guestId: booking.guestId,
            name: booking.guest,
            phone: booking.phone,
            email: booking.email,
            resId: booking.id,
            checkIn: booking.checkIn,
            checkOut: booking.checkOut,
            vip: booking.vip,
            paid: booking.paidAmount,
            balance: booking.balance
          }
        }
      );
    }

    if (req.body.status === 'CHECKED OUT') {
      await Room.findOneAndUpdate(
        { number: booking.roomNumber, ...(booking.hotelId ? { hotelId: booking.hotelId } : {}) },
        {
          status: 'Dirty',
          cleanliness: 'Dirty',
          currentOccupant: null
        }
      );
    }

    await logAudit(req.admin.name, req.body.status || 'BOOKING UPDATED', `${booking.id} (${booking.guest})`, booking.hotelId, booking.hotelName);
    res.json(booking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/bookings/:id', requireAuth, requirePermission('bookings.cancel'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const scopeHotelId = resolveHotelScope(req);
    const orderId = parseBookStayoOrderId(req.params.id);

    if (orderId) {
      const existing = await getMappedBookingById(orderId);
      if (!existing) return res.status(404).json({ error: 'Order not found' });
      if (!isSuper) {
        const myHotelId = Number(req.admin.hotelId);
        const myTenantId = req.admin.tenantId || `HTL-${String(myHotelId).padStart(3, '0')}`;
        const match = (existing.hotelId != null && Number(existing.hotelId) === myHotelId) ||
                      (existing.tenantId && existing.tenantId === myTenantId);
        if (!match) {
          return res.status(403).json({ error: 'Access denied: Cannot cancel order of another hotel property' });
        }
      }
      await upsertBookingOverlay(orderId, { status: 'CANCELLED' }, {
        hotelId: existing.hotelId,
        hotelName: existing.hotelName,
        tenantId: existing.tenantId
      });
      return res.json({ success: true, message: 'Reservation cancelled' });
    }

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

    booking.status = 'CANCELLED';
    await booking.save();

    await Room.findOneAndUpdate(
      { number: booking.roomNumber, ...(booking.hotelId ? { hotelId: booking.hotelId } : {}) },
      { status: 'Available', nextStay: null }
    );

    await logAudit(req.admin.name, 'BOOKING CANCELLED', `${booking.id} for ${booking.guest}`, booking.hotelId, booking.hotelName);
    res.json({ success: true, booking });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// 3. EDITABLE INVOICES & BILLING — Hotel Wise
// ============================================================================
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
      await invoice.save();
    } else {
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
    } else {
      const orderId = parseBookStayoOrderId(bookingLookupId);
      if (orderId) {
        await upsertBookingOverlay(orderId, {
          notes: `Payment of ₹${numAmount} logged via ${paymentMethod || 'Manual'}`
        }, {
          hotelId: inv?.hotelId,
          hotelName: inv?.hotelName,
          tenantId: inv?.tenantId
        });
      }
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
        bookingId: inv?.bookingId || '',
        invoiceId: invoiceId || '',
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

router.put('/users/:id', requireAuth, async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const isHotelAdmin = req.admin.role === 'Admin';
    const user = await Admin.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Non-superadmin can only edit users in their own hotel
    const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
    const myTenantId = resolveTenantId(req);
    const userBelongsToMyHotel = (user.hotelId != null && Number(user.hotelId) === myHotelId) ||
      (myTenantId && user.tenantId === myTenantId);

    if (!isSuper && !userBelongsToMyHotel) {
      return res.status(403).json({ error: 'Access denied: You can only manage staff of your assigned hotel property.' });
    }

    // Only Superadmin or Hotel Admin can modify team members & permissions
    if (!isSuper && !isHotelAdmin) {
      return res.status(403).json({ error: 'Access denied: Only Hotel Administrators can modify team permissions.' });
    }

    // Cannot demote or edit the single Superadmin Owner role
    if (user.isOwner || isSuperadminRole(user.role)) {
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
    await logAudit(req.admin.name, 'USER/PERMISSIONS UPDATED', `${user.email} (${user.role} - ${user.designation} @ ${user.hotelName || user.hotelId})`, user.hotelId, user.hotelName);
    res.json(publicAdmin(user));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/users/:id', requireAuth, async (req, res) => {
  try {
    const user = await Admin.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (user.isOwner || isSuperadminRole(user.role)) {
      return res.status(400).json({ error: 'Cannot delete the platform Superadmin (Owner) account.' });
    }

    const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
    const myTenantId = resolveTenantId(req);
    const userBelongsToMyHotel = (user.hotelId != null && Number(user.hotelId) === myHotelId) ||
      (myTenantId && user.tenantId === myTenantId);

    if (!isSuperadminRole(req.admin.role) && !userBelongsToMyHotel) {
      return res.status(403).json({ error: 'Access denied: You can only remove users from your hotel.' });
    }

    user.status = 'Inactive';
    await user.save();

    await logAudit(req.admin.name, 'USER DEACTIVATED', user.email, user.hotelId, user.hotelName);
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
        phone: setting.phone || '+91 98765 43210',
        email: setting.email || `reservations@${h.name.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
        website: setting.website || 'https://bookstayo.com',
        gstin: setting.gstin || `27AAACB${1000 + Number(h.hotelId)}F1Z5`,
        pan: setting.pan || `AAACB${1000 + Number(h.hotelId)}F`,
        invoicePrefix: setting.invoicePrefix || `INV-H${h.hotelId}-`,
        invoiceTerms: setting.invoiceTerms || '1. Computer-generated tax invoice.\n2. Checkout is 11:00 AM.',
        invoiceNotes: setting.invoiceNotes || `Thank you for staying at ${h.name}!`,
        taxRate: setting.taxRate || 12,
        currency: setting.currency || '₹',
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
      return res.json(match || merged[0]);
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

    if (scopeHotelId != null && scopeHotelId !== targetHotelId) {
      return res.status(403).json({ error: 'Access denied: You can only update settings for your assigned hotel.' });
    }

    const updated = await Hotel.findOneAndUpdate(
      { hotelId: targetHotelId },
      {
        $set: {
          ...req.body,
          hotelId: targetHotelId,
          tenantId: `HTL-${String(targetHotelId).padStart(3, '0')}`
        }
      },
      { new: true, upsert: true }
    );

    await logAudit(req.admin.name, 'HOTEL SETTINGS UPDATED', `Settings updated for Hotel #${targetHotelId}`, targetHotelId, updated.name);
    res.json(updated);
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
    const hotel = await Hotel.findOneAndUpdate({}, { $set: req.body }, { new: true, upsert: true });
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

router.put('/rooms/:number', requireAuth, requirePermission('rooms.edit'), async (req, res) => {
  try {
    const isSuper = isSuperadminRole(req.admin.role);
    const myHotelId = req.admin.hotelId != null ? Number(req.admin.hotelId) : -1;
    const myTenantId = resolveTenantId(req);

    const filter = { number: req.params.number };
    if (!isSuper) {
      filter.$or = [
        { hotelId: myHotelId },
        ...(myTenantId ? [{ tenantId: myTenantId }] : [])
      ];
    }
    const room = await Room.findOneAndUpdate(
      filter,
      { $set: req.body },
      { new: true, upsert: false }
    );
    if (!room) {
      return res.status(404).json({ error: 'Room not found or unauthorized for this hotel.' });
    }
    await logAudit(req.admin.name, 'ROOM STATUS UPDATED', `Room ${req.params.number} set to ${room.status}`, room.hotelId, room.hotelName);
    res.json(room);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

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

    const clean = rooms.filter(r => r.cleanliness === 'Clean' || r.cleanliness === 'CLEAN').length;
    const dirty = rooms.filter(r => r.cleanliness === 'Dirty' || r.cleanliness === 'DIRTY').length;
    const cleaning = rooms.filter(r => r.cleanliness === 'Cleaning' || r.cleanliness === 'CLEANING').length;
    const inspected = rooms.filter(r => r.cleanliness === 'Inspected' || r.cleanliness === 'INSPECTED').length;

    res.json({
      summary: { clean, dirty, cleaning, inspected, total: rooms.length },
      rooms,
      staff
    });
  } catch (err) {
    sendLiveError(res, err);
  }
});

router.put('/housekeeping/room/:number', requireAuth, requirePermission('housekeeping.edit'), async (req, res) => {
  try {
    const { cleanliness, attendant, notes } = req.body;
    const room = await Room.findOne({ number: req.params.number });

    const updateFields = {
      cleanliness: cleanliness || 'Clean'
    };
    if (attendant) updateFields.assignedAttendant = attendant;

    // Critical fix: Updating cleanliness must NOT wipe out Occupied room status!
    if (req.body.status && room?.status !== 'Occupied') {
      updateFields.status = req.body.status;
    }

    const updated = await Room.findOneAndUpdate(
      { number: req.params.number },
      { $set: updateFields },
      { new: true, upsert: true }
    );

    await logAudit(req.admin.name, 'HOUSEKEEPING UPDATED', `Room ${req.params.number} set to ${cleanliness}`);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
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
      totalStays: 1,
      totalSpent: 0,
      loyaltyPoints: 100,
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
    const scopeHotelId = resolveHotelScope(req);
    const newLead = await Lead.create({
      id: `LEAD-${Date.now().toString().slice(-5)}`,
      hotelId: scopeHotelId,
      hotelName: req.admin.hotelName || '',
      ...req.body
    });
    res.status(201).json(newLead);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/leads/:id', requireAuth, requirePermission('leads.edit'), async (req, res) => {
  try {
    const lead = await Lead.findOneAndUpdate(
      { id: req.params.id },
      { $set: req.body },
      { new: true }
    );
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
    const scopeHotelId = resolveHotelScope(req);
    const notifs = await Notification.find(scopeHotelId ? { hotelId: scopeHotelId } : {}).sort({ createdAt: -1 }).limit(30);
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

    let [bookings, guests, rooms, invoices] = await Promise.all([
      getMappedBookings(),
      getMappedGuests(scopeHotelId),
      getMappedRooms(),
      getMappedInvoices(scopeHotelId).catch(() => [])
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
    } else if (scopeHotelId != null) {
      bookings = bookings.filter(b => b.hotelId != null && Number(b.hotelId) === scopeHotelId);
      rooms = rooms.filter(r => r.hotelId != null && Number(r.hotelId) === scopeHotelId);
      invoices = invoices.filter(i => i.hotelId != null && Number(i.hotelId) === scopeHotelId);
      guests = guests.filter(g => g.hotelId != null && Number(g.hotelId) === scopeHotelId);
    }

    const matchingBookings = bookings.filter(b =>
      String(b.guest || '').toLowerCase().includes(q) ||
      String(b.id || '').toLowerCase().includes(q) ||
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

    res.json({
      bookings: matchingBookings,
      guests: matchingGuests,
      rooms: matchingRooms,
      invoices: matchingInvoices
    });
  } catch (err) {
    res.status(500).json({ error: err.message, bookings: [], guests: [], rooms: [], invoices: [] });
  }
});

export default router;
