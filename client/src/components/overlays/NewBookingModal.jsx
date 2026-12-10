import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import confetti from 'canvas-confetti';
import {
  Calendar,
  Clock,
  User,
  Phone,
  Mail,
  Home,
  CreditCard,
  Sparkles,
  Check,
  CheckCircle2,
  FileText,
  ExternalLink,
  Plus,
  UserPlus,
  Briefcase
} from 'lucide-react';
import { initiateRazorpayPayment } from '../../utils/razorpay';
import { showToast } from '../common/Toast';
import { api } from '../../api/client';
import { AddTeamMemberModal } from './AddTeamMemberModal';
import { Select } from '../common/Select';

const CHECK_IN_PRESETS = [
  { label: '12:00 PM', value: '12:00' },
  { label: '01:00 PM', value: '13:00' },
  { label: '02:00 PM (Standard)', value: '14:00' },
  { label: '03:00 PM', value: '15:00' },
  { label: '04:00 PM', value: '16:00' },
  { label: '06:00 PM (Late)', value: '18:00' }
];

const CHECK_OUT_PRESETS = [
  { label: '09:00 AM', value: '09:00' },
  { label: '10:00 AM', value: '10:00' },
  { label: '11:00 AM (Standard)', value: '11:00' },
  { label: '12:00 PM (Late Check-out)', value: '12:00' },
  { label: '01:00 PM', value: '13:00' },
  { label: '02:00 PM', value: '14:00' }
];

