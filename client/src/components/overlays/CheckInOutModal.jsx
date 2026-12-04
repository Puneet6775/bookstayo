import React, { useEffect, useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { Key, CheckCircle, LogOut, CreditCard, User } from 'lucide-react';
import confetti from 'canvas-confetti';
import { ContactActions } from '../common/ContactActions';
import { initiateRazorpayPayment } from '../../utils/razorpay';
import { showToast } from '../common/Toast';
import { IdProofPanel } from './IdProofPanel';
import { publicBookingId } from '../../utils/bookingDocument';

export function CheckInOutModal({
  isOpen,
  onClose,
  booking,
  room,
  onConfirmCheckIn,
  onConfirmCheckOut,
  onLogPayment
}) {
  const [keyCardEncoded, setKeyCardEncoded] = useState(false);
  const [deskMode, setDeskMode] = useState('check-in');
  const [justCheckedIn, setJustCheckedIn] = useState(false);
  const [collectAmount, setCollectAmount] = useState(booking?.balance || 0);
  const [paymentMode, setPaymentMode] = useState('Credit Card');
  const [loading, setLoading] = useState(false);
  const [payingRazorpay, setPayingRazorpay] = useState(false);
  const [razorpayDone, setRazorpayDone] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setJustCheckedIn(false);
    setKeyCardEncoded(false);
    setRazorpayDone(false);
    setCollectAmount(Number(booking?.balance) || 0);
    setDeskMode(!booking || booking.status === 'EXPECTED' ? 'check-in' : booking.status === 'CHECKED OUT' ? 'settled' : 'check-out');
  }, [isOpen, booking?.id, booking?.status, booking?.balance]);

  if (!isOpen) return null;

  const isCheckInMode = deskMode === 'check-in';
  const arrived = justCheckedIn || booking?.status === 'CHECKED IN' || booking?.status === 'CHECKED OUT' || (booking?.stayLog || []).some((entry) => entry.action === 'check-in');

  const handleCheckInSubmit = async () => {
    setLoading(true);
    try {
      if (onConfirmCheckIn) await onConfirmCheckIn(booking);
      setJustCheckedIn(true);
      confetti({ particleCount: 60, spread: 50, origin: { y: 0.6 } });
      showToast.success('Check-in recorded. Upload the ID shown at the desk, or use the ID already on the guest profile.');
    } catch (err) {
      showToast.error(err.message || 'Check-in could not be recorded.');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckOutSubmit = () => {
    if (onConfirmCheckOut) onConfirmCheckOut(booking);
    onClose();
    showToast.success(`${booking?.guest || 'Guest'} is checked out.`);
  };

  const recordBalance = (paid) => {
    const due = Number(booking?.balance) || 0;
    const amount = Number(collectAmount) || 0;
    if (!paid) {
      showToast.success(due > 0 ? 'The balance stays outstanding.' : 'Nothing is outstanding.');
      onClose();
      return;
    }
    if (!(amount > 0)) {
      showToast.error('Enter the amount that was paid.');
      return;
    }
    if (amount > due + 0.001) {
      showToast.error('That is more than the balance due.');
      return;
    }
    if (onLogPayment) onLogPayment(booking.id, amount, paymentMode || 'Cash');
    showToast.success(`₹${amount.toLocaleString('en-IN')} recorded as paid.`);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isCheckInMode ? 'Guest Check-In Desk' : deskMode === 'settled' ? 'Checked-out stay' : 'Guest Check-Out'}
      subtitle={booking ? `${booking.guest} • ${publicBookingId(booking)} • ${booking.hotelName || ''} ${booking.roomNumber && booking.roomNumber !== 'Unassigned' ? `• Room ${booking.roomNumber}` : `• ${booking.roomType || 'Unassigned'}`}` : 'Front Desk Operation'}
      maxWidth="max-w-xl"
    >
      <div className="space-y-5">
        {/* Booking Card */}
        {booking && (
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-lime-100 text-lime-800 flex items-center justify-center font-bold text-sm">
                <User className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-slate-900 text-sm">{booking.guest}</div>
                <div className="text-xs text-slate-500">
                  {booking.hotelName ? `${booking.hotelName} • ` : ''}
                  {booking.roomType || 'Room'}
                  {booking.roomNumber && booking.roomNumber !== 'Unassigned' ? ` (${booking.roomNumber})` : ''}
                  {' • '}{booking.nights} Nights
                  {booking.checkIn && ` • In: ${booking.checkInTime || '14:00'}`}
                  {booking.checkOut && ` • Out: ${booking.checkOutTime || '11:00'}`}
                  {booking.assignedStaff && ` • Sales: ${booking.assignedStaff}`}
                  {booking.txnId ? ` • ${booking.txnId}` : ''}
                </div>
              </div>
            </div>
            <Badge variant={justCheckedIn ? 'CHECKED IN' : booking.status}>{justCheckedIn ? 'CHECKED IN' : booking.status}</Badge>
          </div>
        )}
        {booking && (booking.phone || booking.email) && (
          <ContactActions
            name={booking.guest}
            phone={booking.phone}
            email={booking.email}
            hotelName={booking.hotelName}
            checkIn={booking.checkIn}
            checkOut={booking.checkOut}
            bookingId={publicBookingId(booking)}
            roomType={booking.roomType}
            showLabels
            actions={['whatsapp', 'email', 'call']}
          />
        )}

        {isCheckInMode ? (
          /* Check-In Steps */
          <div className="space-y-4">
            <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl">
              {booking?.id && <IdProofPanel bookingId={booking.id} arrived={arrived} />}
            </div>

            {/* Room Key Assignment */}
            <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Key className="w-5 h-5 text-lime-600" />
                <div>
                  <div className="text-xs font-bold text-slate-800">RFID Key Card Encoder</div>
                  <div className="text-xs text-slate-500">Terminal 1: Room {booking?.roomNumber || '104'}</div>
                </div>
              </div>
              <Button
                variant={keyCardEncoded ? 'lime-subtle' : 'outline'}
                size="sm"
                onClick={() => setKeyCardEncoded(true)}
              >
                {keyCardEncoded ? '✓ Key Encoded' : 'Encode Key Card'}
              </Button>
            </div>

            {/* Pending Balance collection if any */}
            {booking && (booking.balance > 0 && !razorpayDone) && (
              <div className="p-4 bg-amber-50/60 border border-amber-200/60 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-900">Pending Balance on Arrival</span>
                  <span className="font-bold text-amber-900">₹{booking.balance.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    icon={CreditCard}
                    disabled={payingRazorpay}
                    onClick={async () => {
                      setPayingRazorpay(true);
                      try {
                        await initiateRazorpayPayment({
                          amount: booking.balance,
                          bookingId: booking.id,
                          guestName: booking.guest,
                          guestEmail: booking.email,
                          guestPhone: booking.phone,
                          hotelName: booking.hotelName,
                          onSuccess: (result) => {
                            setPayingRazorpay(false);
                            setRazorpayDone(true);
                            confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
                            if (onLogPayment) onLogPayment(booking.id, booking.balance, 'Razorpay');
                          },
                          onDismiss: () => setPayingRazorpay(false),
                          onError: (err) => {
                            setPayingRazorpay(false);
                            showToast.error('Razorpay payment error: ' + err.message, 'Payment Error');
                          }
                        });
                      } catch {
                        setPayingRazorpay(false);
                      }
                    }}
                    className="cursor-pointer font-black bg-gradient-to-r from-lime-400 to-emerald-500 hover:from-lime-500 hover:to-emerald-600 text-slate-950 flex-1"
                  >
                    {payingRazorpay ? 'Opening Razorpay...' : `Pay ₹${booking.balance.toLocaleString('en-IN')} with Razorpay`}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (onLogPayment) onLogPayment(booking.id, booking.balance, paymentMode);
                    }}
                    className="cursor-pointer text-xs"
                  >
                    Log Cash/Manual
                  </Button>
                </div>
              </div>
            )}
            {razorpayDone && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>✓ Balance of ₹{booking?.balance?.toLocaleString('en-IN')} settled via Razorpay</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button variant="outline" onClick={onClose}>{justCheckedIn ? 'Close desk' : 'Cancel'}</Button>
              {!justCheckedIn && (
                <Button
                  variant="primary"
                  disabled={loading}
                  onClick={handleCheckInSubmit}
                >
                  {loading ? 'Checking in...' : 'Complete Check-In & Issue Key'}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Total</span>
                <span className="font-bold text-slate-900">₹{Number(booking?.amount || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Paid</span>
                <span className="font-bold text-emerald-600">₹{Number(booking?.paidAmount || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-sm">
                <span className="font-bold text-slate-800">Outstanding balance</span>
                <span className="font-bold text-slate-900">₹{Number(booking?.balance || 0).toLocaleString('en-IN')}</span>
              </div>
            </div>

            {deskMode === 'settled' ? (
              <>
                {Number(booking?.balance) > 0 ? (
                  <div className="p-4 bg-amber-50/70 border border-amber-200/70 rounded-2xl space-y-3">
                    <div className="text-xs font-bold text-amber-950">This stay is already checked out. Record what was collected.</div>
                    <label className="block text-xs font-semibold text-slate-600">
                      Amount
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={collectAmount}
                        onChange={(event) => setCollectAmount(event.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                      />
                    </label>
                    <div className="flex gap-2">
                      <Button variant="primary" size="sm" className="flex-1" onClick={() => recordBalance(true)}>Paid</Button>
                      <Button variant="outline" size="sm" className="flex-1" onClick={() => recordBalance(false)}>Not paid</Button>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-2xl text-xs font-semibold text-emerald-800">
                    Nothing is outstanding on this stay.
                  </div>
                )}
                <div className="flex justify-end pt-3 border-t border-slate-100">
                  <Button variant="outline" onClick={onClose}>Close</Button>
                </div>
              </>
            ) : (
              <>
                <div className="p-4 bg-sky-50/50 border border-sky-100 rounded-2xl text-xs text-sky-800">
                  The room is marked dirty for housekeeping as soon as you check out.
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <Button variant="outline" onClick={onClose}>Cancel</Button>
                  <Button variant="danger" onClick={handleCheckOutSubmit}>Check out</Button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
