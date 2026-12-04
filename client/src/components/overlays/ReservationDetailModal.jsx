import React, { useEffect, useState } from 'react';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { api } from '../../api/client';
import { showToast } from '../common/Toast';
import { bookingFacts, formatMoney, formatStayDate } from '../../utils/bookingDocument';
import { openBookingEmail, openBookingWhatsApp, publishedContactPhone } from '../../utils/bookingShare';
import { IdProofPanel } from './IdProofPanel';

function currentTime() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function Fact({ label, value }) {
  return (
    <div className="min-w-0">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</div>
      <div className="mt-0.5 text-sm font-semibold text-slate-900 break-words">{value || '—'}</div>
    </div>
  );
}

export function ReservationDetailModal({ isOpen, onClose, booking, hotels = [], onRecordStay }) {
  const [detail, setDetail] = useState(booking);
  const [checkInTime, setCheckInTime] = useState(currentTime);
  const [checkOutTime, setCheckOutTime] = useState(currentTime);
  const [saving, setSaving] = useState('');
  const [sending, setSending] = useState('');
  const [publishedPhone, setPublishedPhone] = useState('');

  useEffect(() => {
    if (!isOpen || !booking?.id) return;
    setDetail(booking);
    setCheckInTime(currentTime());
    setCheckOutTime(currentTime());
    let cancel = false;
    api.getBooking(booking.id).then((full) => {
      if (!cancel) setDetail(full);
    }).catch(() => {});
    return () => { cancel = true; };
  }, [isOpen, booking?.id]);

  useEffect(() => {
    let cancel = false;
    publishedContactPhone().then((phone) => {
      if (!cancel && phone) setPublishedPhone(phone);
    });
    return () => { cancel = true; };
  }, []);

  if (!isOpen || !detail) return null;

  const hotel = hotels.find((item) => String(item.hotelId) === String(detail.hotelId) || item.name === detail.hotelName);
  const facts = bookingFacts(detail, detail.invoice, { ...(hotel || {}), publishedPhone });
  const history = [...(detail.stayLog || [])].reverse();
  const canCheckOut = detail.status === 'CHECKED IN' || detail.status === 'CHECKED OUT' || history.some((entry) => entry.action === 'check-in');

  async function record(action, time) {
    setSaving(action);
    try {
      const saved = await onRecordStay(detail.id, { action, time });
      setDetail({ ...saved, invoice: detail.invoice || saved.invoice || null });
      showToast.success(action === 'check-in' ? `Check-in recorded at ${time}.` : `Check-out recorded at ${time}.`);
    } catch (error) {
      showToast.error(error.message || 'The time could not be saved.');
    } finally {
      setSaving('');
    }
  }

  async function sendWhatsApp() {
    setSending('whatsapp');
    try {
      const invoiceLink = await openBookingWhatsApp(detail, detail.invoice, hotel);
      showToast.success(invoiceLink
        ? 'WhatsApp is open. The message includes a link the guest can use to download the invoice.'
        : 'WhatsApp is open. The invoice link is added after the stay is paid.');
    } catch (error) {
      showToast.error(error.message || 'Could not prepare the WhatsApp confirmation.');
    } finally {
      setSending('');
    }
  }

  async function sendEmail() {
    setSending('email');
    try {
      const result = await api.sendBookingEmail(detail.id, detail.email);
      if (result.compose) {
        await openBookingEmail(detail, detail.invoice, hotel);
        showToast.success(`Email is open to ${detail.email} with the booking confirmation.`);
        return;
      }
      showToast.success(result.message || `Confirmation and invoice emailed to ${detail.email}.`);
    } catch (error) {
      showToast.error(error.message || 'The confirmation email could not be sent.');
    } finally {
      setSending('');
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={facts.guest}
      subtitle={`${facts.id} · ${facts.hotel || 'BookStayo'}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={detail.status}>{detail.status}</Badge>
          <Badge variant={detail.paymentStatus}>{detail.paymentStatus}</Badge>
          <span className="text-xs font-semibold text-slate-500">{facts.checkIn} {facts.checkInTime} → {facts.checkOut} {facts.checkOutTime}{facts.nights ? ` · ${facts.nights}N` : ''}</span>
        </div>

        <section className="rounded-2xl border border-slate-100 p-4">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Arrival and departure</h3>
          <p className="mt-1 text-xs text-slate-500">{facts.room === 'Unassigned' ? 'No room number is on this reservation yet.' : `Room ${facts.room} is already assigned.`} Record the time the guest actually arrives and leaves.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600">
              Check-in time
              <input type="time" value={checkInTime} onChange={(event) => setCheckInTime(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Check-out time
              <input type="time" value={checkOutTime} onChange={(event) => setCheckOutTime(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" disabled={!checkInTime || saving === 'check-in'} onClick={() => record('check-in', checkInTime)}>
              {saving === 'check-in' ? 'Saving…' : 'Record check-in'}
            </Button>
            <Button size="sm" variant="outline" disabled={!canCheckOut || !checkOutTime || saving === 'check-out'} onClick={() => record('check-out', checkOutTime)}>
              {saving === 'check-out' ? 'Saving…' : 'Record check-out'}
            </Button>
          </div>
          <div className="mt-4 border-t border-slate-100 pt-3">
            <IdProofPanel bookingId={detail.id} arrived={canCheckOut} />
          </div>
        </section>

        <section className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-4">
          <Fact label="Phone" value={facts.phone} />
          <Fact label="Email" value={facts.email} />
          <Fact label="Hotel" value={facts.hotel} />
          <Fact label="Hotel phone" value={facts.hotelPhone} />
          <Fact label="Assigned room" value={facts.room} />
          <Fact label="Address" value={facts.address} />
        </section>

        <section className="rounded-2xl border border-slate-100 p-4">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Invoice</h3>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Fact label="Invoice" value={facts.invoiceId || 'Included with this booking'} />
            <Fact label="Total" value={formatMoney(facts.total).replace('Rs ', '₹')} />
            <Fact label="Paid" value={formatMoney(facts.paid).replace('Rs ', '₹')} />
            <Fact label="Balance" value={formatMoney(facts.balance).replace('Rs ', '₹')} />
          </div>
          <p className="mt-3 text-xs text-slate-500">Payment is already recorded for this reservation. Rates and discounts are not changed from here.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="primary" disabled={sending === 'whatsapp' || !facts.phone} onClick={sendWhatsApp}>WhatsApp confirmation</Button>
            <Button size="sm" variant="outline" disabled={sending === 'email' || !facts.email} onClick={sendEmail}>Email invoice</Button>
          </div>
        </section>

        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Stay history</h3>
          {history.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No check-in or check-out has been recorded yet.</p>
          ) : (
            <ol className="mt-2 divide-y divide-slate-100 rounded-2xl border border-slate-100">
              {history.map((entry, index) => (
                <li key={`${entry.at}-${index}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="font-semibold text-slate-900">{entry.action === 'check-out' ? 'Checked out' : 'Checked in'} at {entry.time}</span>
                  <span className="text-xs text-slate-500 whitespace-nowrap">{formatStayDate(entry.at)}{entry.by ? ` · ${entry.by}` : ''}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </Modal>
  );
}