export function NewBookingModal({
  isOpen,
  onClose,
  onSubmit,
  rooms = [],
  hotels = [],
  staff = [],
  onStaffCreated = null,
  preselectedRoom = null,
  preselectedGuest = null,
  preselectedHotel = null,
  initialDates = null,
  currentUser = null,
  isSuperadmin = false
}) {
  const userHotelId = (!isSuperadmin && currentUser?.hotelId) ? Number(currentUser.hotelId) : null;
  const userHotelName = (!isSuperadmin && currentUser?.hotelName) ? currentUser.hotelName : null;

  // Filter available rooms matching user's hotel if not superadmin
  const scopedRooms = userHotelId || userHotelName
    ? rooms.filter(r => (userHotelId && r.hotelId != null) ? Number(r.hotelId) === userHotelId : (userHotelName && r.hotelName ? r.hotelName.toLowerCase() === userHotelName.toLowerCase() : true))
    : rooms;

  const availableRooms = scopedRooms.filter(r => (r.status === 'Available' && r.available !== 0) || r.number === preselectedRoom?.number);
  const firstRoom = preselectedRoom || availableRooms[0] || null;

  const defaultCheckIn = initialDates?.checkIn || new Date().toISOString().split('T')[0];
  const defaultCheckOut = initialDates?.checkOut || new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0];
  const defaultNights = initialDates?.nights || Math.max(1, Math.round((new Date(defaultCheckOut) - new Date(defaultCheckIn)) / 86400000) || 2);
  const defaultPrice = Number(firstRoom?.basePrice || 0);

  const [formData, setFormData] = useState({
    guest: '',
    phone: '',
    email: '',
    vip: false,
    hotelId: userHotelId || firstRoom?.hotelId || hotels[0]?.hotelId || hotels[0]?.id || 1,
    hotelName: userHotelName || firstRoom?.hotelName || hotels[0]?.name || '',
    roomNumber: firstRoom?.number || '',
    roomType: firstRoom?.type || '',
    checkIn: defaultCheckIn,
    checkInTime: '14:00',
    checkOut: defaultCheckOut,
    checkOutTime: '11:00',
    nights: defaultNights,
    source: 'Direct',
    assignedStaff: 'Anjali Gupta',
    amount: defaultPrice * defaultNights,
    paidAmount: defaultPrice * defaultNights,
    specialRequests: ''
  });

  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [createdResult, setCreatedResult] = useState(null);
  const [payingRazorpay, setPayingRazorpay] = useState(false);
  const [razorpaySuccessTxn, setRazorpaySuccessTxn] = useState(null);

  // Dynamic Staff state & Team Member Modal
  const [staffList, setStaffList] = useState(staff || []);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);

  // Sync staff from props or fetch dynamically if empty
  useEffect(() => {
    if (staff && staff.length > 0) {
      setStaffList(staff);
      // Pick first sales or general staff if not assigned
      setFormData(prev => {
        if (!prev.assignedStaff) {
          const defaultPerson = staff.find(s => s.department === 'Sales' || s.department === 'Reservations') || staff[0];
          return { ...prev, assignedStaff: defaultPerson?.name || 'Front Desk Team' };
        }
        return prev;
      });
    } else if (isOpen) {
      api.getStaff()
        .then(data => {
          if (Array.isArray(data) && data.length > 0) {
            setStaffList(data);
            setFormData(prev => {
              if (!prev.assignedStaff) {
                const defaultPerson = data.find(s => s.department === 'Sales' || s.department === 'Reservations') || data[0];
                return { ...prev, assignedStaff: defaultPerson?.name || 'Front Desk Team' };
              }
              return prev;
            });
          }
        })
        .catch(err => console.warn('Could not load staff list:', err));
    }
  }, [isOpen, staff]);

  // Sync state whenever modal opens or preselectedRoom/preselectedHotel/initialDates change
  useEffect(() => {
    if (isOpen) {
      const userHotelId = (!isSuperadmin && currentUser?.hotelId) ? Number(currentUser.hotelId) : null;
      const userHotelName = (!isSuperadmin && currentUser?.hotelName) ? currentUser.hotelName : null;

      const targetHotel = preselectedHotel || (preselectedRoom?.hotelName ? hotels.find(h => h.name === preselectedRoom.hotelName) : null);

      const effectiveRooms = targetHotel
        ? rooms.filter(r => (targetHotel.hotelId && r.hotelId != null) ? Number(r.hotelId) === Number(targetHotel.hotelId) : (targetHotel.name && r.hotelName ? r.hotelName.toLowerCase() === targetHotel.name.toLowerCase() : true))
        : (userHotelId || userHotelName
            ? rooms.filter(r => (userHotelId && r.hotelId != null) ? Number(r.hotelId) === userHotelId : (userHotelName && r.hotelName ? r.hotelName.toLowerCase() === userHotelName.toLowerCase() : true))
            : rooms);

      const roomToUse = preselectedRoom || effectiveRooms.find(r => r.number === formData.roomNumber && r.available !== 0) || effectiveRooms.find(r => r.status === 'Available' && r.available !== 0) || null;

      const inDate = initialDates?.checkIn || formData.checkIn || new Date().toISOString().split('T')[0];
      const outDate = initialDates?.checkOut || formData.checkOut || new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0];
      const d1 = new Date(inDate);
      const d2 = new Date(outDate);
      const calcNights = Math.max(1, Math.round((d2 - d1) / 86400000) || 1);
      const price = Number(roomToUse?.basePrice || 0);
      const total = price * calcNights;

      const matchedHotel = targetHotel || hotels.find(h => 
        (userHotelId && Number(h.hotelId || h.id) === userHotelId) ||
        (userHotelName && h.name === userHotelName) ||
        (roomToUse?.hotelName && h.name === roomToUse.hotelName)
      ) || hotels[0];

      const hotelId = userHotelId || roomToUse?.hotelId || matchedHotel?.hotelId || matchedHotel?.id || 1;
      const hotelName = userHotelName || roomToUse?.hotelName || matchedHotel?.name || hotels[0]?.name || '';

      setFormData(prev => ({
        ...prev,
        ...(preselectedGuest ? {
          guest: preselectedGuest.name || preselectedGuest.guest || prev.guest,
          phone: preselectedGuest.phone || prev.phone,
          email: preselectedGuest.email || prev.email,
          vip: Boolean(preselectedGuest.vip || preselectedGuest.tier === 'VIP GUEST'),
          guestId: preselectedGuest.id || prev.guestId
        } : {}),
        hotelId,
        hotelName,
        roomNumber: roomToUse?.number || '',
        roomType: roomToUse?.type || '',
        checkIn: inDate,
        checkInTime: prev.checkInTime || '14:00',
        checkOut: outDate,
        checkOutTime: prev.checkOutTime || '11:00',
        nights: calcNights,
        amount: total,
        paidAmount: total
      }));
      setStep(1);
      setCreatedResult(null);
    }
  }, [isOpen, preselectedRoom, preselectedGuest, preselectedHotel, initialDates, currentUser, isSuperadmin, rooms]);

  const hotelOptions = hotels.length
    ? hotels.map(h => h.name)
    : [...new Set(rooms.map(r => r.hotelName).filter(Boolean))];

  const targetHotelId = (!isSuperadmin && currentUser?.hotelId) ? Number(currentUser.hotelId) : (formData.hotelId ? Number(formData.hotelId) : null);
  const targetHotelName = (!isSuperadmin && currentUser?.hotelName) ? currentUser.hotelName : formData.hotelName;

  const roomsForHotel = rooms.filter(r => {
    if (targetHotelId && r.hotelId != null) return Number(r.hotelId) === targetHotelId;
    if (targetHotelName && r.hotelName) return r.hotelName.toLowerCase() === targetHotelName.toLowerCase();
    return !targetHotelName || r.hotelName === targetHotelName;
  });

  const currentRoomInfo = rooms.find(r => String(r.number) === String(formData.roomNumber)) || preselectedRoom || null;

  const handleRoomChange = (roomNo) => {
    const info = rooms.find(r => String(r.number) === String(roomNo));
    const price = Number(info?.basePrice || 0);
    const total = price * formData.nights;
    const matchedHotel = hotels.find(h => h.name === (info?.hotelName || formData.hotelName));
    const hotelId = info?.hotelId || matchedHotel?.hotelId || matchedHotel?.id || formData.hotelId;
    setFormData(prev => ({
      ...prev,
      hotelId,
      roomNumber: roomNo,
      roomType: info?.type || prev.roomType,
      hotelName: info?.hotelName || prev.hotelName,
      amount: total,
      paidAmount: total
    }));
  };

  const handleHotelChange = (hotelName) => {
    if (!isSuperadmin) return; // Non-superadmins cannot switch hotel
    const matchedHotel = hotels.find(h => h.name === hotelName);
    const hotelId = matchedHotel?.hotelId || matchedHotel?.id || 1;
    const match = rooms.find(r => (r.hotelName === hotelName || (matchedHotel && Number(r.hotelId) === Number(hotelId))) && r.status === 'Available' && r.available !== 0) || null;
    const price = Number(match?.basePrice || 0);
    const total = price * formData.nights;
    setFormData(prev => ({
      ...prev,
      hotelId,
      hotelName,
      roomNumber: match?.number || '',
      roomType: match?.type || '',
      amount: total,
      paidAmount: total
    }));
  };

  const handleNightsChange = (nights) => {
    const numNights = Math.max(1, Number(nights) || 1);
    const d1 = new Date(formData.checkIn);
    const d2 = new Date(d1.getTime() + 86400000 * numNights);
    const info = rooms.find(r => String(r.number) === String(formData.roomNumber));
    const total = Number(info?.basePrice || 0) * numNights;
    setFormData(prev => ({
      ...prev,
      nights: numNights,
      checkOut: d2.toISOString().split('T')[0],
      amount: total,
      paidAmount: total
    }));
  };

  const handleCheckInChange = (newIn) => {
    const d1 = new Date(newIn);
    let d2 = new Date(formData.checkOut);
    if (d2 <= d1) {
      d2 = new Date(d1.getTime() + 86400000 * formData.nights);
    }
    const calcNights = Math.max(1, Math.round((d2 - d1) / 86400000) || 1);
    const info = rooms.find(r => String(r.number) === String(formData.roomNumber));
    const total = Number(info?.basePrice || 0) * calcNights;
    setFormData(prev => ({
      ...prev,
      checkIn: newIn,
      checkOut: d2.toISOString().split('T')[0],
      nights: calcNights,
      amount: total,
      paidAmount: total
    }));
  };

  const handleCheckOutChange = (newOut) => {
    const d1 = new Date(formData.checkIn);
    const d2 = new Date(newOut);
    const calcNights = Math.max(1, Math.round((d2 - d1) / 86400000) || 1);
    const info = rooms.find(r => String(r.number) === String(formData.roomNumber));
    const total = Number(info?.basePrice || 0) * calcNights;
    setFormData(prev => ({
      ...prev,
      checkOut: newOut,
      nights: calcNights,
      amount: total,
      paidAmount: total
    }));
  };

  // Called when a new team member is created from the inline modal
  const handleTeamMemberCreated = (newMember) => {
    setStaffList(prev => [newMember, ...prev.filter(s => s.id !== newMember.id)]);
    setFormData(prev => ({
      ...prev,
      assignedStaff: newMember.name
    }));
    if (onStaffCreated) {
      onStaffCreated(newMember);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const selectedRoom = rooms.find(room => String(room.number) === String(formData.roomNumber));
    if (!selectedRoom || selectedRoom.available === 0 || (selectedRoom.status !== 'Available' && !(Number(selectedRoom.available) > 0))) {
      showToast.error('Select an available room from the current inventory before confirming the booking.', 'Room Required');
      return;
    }
    setSubmitting(true);
    try {
      let result = null;
      const payload = {
        ...formData,
        ...((!isSuperadmin && currentUser?.hotelId) ? {
          hotelId: currentUser.hotelId,
          hotelName: currentUser.hotelName || formData.hotelName,
          tenantId: currentUser.tenantId
        } : {})
      };
      if (onSubmit) {
        result = await onSubmit(payload);
      }
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.6 }
      });
      setCreatedResult({
        ...payload,
        ...(result || {})
      });
    } catch (err) {
      console.error(err);
      showToast.error(err.message || 'Failed to create booking', 'Booking Error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleModalClose = () => {
    setCreatedResult(null);
    setStep(1);
    onClose();
  };

  // Format a 24-hr time into 12-hr label
  const formatTimeDisplay = (timeStr) => {
    if (!timeStr) return '';
    const [h, m] = timeStr.split(':').map(Number);
    if (isNaN(h)) return timeStr;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const displayH = h % 12 || 12;
    return `${displayH}:${String(m || 0).padStart(2, '0')} ${ampm}`;
  };

  if (createdResult) {
    const bookingId = createdResult.id || 'BK-NEW';
    const invoiceId = createdResult.invoice?.id || `INV-${String(bookingId).replace(/\D/g, '').slice(-4) || '2042'}`;
    const totalAmount = createdResult.invoice?.total || createdResult.amount || 0;
    const recipientEmail = createdResult.email || 'guest@example.com';
    const previewUrl = createdResult.emailStatus?.previewUrl;

    return (
      <Modal
        isOpen={isOpen}
        onClose={handleModalClose}
        title="Reservation Confirmed & Invoiced"
        subtitle={`Booking Reference #${bookingId}`}
        maxWidth="max-w-xl"
      >
        <div className="space-y-5 py-2">
          {/* Top Success Banner */}
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3.5 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-extrabold text-emerald-900 text-sm">
                Booking Completed & Dispatched!
              </h4>
              <p className="text-xs text-emerald-800 mt-1 leading-relaxed">
                Official booking confirmation email & itemized GST Tax Invoice have been sent to{' '}
                <strong className="underline decoration-emerald-400 font-bold">{recipientEmail}</strong>.
              </p>
            </div>
          </div>

          {/* Booking & Invoice Summary Card */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <span className="text-slate-500 font-semibold">Booking Reference</span>
              <span className="font-black text-slate-900 font-mono text-sm">#{bookingId}</span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <span className="text-slate-500 font-semibold">Tax Invoice Number</span>
              <span className="font-bold text-lime-700 font-mono">#{invoiceId}</span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <span className="text-slate-500 font-semibold">Guest Name</span>
              <span className="font-bold text-slate-800">{createdResult.guest}</span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <span className="text-slate-500 font-semibold">Property & Room</span>
              <span className="font-bold text-slate-800">
                {createdResult.hotelName} &bull; Room {createdResult.roomNumber} ({createdResult.roomType})
              </span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <span className="text-slate-500 font-semibold">Stay Dates & Timings</span>
              <div className="text-right">
                <span className="font-bold text-slate-800">
                  {createdResult.checkIn} ({formatTimeDisplay(createdResult.checkInTime || '14:00')}) → {createdResult.checkOut} ({formatTimeDisplay(createdResult.checkOutTime || '11:00')})
                </span>
                <div className="text-[10px] text-slate-400 font-semibold">
                  {createdResult.nights} Night(s) Stay
                </div>
              </div>
            </div>
            {createdResult.assignedStaff && (
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-slate-500 font-semibold">Assigned Salesperson / Host</span>
                <span className="font-extrabold text-lime-800 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-lime-600" />
                  {createdResult.assignedStaff}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between pt-1">
              <span className="text-slate-600 font-extrabold">Total Billed (with GST)</span>
              <span className="text-base font-black text-slate-900">
                ₹{Number(totalAmount).toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2.5 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={api.getBookingEmailPreviewUrl(bookingId)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-2 py-2.5 px-4 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-xl text-xs font-bold transition-all text-center shadow-xs"
              >
                <Mail className="w-4 h-4 text-sky-600" />
                <span>Preview Sent Email & Folio</span>
              </a>

              {previewUrl ? (
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-2 py-2.5 px-4 bg-lime-50 hover:bg-lime-100 text-lime-800 border border-lime-200 rounded-xl text-xs font-bold transition-all text-center shadow-xs"
                >
                  <Sparkles className="w-4 h-4 text-lime-600" />
                  <span>View Ethereal Webmail</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const msg = `Booking #${bookingId} for ${createdResult.guest} is confirmed at ${createdResult.hotelName}. Room ${createdResult.roomNumber}. Check-in: ${createdResult.checkIn} at ${formatTimeDisplay(createdResult.checkInTime || '14:00')}, Check-out: ${createdResult.checkOut} at ${formatTimeDisplay(createdResult.checkOutTime || '11:00')}. Sales Executive: ${createdResult.assignedStaff || 'Front Desk'}. Invoice #${invoiceId}: ₹${Number(totalAmount).toLocaleString('en-IN')}.`;
                    window.open(`https://wa.me/${String(createdResult.phone).replace(/[^0-9]/g, '')}?text=${encodeURIComponent(msg)}`, '_blank');
                  }}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs"
                >
                  <Phone className="w-4 h-4 text-emerald-600" />
                  <span>Share on WhatsApp</span>
                </button>
              )}
            </div>

            {razorpaySuccessTxn ? (
              <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-xs font-bold text-emerald-900 flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>Payment captured via Razorpay: {razorpaySuccessTxn.payment?.razorpayPaymentId || 'Verified'}</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={payingRazorpay}
                onClick={async () => {
                  setPayingRazorpay(true);
                  try {
                    await initiateRazorpayPayment({
                      amount: totalAmount,
                      bookingId,
                      invoiceId,
                      guestName: createdResult.guest,
                      guestEmail: createdResult.email,
                      guestPhone: createdResult.phone,
                      hotelName: createdResult.hotelName,
                      onSuccess: (result) => {
                        setPayingRazorpay(false);
                        setRazorpaySuccessTxn(result);
                        confetti({ particleCount: 90, spread: 60, origin: { y: 0.6 } });
                      },
                      onDismiss: () => setPayingRazorpay(false),
                      onError: (err) => {
                        setPayingRazorpay(false);
                        showToast.error('Razorpay payment error: ' + err.message, 'Payment Failed');
                      }
                    });
                  } catch {
                    setPayingRazorpay(false);
                  }
                }}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-lime-400 to-emerald-500 hover:from-lime-500 hover:to-emerald-600 text-slate-950 font-black rounded-xl text-xs transition-all cursor-pointer shadow-md hover:shadow-lg"
              >
                <CreditCard className="w-4 h-4" />
                <span>{payingRazorpay ? 'Opening Razorpay...' : `Collect ₹${Number(totalAmount).toLocaleString('en-IN')} via Razorpay`}</span>
              </button>
            )}

            <Button
              variant="primary"
              size="md"
              className="w-full mt-2"
              onClick={handleModalClose}
            >
              Done & Return to Reservations
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  // Format sales & operational staff list for select dropdown
  const formattedStaffOptions = staffList.length > 0
    ? staffList
    : [
        { id: '1', name: 'Anjali Gupta', role: 'Sales & Revenue Manager', department: 'Sales' },
        { id: '2', name: 'Arjun Patel', role: 'General Manager', department: 'Management' },
        { id: '3', name: 'Rohan Nair', role: 'Front Desk Supervisor', department: 'Operations' },
        { id: '4', name: 'Priya Sharma', role: 'Corporate Sales Executive', department: 'Sales' }
      ];

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleModalClose}
        title="Create New Reservation"
        subtitle="Select check-in/out timings, assigned salesperson, and room assignment"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Step Indicator */}
          <div className="grid grid-cols-2 gap-2 border-b border-slate-100 pb-3 text-xs">
            <div className="flex items-center gap-2">
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-bold ${
                step >= 1 ? 'bg-lime-500 text-white' : 'bg-slate-100 text-slate-500'
              }`}>1</span>
              <span className="font-semibold leading-tight text-slate-700">Guest & sales</span>
            </div>
            <div className="flex items-center gap-2">
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-bold ${
                step >= 2 ? 'bg-lime-500 text-white' : 'bg-slate-100 text-slate-500'
              }`}>2</span>
              <span className="font-semibold leading-tight text-slate-700">Dates & billing</span>
            </div>
          </div>

          {step === 1 ? (
            <div className="space-y-4 animate-in fade-in">
              {/* Quick summary of the selected property, room & dates */}
              <div className="p-3.5 bg-gradient-to-r from-lime-50/80 to-emerald-50/80 border border-lime-200/80 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                <div className="space-y-0.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-lime-800">
                    {formData.hotelName || 'Property'}
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                    <span>Room {formData.roomNumber || '—'}</span>
                    {formData.roomType && <span className="text-xs text-slate-500 font-medium">({formData.roomType})</span>}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-xs text-slate-600">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-lime-600" />
                    <span>{formData.checkIn} ({formatTimeDisplay(formData.checkInTime)})</span>
                    <span aria-hidden="true">→</span>
                    <span>{formData.checkOut} ({formatTimeDisplay(formData.checkOutTime)})</span>
                    <span className="text-[10px] font-bold text-slate-500">({formData.nights}N)</span>
                  </div>
                </div>
                <div className="sm:text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-lime-200/60 flex sm:flex-col justify-between items-center sm:items-end">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Estimated Total</span>
                  <span className="text-base font-black text-slate-900">₹{Number(formData.amount || 0).toLocaleString('en-IN')}</span>
                  {currentRoomInfo?.available != null && (
                    <span className={`text-[10px] font-bold ${currentRoomInfo.available > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {currentRoomInfo.available > 0 ? `✓ ${currentRoomInfo.available} Units Available` : 'Sold out for dates'}
                    </span>
                  )}
                </div>
              </div>

              {/* Guest Details Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Guest Full Name *</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. Vikram Malhotra"
                      value={formData.guest}
                      onChange={(e) => setFormData({ ...formData, guest: e.target.value })}
                      className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 focus:border-lime-500 font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Phone Number *</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="tel"
                      required
                      placeholder="+91 98765 00000"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 focus:border-lime-500 font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      placeholder="guest@example.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 focus:border-lime-500 font-medium"
                    />
                  </div>
                </div>

                <div>
                  <Select
                    label="Booking Source"
                    value={formData.source}
                    onChange={(val) => setFormData({ ...formData, source: val })}
                    options={[
                      { value: 'Direct', label: 'Direct Hotel Booking' },
                      { value: 'Booking.com', label: 'Booking.com' },
                      { value: 'Agoda', label: 'Agoda' },
                      { value: 'Expedia', label: 'Expedia' },
                      { value: 'Walk-in', label: 'Walk-in Reception' },
                      { value: 'WhatsApp', label: 'WhatsApp Inquiry' },
                      { value: 'Corporate', label: 'Corporate / Travel Agent' }
                    ]}
                  />
                </div>
              </div>

              {/* Assigned Salesperson / Team Member */}
              <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-lime-700" />
                    <span>Assigned Salesperson / Account Executive</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowAddMemberModal(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-lime-700 hover:text-lime-800 bg-lime-100 hover:bg-lime-200/80 px-2.5 py-1 rounded-lg transition-all cursor-pointer shadow-2xs"
                  >
                    <UserPlus className="w-3 h-3" />
                    <span>Add Team Member</span>
                  </button>
                </div>

                <Select
                  value={formData.assignedStaff}
                  onChange={(val) => setFormData({ ...formData, assignedStaff: val })}
                  options={formattedStaffOptions.map((s) => ({
                    value: s.name,
                    label: s.name,
                    subtext: s.role || s.department || 'Staff Member',
                    badge: s.department || null
                  }))}
                  placeholder="Select assigned salesperson..."
                  searchable
                />
                <p className="text-[11px] text-slate-500">
                  This salesperson will receive credit for the booking and handle any guest follow-up or corporate billing inquiries.
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="vipGuest"
                  checked={formData.vip}
                  onChange={(e) => setFormData({ ...formData, vip: e.target.checked })}
                  className="w-4 h-4 rounded text-lime-600 focus:ring-lime-500 border-slate-300 cursor-pointer"
                />
                <label htmlFor="vipGuest" className="text-xs font-semibold text-slate-700 cursor-pointer">
                  Tag as VIP Guest (Priority check-in & welcome amenities)
                </label>
              </div>

              <div className="flex justify-end pt-3">
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => {
                    if (!formData.guest || !formData.phone) {
                      showToast.error('Please provide both guest name and phone number to continue.', 'Missing Guest Details');
                      return;
                    }
                    setStep(2);
                  }}
                >
                  Continue to Room & Dates →
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 animate-in fade-in">
              {/* Hotel & Room Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  {isSuperadmin ? (
                    <Select
                      label="Hotel / Property"
                      required
                      value={formData.hotelName}
                      onChange={(val) => handleHotelChange(val)}
                      options={hotelOptions.map(name => ({ value: name, label: name }))}
                      searchable={hotelOptions.length > 5}
                    />
                  ) : (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Hotel / Property
                      </label>
                      <div className="p-3 bg-slate-50 border border-slate-200/90 rounded-xl flex items-center justify-between">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center font-bold text-sm shrink-0">
                            🏨
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {formData.hotelName || currentUser?.hotelName || 'My Hotel'}
                            </p>
                            <p className="text-[10px] text-slate-500 font-medium truncate">
                              {formData.hotelName || currentUser?.hotelName || 'Assigned Property'} • Hotel Admin
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                          Assigned Hotel
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <Select
                    label="Room Selection"
                    required
                    value={formData.roomNumber}
                    onChange={(val) => handleRoomChange(val)}
                    options={roomsForHotel.map(room => ({
                      value: room.number,
                      label: `${room.type} — Room ${room.number}`,
                      subtext: `₹${Number(room.basePrice || 0).toLocaleString('en-IN')}/night`,
                      badge: room.available != null ? `${room.available} left` : null,
                      disabled: room.available === 0
                    }))}
                    searchable
                  />
                  {currentRoomInfo && (
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                      <span>Base: <strong className="text-slate-800">₹{Number(currentRoomInfo.basePrice || 0).toLocaleString('en-IN')}/night</strong></span>
                      {currentRoomInfo.available != null && (
                        <span className={`font-semibold ${currentRoomInfo.available > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {currentRoomInfo.available > 0 ? `✓ ${currentRoomInfo.available} available for dates` : 'Sold out'}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* STAY DATES & TIMINGS SELECTOR */}
              <div className="p-4 bg-slate-50/90 border border-slate-200/90 rounded-2xl space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-lime-700" />
                    <span className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                      Stay Dates & Operational Timings
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-lime-900 bg-lime-100/90 px-2.5 py-1 rounded-lg">
                    <span>{formData.nights} Night(s) Stay</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Check-In Column */}
                  <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-2.5 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900">Check-In</span>
                      <span className="text-[11px] font-bold text-lime-700">
                        {formatTimeDisplay(formData.checkInTime)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Date *</label>
                        <input
                          type="date"
                          value={formData.checkIn}
                          onChange={(e) => handleCheckInChange(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-lime-500 font-semibold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Check-in Time *</label>
                        <div className="relative">
                          <input
                            type="time"
                            value={formData.checkInTime}
                            onChange={(e) => setFormData({ ...formData, checkInTime: e.target.value })}
                            className="w-full px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-lime-500 font-semibold text-slate-900"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Quick check-in presets */}
                    <div>
                      <span className="text-[10px] font-semibold text-slate-400 block mb-1">Quick Timings:</span>
                      <div className="flex flex-wrap gap-1">
                        {CHECK_IN_PRESETS.map((p) => (
                          <button
                            key={p.value}
                            type="button"
                            onClick={() => setFormData({ ...formData, checkInTime: p.value })}
                            className={`text-[10px] px-2 py-0.5 rounded-md border transition-all ${
                              formData.checkInTime === p.value
                                ? 'bg-lime-500 border-lime-600 text-white font-bold shadow-2xs'
                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Check-Out Column */}
                  <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-2.5 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900">Check-Out</span>
                      <span className="text-[11px] font-bold text-lime-700">
                        {formatTimeDisplay(formData.checkOutTime)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Date *</label>
                        <input
                          type="date"
                          value={formData.checkOut}
                          onChange={(e) => handleCheckOutChange(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-lime-500 font-semibold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Check-out Time *</label>
                        <div className="relative">
                          <input
                            type="time"
                            value={formData.checkOutTime}
                            onChange={(e) => setFormData({ ...formData, checkOutTime: e.target.value })}
                            className="w-full px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-lime-500 font-semibold text-slate-900"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Quick check-out presets */}
                    <div>
                      <span className="text-[10px] font-semibold text-slate-400 block mb-1">Quick Timings:</span>
                      <div className="flex flex-wrap gap-1">
                        {CHECK_OUT_PRESETS.map((p) => (
                          <button
                            key={p.value}
                            type="button"
                            onClick={() => setFormData({ ...formData, checkOutTime: p.value })}
                            className={`text-[10px] px-2 py-0.5 rounded-md border transition-all ${
                              formData.checkOutTime === p.value
                                ? 'bg-lime-500 border-lime-600 text-white font-bold shadow-2xs'
                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Nights Adjustment */}
                <div className="flex items-center justify-between pt-1 text-xs">
                  <span className="text-slate-600 font-semibold">Stay Duration (Nights):</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleNightsChange(Math.max(1, formData.nights - 1))}
                      className="w-7 h-7 bg-white border border-slate-200 rounded-lg font-black text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer shadow-2xs"
                    >
                      -
                    </button>
                    <span className="font-extrabold text-sm text-slate-900 w-8 text-center">{formData.nights}</span>
                    <button
                      type="button"
                      onClick={() => handleNightsChange(formData.nights + 1)}
                      className="w-7 h-7 bg-white border border-slate-200 rounded-lg font-black text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer shadow-2xs"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Billing Amounts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Tariff Subtotal (₹)</label>
                  <input
                    type="number"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 focus:border-lime-500 font-black text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Advance / Paid Amount (₹)</label>
                  <input
                    type="number"
                    value={formData.paidAmount}
                    onChange={(e) => setFormData({ ...formData, paidAmount: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 focus:border-lime-500 font-medium"
                  />
                </div>
              </div>

              {/* Tax & GST Calculation Breakdown */}
              {(() => {
                const roomTaxRate = currentRoomInfo?.taxRate ?? (Number(formData.amount / Math.max(1, formData.nights)) > 7500 ? 18 : 12);
                const taxAmount = Math.round(Number(formData.amount || 0) * (roomTaxRate / 100));
                const totalWithTax = Number(formData.amount || 0) + taxAmount;
                const balanceDue = Math.max(0, totalWithTax - Number(formData.paidAmount || 0));
                return (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs space-y-1.5">
                    <div className="flex justify-between text-slate-600">
                      <span>Room Subtotal:</span>
                      <span className="font-semibold text-slate-900">₹{Number(formData.amount || 0).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>GST @ {roomTaxRate}% (CGST + SGST):</span>
                      <span className="font-semibold text-emerald-700">+₹{taxAmount.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-slate-200 font-bold text-slate-900">
                      <span>Estimated Grand Total (incl. GST):</span>
                      <span className="text-lime-700 font-black">₹{totalWithTax.toLocaleString('en-IN')}</span>
                    </div>
                    {balanceDue > 0 && (
                      <div className="flex justify-between text-[11px] text-amber-700 pt-0.5">
                        <span>Balance Folio at Check-in:</span>
                        <span className="font-bold">₹{balanceDue.toLocaleString('en-IN')}</span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Special Requests */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Special Requests / Preferences</label>
                <textarea
                  rows="2"
                  placeholder="e.g. Quiet room, late checkout 1 PM, extra towels, corporate GST invoice..."
                  value={formData.specialRequests}
                  onChange={(e) => setFormData({ ...formData, specialRequests: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 focus:border-lime-500 font-medium"
                />
              </div>

              {/* Salesperson Confirmation Banner */}
              <div className="p-3 bg-lime-50 border border-lime-200 rounded-xl flex items-center justify-between text-xs">
                <span className="text-lime-900 font-bold flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-lime-700" />
                  Assigned Salesperson: <strong className="text-slate-900">{formData.assignedStaff || 'Front Desk Team'}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddMemberModal(true)}
                  className="text-[11px] font-bold text-lime-800 hover:underline flex items-center gap-1"
                >
                  <UserPlus className="w-3 h-3" />
                  + Add New Member
                </button>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                >
                  ← Back
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={submitting}
                >
                  {submitting ? 'Confirming...' : 'Confirm & Save Booking'}
                </Button>
              </div>
            </div>
          )}
        </form>
      </Modal>

      {/* Embedded Add Team Member Modal */}
      <AddTeamMemberModal
        isOpen={showAddMemberModal}
        onClose={() => setShowAddMemberModal(false)}
        onMemberCreated={handleTeamMemberCreated}
        initialDepartment="Sales"
      />
    </>
  );
}
