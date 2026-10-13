import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import {
  Plus,
  Trash2,
  Building2,
  Calendar,
  Sparkles,
  CreditCard,
  FileSpreadsheet,
  AlertCircle,
  HelpCircle,
  Clock,
  Layers,
  ChevronDown,
  User,
  Search,
  Check,
  BedDouble,
  Utensils,
  X,
  Printer,
  Copy,
  MessageCircle,
  Download,
  ExternalLink,
  Share2
} from 'lucide-react';
import { showToast } from '../common/Toast';
import { api } from '../../api/client';

export function QuotationEditorModal({
  isOpen,
  onClose,
  quotation = null,
  hotels = [],
  selectedHotelId = null,
  currentUser = null,
  onSave,
  isSaving = false
}) {
  const isSuperadmin = String(currentUser?.role || '').toLowerCase().replace(/\s+/g, '') === 'superadmin' || currentUser?.isOwner;
  const userHotelId = currentUser?.hotelId != null ? Number(currentUser.hotelId) : null;

  // Determine active default hotel ID
  const defaultHotelId = isSuperadmin
    ? (selectedHotelId && selectedHotelId !== 'ALL' ? Number(selectedHotelId) : (hotels[0]?.hotelId || hotels[0]?.id || 1))
    : (userHotelId || 1);

  const [formData, setFormData] = useState({
    id: '',
    hotelId: defaultHotelId,
    hotelName: '',
    title: 'Hotel Accommodation & Stay Proposal',
    clientName: '',
    clientEmail: '',
    clientPhone: '',
    clientCompany: '',
    clientAddress: '',
    clientGstin: '',
    checkIn: new Date().toISOString().split('T')[0],
    checkOut: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
    nights: 2,
    adults: 2,
    children: 0,
    roomsCount: 1,
    roomType: 'Deluxe Room',
    mealPlan: 'CP - Continental Plan (Breakfast Included)',
    date: new Date().toISOString().split('T')[0],
    validUntil: new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0],
    status: 'Sent',
    items: [
      { desc: 'Deluxe Room Accommodation (2 Nights)', sac: '996311', qty: 2, rate: 4500, amount: 9000 }
    ],
    taxRate: 12,
    discount: 0,
    advanceRequired: 4500,
    inclusions: '• Welcome drink on arrival\n• Complimentary high-speed Wi-Fi\n• Access to swimming pool & fitness center\n• Complimentary buffet breakfast',
    exclusions: '• Airport transfers (available upon request at additional charge)\n• Mini-bar and laundry services\n• Extra bed / mattress charges',
    terms: '1. Rates are subject to availability at the time of confirmed booking.\n2. 50% advance payment required to guarantee reservation.\n3. Free cancellation up to 48 hours prior to check-in.\n4. Check-in: 02:00 PM | Check-out: 11:00 AM.',
    notes: 'Thank you for considering our hotel! We look forward to hosting you for a wonderful stay.',
    hotelContact: {
      phone: '+91 98765 43210',
      email: 'reservations@hotel.com',
      address: 'Goa / Mumbai, India',
      gstin: '27AAACB1234F1Z5',
      website: 'https://bookstayo.com'
    },
    bankDetails: {
      bankName: 'HDFC Bank Ltd.',
      accountNumber: '50200084729104',
      accountName: 'Hospitality Pvt Ltd',
      ifsc: 'HDFC0001234',
      upiId: 'hotel@hdfcbank'
    }
  });

  const [availableRoomTypes, setAvailableRoomTypes] = useState([]);
  const [isLoadingRooms, setIsLoadingRooms] = useState(false);
  const [showBankCustomization, setShowBankCustomization] = useState(false);
  const [clientsDirectory, setClientsDirectory] = useState([]);
  const [isLoadingClients, setIsLoadingClients] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState('');

  // Initialize or populate form
  useEffect(() => {
    if (quotation) {
      setFormData({
        id: quotation.id || '',
        hotelId: quotation.hotelId != null ? Number(quotation.hotelId) : defaultHotelId,
        hotelName: quotation.hotelName || '',
        title: quotation.title || 'Hotel Accommodation & Stay Proposal',
        clientName: quotation.clientName || '',
        clientEmail: quotation.clientEmail || '',
        clientPhone: quotation.clientPhone || '',
        clientCompany: quotation.clientCompany || '',
        clientAddress: quotation.clientAddress || '',
        clientGstin: quotation.clientGstin || '',
        checkIn: quotation.checkIn || new Date().toISOString().split('T')[0],
        checkOut: quotation.checkOut || new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
        nights: Number(quotation.nights) || 2,
        adults: Number(quotation.adults) || 2,
        children: Number(quotation.children) || 0,
        roomsCount: Number(quotation.roomsCount) || 1,
        roomType: quotation.roomType || 'Deluxe Room',
        mealPlan: quotation.mealPlan || 'CP - Continental Plan (Breakfast Included)',
        date: quotation.date || new Date().toISOString().split('T')[0],
        validUntil: quotation.validUntil || new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0],
        status: quotation.status || 'Sent',
        items: (quotation.items && quotation.items.length)
          ? quotation.items.map(it => ({
              desc: it.desc || 'Service Item',
              sac: it.sac || '996311',
              qty: Number(it.qty) || 1,
              rate: Number(it.rate) || 0,
              amount: Number(it.amount) || (Number(it.qty || 1) * Number(it.rate || 0))
            }))
          : [{ desc: 'Room Accommodation', sac: '996311', qty: 2, rate: 4500, amount: 9000 }],
        taxRate: quotation.taxRate != null ? Number(quotation.taxRate) : 12,
        discount: Number(quotation.discount || 0),
        advanceRequired: Number(quotation.advanceRequired || 0),
        inclusions: quotation.inclusions || '• Welcome drink on arrival\n• Complimentary buffet breakfast\n• Free High-Speed Wi-Fi',
        exclusions: quotation.exclusions || '• Airport pickup & drop\n• Personal mini-bar charges',
        terms: quotation.terms || '1. Rates subject to room availability.\n2. Check-in 02:00 PM | Check-out 11:00 AM.',
        notes: quotation.notes || 'Thank you for your business!',
        hotelContact: quotation.hotelContact || {},
        bankDetails: quotation.bankDetails || {}
      });
    } else {
      const activeHotel = hotels.find(h => Number(h.hotelId || h.id) === Number(defaultHotelId)) || hotels[0];
      const hId = activeHotel?.hotelId || activeHotel?.id || 1;
      const hName = activeHotel?.name || currentUser?.hotelName || 'Grand Horizon Hotel';

      setFormData({
        id: `QT-H${hId}-${Date.now().toString().slice(-6)}`,
        hotelId: hId,
        hotelName: hName,
        title: 'Hotel Accommodation & Stay Proposal',
        clientName: '',
        clientEmail: '',
        clientPhone: '',
        clientCompany: '',
        clientAddress: '',
        clientGstin: '',
        checkIn: new Date().toISOString().split('T')[0],
        checkOut: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
        nights: 2,
        adults: 2,
        children: 0,
        roomsCount: 1,
        roomType: 'Deluxe Room',
        mealPlan: 'CP - Continental Plan (Breakfast Included)',
        date: new Date().toISOString().split('T')[0],
        validUntil: new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0],
        status: 'Sent',
        items: [
          { desc: 'Deluxe Room Accommodation (2 Nights)', sac: '996311', qty: 2, rate: 4500, amount: 9000 }
        ],
        taxRate: 12,
        discount: 0,
        advanceRequired: 4500,
        inclusions: '• Welcome drink on arrival\n• Complimentary high-speed Wi-Fi\n• Access to swimming pool & fitness center\n• Complimentary buffet breakfast',
        exclusions: '• Airport transfers (available upon request at additional charge)\n• Mini-bar and laundry services\n• Extra bed / mattress charges',
        terms: '1. Rates are subject to availability at the time of confirmed booking.\n2. 50% advance payment required to guarantee reservation.\n3. Free cancellation up to 48 hours prior to check-in.\n4. Check-in: 02:00 PM | Check-out: 11:00 AM.',
        notes: 'Thank you for considering our hotel! We look forward to hosting you for a wonderful stay.',
        hotelContact: {
          phone: activeHotel?.phone || '+91 98765 43210',
          email: activeHotel?.email || 'reservations@hotel.com',
          address: activeHotel?.address || 'Goa / Mumbai, India',
          gstin: activeHotel?.gstin || `27AAACB${1000 + Number(hId)}F1Z5`,
          website: activeHotel?.website || 'https://bookstayo.com'
        },
        bankDetails: activeHotel?.bankDetails || {
          bankName: 'HDFC Bank Ltd.',
          accountNumber: `5020008472910${hId}`,
          accountName: `${hName} Hospitality Pvt Ltd`,
          ifsc: 'HDFC0001234',
          upiId: `${hName.toLowerCase().replace(/[^a-z0-9]/g, '')}@hdfcbank`
        }
      });
    }
  }, [quotation, isOpen, defaultHotelId]);

  // Fetch live hotel rooms from Booking API for room types & live rates
  useEffect(() => {
    if (!formData.hotelId) return;
    setIsLoadingRooms(true);
    api.getHotelRooms(formData.hotelId)
      .then(res => {
        const roomsList = Array.isArray(res) ? res : (res?.rooms || []);
        // Extract distinct room types
        const typeMap = new Map();
        roomsList.forEach(r => {
          const typeName = r.type || r.name || 'Standard Room';
          if (!typeMap.has(typeName)) {
            typeMap.set(typeName, {
              name: typeName,
              price: r.basePrice || r.price || 4000,
              maxOcc: r.maxOcc || 2,
              amenities: r.amenities || []
            });
          }
        });
        setAvailableRoomTypes(Array.from(typeMap.values()));
      })
      .catch(() => {
        // Fallback room types from hotel object
        const active = hotels.find(h => Number(h.hotelId || h.id) === Number(formData.hotelId));
        if (active?.roomTypes?.length) {
          setAvailableRoomTypes(active.roomTypes);
        } else {
          setAvailableRoomTypes([
            { name: 'Deluxe Room', price: 4500 },
            { name: 'Executive Suite', price: 7500 },
            { name: 'Presidential Suite', price: 12000 },
            { name: 'Standard Room', price: 3200 }
          ]);
        }
      })
      .finally(() => setIsLoadingRooms(false));
  }, [formData.hotelId]);

  // Fetch existing guests and CRM leads for the active hotel to auto-fill client details
  useEffect(() => {
    if (!isOpen) return;
    setIsLoadingClients(true);
    const scope = formData.hotelId ? { hotelId: formData.hotelId } : {};

    Promise.allSettled([
      api.getGuests(scope),
      api.getLeads(scope)
    ]).then(([guestsRes, leadsRes]) => {
      const gList = guestsRes.status === 'fulfilled' && Array.isArray(guestsRes.value) ? guestsRes.value : [];
      const lData = leadsRes.status === 'fulfilled' ? leadsRes.value : {};
      const lList = Array.isArray(lData) ? lData : (Array.isArray(lData?.items) ? lData.items : []);

      const combined = [
        ...gList.map(g => ({
          id: `guest_${g.id || g._id}`,
          type: 'Guest Profile',
          name: g.name || 'Unnamed Guest',
          email: g.email || '',
          phone: g.phone || '',
          company: g.company || '',
          address: g.address || (g.city ? `${g.city}, ${g.country || 'India'}` : ''),
          gstin: g.gstin || '',
          source: 'Guest Directory'
        })),
        ...lList.map(l => ({
          id: `lead_${l.id || l._id}`,
          type: 'Sales Lead',
          name: l.clientName || l.contact || 'Unnamed Lead',
          email: l.email || '',
          phone: l.phone || l.contact || '',
          company: l.clientName || '',
          address: '',
          gstin: '',
          roomsNeeded: l.roomsNeeded || 1,
          source: `CRM Lead (${l.source || 'Direct'})`
        }))
      ];
      setClientsDirectory(combined);
    }).catch(err => {
      console.warn('Could not load guests/leads for quotation auto-fill:', err);
    }).finally(() => {
      setIsLoadingClients(false);
    });
  }, [formData.hotelId, isOpen]);

  const handleSelectClient = (clientId) => {
    setSelectedClientId(clientId);
    if (!clientId) return;
    const client = clientsDirectory.find(c => c.id === clientId);
    if (!client) return;

    setFormData(prev => ({
      ...prev,
      clientName: client.name || prev.clientName,
      clientEmail: client.email || prev.clientEmail,
      clientPhone: client.phone || prev.clientPhone,
      clientCompany: client.company || prev.clientCompany,
      clientAddress: client.address || prev.clientAddress,
      clientGstin: client.gstin || prev.clientGstin,
      roomsCount: client.roomsNeeded ? Number(client.roomsNeeded) : prev.roomsCount
    }));

    showToast.success(`Auto-filled details for ${client.name} (${client.type})`);
  };

  // Automatically calculate nights when dates change
  const handleDateChange = (field, value) => {
    const updated = { ...formData, [field]: value };
    if (updated.checkIn && updated.checkOut) {
      const d1 = new Date(updated.checkIn);
      const d2 = new Date(updated.checkOut);
      const diffTime = d2 - d1;
      const diffDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
      updated.nights = diffDays;
    }
    setFormData(updated);
  };

  // Helper: Import Room from Booking API
  const handleSelectRoomType = (roomObj) => {
    if (!roomObj) return;
    const nights = Number(formData.nights) || 1;
    const roomsCount = Number(formData.roomsCount) || 1;
    const totalQty = nights * roomsCount;
    const rate = Number(roomObj.price) || 4500;
    const lineAmount = totalQty * rate;

    // Update main room type & add/replace line item
    const newItem = {
      desc: `${roomObj.name} Accommodation (${nights} Nights x ${roomsCount} Room${roomsCount > 1 ? 's' : ''})`,
      sac: '996311',
      qty: totalQty,
      rate,
      amount: lineAmount
    };

    setFormData(prev => ({
      ...prev,
      roomType: roomObj.name,
      items: [
        newItem,
        ...prev.items.filter(it => !it.desc.includes('Accommodation'))
      ]
    }));

    showToast.success(`Added ${roomObj.name} (₹${rate}/night) to quotation`);
  };

  // Line item handlers
  const handleItemChange = (index, field, value) => {
    const updated = [...formData.items];
    updated[index] = { ...updated[index], [field]: value };
    if (field === 'qty' || field === 'rate') {
      const q = Number(field === 'qty' ? value : updated[index].qty) || 1;
      const r = Number(field === 'rate' ? value : updated[index].rate) || 0;
      updated[index].amount = q * r;
    }
    setFormData({ ...formData, items: updated });
  };

  const handleAddItem = () => {
    setFormData({
      ...formData,
      items: [
        ...formData.items,
        { desc: 'Additional Hotel Service (e.g. Airport Transfer / Banquet)', sac: '996331', qty: 1, rate: 1500, amount: 1500 }
      ]
    });
  };

  const handleRemoveItem = (index) => {
    if (formData.items.length <= 1) {
      showToast.error('A quotation must contain at least one line item.');
      return;
    }
    setFormData({
      ...formData,
      items: formData.items.filter((_, i) => i !== index)
    });
  };

  // Dynamic Financial Calculations
  const subtotal = formData.items.reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
  const tax = Math.round(subtotal * (Number(formData.taxRate || 0) / 100));
  const total = Math.max(0, subtotal + tax - Number(formData.discount || 0));
  const balance = Math.max(0, total - Number(formData.advanceRequired || 0));

  const [copiedLink, setCopiedLink] = useState(false);

  // Generate public proposal URL
  const getProposalShareUrl = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const shareToken = quotation?.shareToken || formData.id || 'QT-DRAFT';
    return `${origin}?quotationId=${encodeURIComponent(formData.id || '')}&token=${encodeURIComponent(shareToken)}`;
  };

  // 1. Copy Public Link Handler
  const handleCopyShareLink = () => {
    if (!formData.id) {
      showToast.error('Quotation ID is missing. Please save first.');
      return;
    }
    const url = getProposalShareUrl();
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    showToast.success('Quotation public web link copied to clipboard!');
    setTimeout(() => setCopiedLink(false), 3000);
  };

  // 2. Share on WhatsApp Handler
  const handleShareWhatsApp = () => {
    if (!formData.clientName) {
      showToast.error('Please enter client name before sharing.');
      return;
    }
    const cleanPhone = (formData.clientPhone || '').replace(/[^0-9]/g, '');
    const phoneForWhatsApp = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const shareUrl = getProposalShareUrl();

    const text = 
`*HOTEL ACCOMMODATION PROPOSAL* 🏨
Property: *${formData.hotelName || 'Grand Horizon Hotel'}*
Quotation Ref: #${formData.id || 'NEW'}
Client: *${formData.clientName}*
Dates: *${formData.checkIn}* to *${formData.checkOut}* (${formData.nights} Nights)
Category: *${formData.roomType}* (${formData.roomsCount} Room${formData.roomsCount > 1 ? 's' : ''})
Meal Plan: *${formData.mealPlan}*

*Total Amount:* ₹${Number(total).toLocaleString('en-IN')} (Incl. of Taxes)
*Advance Required:* ₹${Number(formData.advanceRequired || 0).toLocaleString('en-IN')}

🔗 *View & Confirm Proposal Online:*
${shareUrl}

For bookings or modifications, reply to this message or contact reservations desk.`;

    const waUrl = `https://wa.me/${phoneForWhatsApp || ''}?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');
    showToast.success('Opening WhatsApp with quotation proposal!');
  };

  // 3. Print / PDF Handler
  const handlePrintPdf = () => {
    window.print();
  };

  // 4. Download Standalone Offline HTML Proposal Document
  const handleDownloadDocument = () => {
    const shareUrl = getProposalShareUrl();
    const docHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Quotation #${formData.id || 'NEW'} - ${formData.hotelName || 'Hotel'}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 32px; color: #0f172a; background: #fff; line-height: 1.5; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; }
  .hotel-name { font-size: 26px; font-weight: 800; color: #0f172a; margin: 4px 0; }
  .badge { display: inline-block; padding: 4px 12px; background: #bef264; color: #14532d; font-weight: 800; border-radius: 9999px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; }
  .section { margin-top: 24px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
  .card { background: #f8fafc; border: 1px solid #e2e8f0; padding: 18px; border-radius: 14px; }
  .card-title { font-size: 11px; font-weight: 800; text-transform: uppercase; color: #64748b; margin-bottom: 8px; letter-spacing: 0.05em; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  th { background: #f1f5f9; padding: 12px 10px; font-size: 11px; font-weight: 700; text-transform: uppercase; text-align: left; border-bottom: 2px solid #cbd5e1; color: #475569; }
  td { padding: 12px 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
  .totals { margin-top: 20px; margin-left: auto; width: 320px; }
  .totals-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; }
  .grand-total { border-top: 2px solid #0f172a; padding-top: 10px; font-weight: 800; font-size: 17px; color: #0f172a; }
  .footer { margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 24px; font-size: 12px; color: #64748b; text-align: center; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="badge">Official Hotel Proposal</div>
      <div class="hotel-name">${formData.hotelName || 'Grand Horizon Hotel'}</div>
      <div style="font-size: 13px; color: #64748b;">${formData.hotelContact?.address || ''} • Tel: ${formData.hotelContact?.phone || ''}</div>
      <div style="font-size: 12px; color: #64748b;">GSTIN: ${formData.hotelContact?.gstin || ''} • Email: ${formData.hotelContact?.email || ''}</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 20px; font-weight: 800; color: #0f172a; font-family: monospace;">#${formData.id || 'NEW'}</div>
      <div style="font-size: 12px; color: #64748b; margin-top: 4px;">Date: ${formData.date || ''}</div>
      <div style="font-size: 12px; color: #b45309; font-weight: 600;">Valid Until: ${formData.validUntil || ''}</div>
    </div>
  </div>

  <div class="section grid">
    <div class="card">
      <div class="card-title">Client Information</div>
      <div style="font-size: 16px; font-weight: 800; color: #0f172a;">${formData.clientName || 'Valued Guest'}</div>
      ${formData.clientCompany ? `<div style="font-size: 13px; font-weight: 600; color: #334155; margin-top: 2px;">${formData.clientCompany}</div>` : ''}
      <div style="font-size: 12px; color: #64748b; margin-top: 4px;">${formData.clientEmail || ''} ${formData.clientPhone ? '• ' + formData.clientPhone : ''}</div>
      ${formData.clientAddress ? `<div style="font-size: 12px; color: #64748b; margin-top: 2px;">${formData.clientAddress}</div>` : ''}
      ${formData.clientGstin ? `<div style="font-size: 12px; color: #64748b; margin-top: 2px;">GSTIN: ${formData.clientGstin}</div>` : ''}
    </div>

    <div class="card">
      <div class="card-title">Reservation & Stay Summary</div>
      <div style="font-size: 15px; font-weight: 800; color: #0f172a;">${formData.roomType || 'Deluxe Room'} (${formData.roomsCount || 1} Room${(formData.roomsCount || 1) > 1 ? 's' : ''})</div>
      <div style="font-size: 13px; color: #334155; margin-top: 4px;">Check-In: <strong>${formData.checkIn}</strong> | Check-Out: <strong>${formData.checkOut}</strong></div>
      <div style="font-size: 12px; color: #64748b; margin-top: 2px;">Duration: ${formData.nights} Nights • Guests: ${formData.adults} Adults, ${formData.children} Children</div>
      <div style="font-size: 12px; color: #15803d; font-weight: 700; margin-top: 4px;">Meal Plan: ${formData.mealPlan}</div>
    </div>
  </div>

  <div class="section">
    <table>
      <thead>
        <tr>
          <th style="width: 40px;">#</th>
          <th>Description</th>
          <th>SAC / HSN</th>
          <th style="text-align: center;">Qty / Nights</th>
          <th style="text-align: right;">Rate</th>
          <th style="text-align: right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${(formData.items || []).map((it, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${it.desc}</strong></td>
            <td style="font-family: monospace;">${it.sac || '996311'}</td>
            <td style="text-align: center;">${it.qty}</td>
            <td style="text-align: right;">₹${Number(it.rate).toLocaleString('en-IN')}</td>
            <td style="text-align: right;"><strong>₹${Number(it.amount).toLocaleString('en-IN')}</strong></td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="totals">
      <div class="totals-row">
        <span>Subtotal</span>
        <span>₹${Number(subtotal).toLocaleString('en-IN')}</span>
      </div>
      <div class="totals-row">
        <span>GST (${formData.taxRate}%)</span>
        <span>₹${Number(tax).toLocaleString('en-IN')}</span>
      </div>
      ${Number(formData.discount || 0) > 0 ? `
      <div class="totals-row" style="color: #15803d; font-weight: 600;">
        <span>Special Discount</span>
        <span>-₹${Number(formData.discount).toLocaleString('en-IN')}</span>
      </div>` : ''}
      <div class="totals-row grand-total">
        <span>Total Quotation</span>
        <span>₹${Number(total).toLocaleString('en-IN')}</span>
      </div>
      ${Number(formData.advanceRequired || 0) > 0 ? `
      <div class="totals-row" style="font-size: 12px; color: #b45309; font-weight: 700; padding-top: 8px;">
        <span>Advance Payment Required</span>
        <span>₹${Number(formData.advanceRequired).toLocaleString('en-IN')}</span>
      </div>` : ''}
    </div>
  </div>

  ${(formData.bankDetails?.accountNumber || formData.bankDetails?.upiId) ? `
  <div class="section card">
    <div class="card-title">Payment & Bank Transfer Details</div>
    <div class="grid" style="font-size: 13px;">
      <div>Bank: <strong>${formData.bankDetails?.bankName || ''}</strong></div>
      <div>Account No: <strong style="font-family: monospace;">${formData.bankDetails?.accountNumber || ''}</strong></div>
      <div>Account Name: <strong>${formData.bankDetails?.accountName || ''}</strong></div>
      <div>IFSC Code: <strong style="font-family: monospace;">${formData.bankDetails?.ifsc || ''}</strong></div>
      ${formData.bankDetails?.upiId ? `<div>UPI ID: <strong style="color: #047857;">${formData.bankDetails.upiId}</strong></div>` : ''}
    </div>
  </div>` : ''}

  ${formData.inclusions ? `
  <div class="section" style="font-size: 12px;">
    <strong style="color: #0f172a;">Complimentary Inclusions:</strong><br>
    <pre style="font-family: inherit; white-space: pre-wrap; color: #475569; margin-top: 4px; background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0;">${formData.inclusions}</pre>
  </div>` : ''}

  ${formData.terms ? `
  <div class="section" style="font-size: 12px;">
    <strong style="color: #0f172a;">Terms & Cancellation Policy:</strong><br>
    <pre style="font-family: inherit; white-space: pre-wrap; color: #475569; margin-top: 4px; background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0;">${formData.terms}</pre>
  </div>` : ''}

  <div class="footer">
    <p>View interactive proposal online: <a href="${shareUrl}" target="_blank" style="color: #2563eb;">${shareUrl}</a></p>
    <p>This is a computer-generated proposal issued by <strong>${formData.hotelName || 'Grand Horizon Hotel'}</strong>.</p>
  </div>
</body>
</html>`;

    const blob = new Blob([docHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${formData.id || 'Quotation'}_${(formData.clientName || 'Proposal').replace(/[^a-zA-Z0-9]/g, '_')}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast.success('Quotation document downloaded successfully!');
  };

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (!formData.clientName || !formData.clientName.trim()) {
      showToast.error('Please enter the client / guest name.');
      return;
    }

    const payload = {
      ...formData,
      subtotal,
      tax,
      total,
      advanceRequired: Number(formData.advanceRequired || 0)
    };

    onSave(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={quotation ? `Edit Quotation #${quotation.id}` : 'Create Customizable Hotel Quotation'}
      subtitle="100% editable quotation: Customize live room rates, dates, taxes, terms, and branding"
      maxWidth="max-w-5xl"
      footer={
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between w-full gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              onClick={onClose}
              className="text-xs font-semibold text-slate-500"
            >
              Cancel
            </Button>
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-200 shadow-sm"
              title="Copy public link"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-lime-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
              <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadDocument}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-200 shadow-sm"
              title="Download offline proposal document"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-200 shadow-sm"
              title="Print or Save as PDF"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" />
              <span>Print / PDF</span>
            </button>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="text-right hidden sm:block mr-1">
              <div className="text-xs font-black text-slate-900">Total: ₹{Number(total).toLocaleString('en-IN')}</div>
              <div className="text-[10px] text-slate-400 font-semibold">{formData.nights}N • {formData.roomsCount}R (GST {formData.taxRate}%)</div>
            </div>
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-emerald-900/20 cursor-pointer active:scale-95"
              title="Share quotation directly on WhatsApp"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Share on WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSaving}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-lime-500 to-lime-600 hover:from-lime-400 hover:to-lime-500 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-lg shadow-lime-900/20 cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>{isSaving ? 'Saving...' : (quotation ? 'Save Changes' : 'Save Quotation')}</span>
            </button>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6 text-left">
        {/* Section 1: Hotel Selection & Quotation Header */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-lime-600" />
              <span>1. Property & Quotation Meta</span>
            </span>
            <span className="text-[11px] font-semibold text-slate-500">
              {isSuperadmin ? 'Superadmin: Can quote for any hotel' : 'Hotel Staff: Scoped to assigned property'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Hotel Dropdown (Superadmin only) or Static Badge */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Hotel Property
              </label>
              {isSuperadmin ? (
                <select
                  value={formData.hotelId}
                  onChange={(e) => {
                    const hId = Number(e.target.value);
                    const match = hotels.find(h => Number(h.hotelId || h.id) === hId);
                    setFormData(prev => ({
                      ...prev,
                      hotelId: hId,
                      hotelName: match?.name || prev.hotelName
                    }));
                  }}
                  className="w-full px-3 py-2 text-xs font-semibold text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500"
                >
                  {hotels.map(h => (
                    <option key={h.hotelId || h.id} value={h.hotelId || h.id}>
                      {h.name} (#{h.hotelId || h.id})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="px-3 py-2 text-xs font-bold text-slate-800 bg-slate-100 rounded-xl border border-slate-200">
                  {formData.hotelName || currentUser?.hotelName || 'My Assigned Hotel'}
                </div>
              )}
            </div>

            {/* Quotation Number (Editable) */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Quotation Number / Ref
              </label>
              <input
                type="text"
                value={formData.id}
                onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono font-bold text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500"
                placeholder="QT-2026-001"
              />
            </div>

            {/* Status Dropdown */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Proposal Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full px-3 py-2 text-xs font-bold text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500"
              >
                <option value="Sent">Sent (Awaiting Guest)</option>
                <option value="Draft">Draft (Internal)</option>
                <option value="Accepted">Accepted (Guest Approved)</option>
                <option value="Negotiating">Negotiating</option>
                <option value="Rejected">Rejected</option>
                <option value="Expired">Expired</option>
                <option value="Converted">Converted to Booking</option>
              </select>
            </div>
          </div>

          {/* Quotation Subject / Title */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Quotation Title / Proposal Subject
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 text-xs text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500"
              placeholder="e.g. Exclusive Stay Proposal for Corporate Retreat / Wedding Group"
            />
          </div>
        </div>

        {/* Section 2: Client & Organization Details */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
              <User className="w-4 h-4 text-lime-700" />
              <span>2. Client & Guest Information</span>
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500 hidden sm:inline">
                {selectedClientId ? 'Auto-filled from directory (100% editable)' : 'Select existing or type manually'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedClientId('');
                  setFormData(prev => ({
                    ...prev,
                    clientName: '',
                    clientEmail: '',
                    clientPhone: '',
                    clientCompany: '',
                    clientAddress: '',
                    clientGstin: ''
                  }));
                  showToast.info('Form cleared — ready to enter new client details');
                }}
                className="px-2.5 py-1 rounded-lg bg-lime-50 hover:bg-lime-100 text-lime-800 text-[11px] font-bold border border-lime-300 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add / Enter New Client</span>
              </button>
            </div>
          </div>

          {/* Dynamic Client / Lead Selector Dropdown & Switcher */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/90 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-lime-500/15 text-lime-800 flex items-center justify-center shrink-0">
                <Search className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-800 block leading-tight">
                  Auto-Fill from Guest Profiles or CRM Leads
                </span>
                <span className="text-[11px] text-slate-500 block">
                  {isLoadingClients
                    ? 'Fetching client directory...'
                    : `${clientsDirectory.length} existing clients available in directory • Select or edit any field below`}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 min-w-[280px] sm:w-96">
              <select
                value={selectedClientId || 'MANUAL'}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'MANUAL' || val === '') {
                    setSelectedClientId('');
                    showToast.info('Switched to manual entry mode. Type client details below.');
                  } else {
                    handleSelectClient(val);
                  }
                }}
                disabled={isLoadingClients}
                className="w-full px-3 py-2 text-xs font-semibold text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500 cursor-pointer shadow-2xs"
              >
                <option value="MANUAL">
                  ✏️ Select to Auto-Fill OR Type Details Manually
                </option>
                <optgroup label={`Existing Clients & CRM Leads (${clientsDirectory.length})`}>
                  {clientsDirectory.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.type === 'Guest Profile' ? 'Guest' : 'Lead'}] {c.name} {c.phone ? `(${c.phone})` : ''}
                    </option>
                  ))}
                </optgroup>
              </select>
              {selectedClientId && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedClientId('');
                    showToast.info('Switched to manual editing mode');
                  }}
                  className="px-2 py-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-200/60 text-xs font-bold shrink-0 transition-colors cursor-pointer"
                  title="Switch to manual client typing"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-700">
                  Client / Guest Name <span className="text-rose-500">*</span>
                </label>
                <span className="text-[10px] text-lime-700 font-semibold">100% Editable</span>
              </div>
              <div className="relative">
                <input
                  type="text"
                  required
                  list="clients-datalist-suggestions"
                  value={formData.clientName}
                  onChange={(e) => {
                    const typed = e.target.value;
                    setFormData(prev => ({ ...prev, clientName: typed }));
                    const match = clientsDirectory.find(c => c.name.toLowerCase() === typed.toLowerCase());
                    if (match) {
                      handleSelectClient(match.id);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs font-bold text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500 shadow-2xs"
                  placeholder="e.g. Rahul Sharma or pick from suggestions"
                />
                <datalist id="clients-datalist-suggestions">
                  {clientsDirectory.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.type}: {c.phone || c.email || c.company}
                    </option>
                  ))}
                </datalist>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-700">
                  Email Address
                </label>
                <span className="text-[10px] text-lime-700 font-semibold">Editable</span>
              </div>
              <input
                type="email"
                value={formData.clientEmail}
                onChange={(e) => setFormData({ ...formData, clientEmail: e.target.value })}
                className="w-full px-3 py-2 text-xs text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500 shadow-2xs"
                placeholder="rahul@example.com"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-700">
                  Phone / WhatsApp Number
                </label>
                <span className="text-[10px] text-lime-700 font-semibold">Editable</span>
              </div>
              <input
                type="text"
                value={formData.clientPhone}
                onChange={(e) => setFormData({ ...formData, clientPhone: e.target.value })}
                className="w-full px-3 py-2 text-xs text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500 shadow-2xs"
                placeholder="+91 98765 43210"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-700">
                  Company / Organization (Optional)
                </label>
                <span className="text-[10px] text-lime-700 font-semibold">Editable</span>
              </div>
              <input
                type="text"
                value={formData.clientCompany}
                onChange={(e) => setFormData({ ...formData, clientCompany: e.target.value })}
                className="w-full px-3 py-2 text-xs text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500 shadow-2xs"
                placeholder="Tata Consultancy / ABC Corp"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-700">
                  Billing Address & City
                </label>
                <span className="text-[10px] text-lime-700 font-semibold">Editable</span>
              </div>
              <input
                type="text"
                value={formData.clientAddress}
                onChange={(e) => setFormData({ ...formData, clientAddress: e.target.value })}
                className="w-full px-3 py-2 text-xs text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500 shadow-2xs"
                placeholder="Mumbai, Maharashtra"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-700">
                  Client GSTIN (For Corporate Billing)
                </label>
                <span className="text-[10px] text-lime-700 font-semibold">Editable</span>
              </div>
              <input
                type="text"
                value={formData.clientGstin}
                onChange={(e) => setFormData({ ...formData, clientGstin: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500 shadow-2xs"
                placeholder="27AAACB1234F1Z5"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Live Booking API Pre-fill & Stay Itinerary */}
        <div className="p-4 rounded-2xl bg-lime-50/40 border border-lime-200 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <span className="text-xs font-bold text-lime-950 uppercase tracking-wide flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-lime-700" />
              <span>3. Stay Dates & Live Room Types from Booking API</span>
            </span>
            <span className="text-[11px] font-semibold text-lime-800">
              Select room to auto-calculate base price
            </span>
          </div>

          {/* Quick Room Type Selector Pills from Booking API */}
          {availableRoomTypes.length > 0 && (
            <div className="p-3 bg-white rounded-xl border border-lime-200/80 space-y-2">
              <span className="text-[11px] font-bold text-slate-500 block uppercase">
                Quick-Add Room Tariff from Booking Inventory:
              </span>
              <div className="flex flex-wrap gap-2">
                {availableRoomTypes.map((rt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectRoomType(rt)}
                    className="px-3 py-1.5 rounded-lg bg-lime-100/70 hover:bg-lime-200 text-lime-900 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border border-lime-300"
                  >
                    <span>{rt.name}</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-white text-lime-800 text-[10px]">
                      ₹{rt.price}/night
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Check-in Date
              </label>
              <input
                type="date"
                value={formData.checkIn}
                onChange={(e) => handleDateChange('checkIn', e.target.value)}
                className="w-full px-3 py-2 text-xs font-bold text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Check-out Date
              </label>
              <input
                type="date"
                value={formData.checkOut}
                onChange={(e) => handleDateChange('checkOut', e.target.value)}
                className="w-full px-3 py-2 text-xs font-bold text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Nights (Auto-calculated)
              </label>
              <input
                type="number"
                min="1"
                value={formData.nights}
                onChange={(e) => setFormData({ ...formData, nights: Number(e.target.value) || 1 })}
                className="w-full px-3 py-2 text-xs font-bold text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Valid Until (Expiry)
              </label>
              <input
                type="date"
                value={formData.validUntil}
                onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })}
                className="w-full px-3 py-2 text-xs font-bold text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Number of Rooms
              </label>
              <input
                type="number"
                min="1"
                value={formData.roomsCount}
                onChange={(e) => setFormData({ ...formData, roomsCount: Number(e.target.value) || 1 })}
                className="w-full px-3 py-2 text-xs text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Occupancy (Adults / Kids)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min="1"
                  value={formData.adults}
                  onChange={(e) => setFormData({ ...formData, adults: Number(e.target.value) || 1 })}
                  className="w-1/2 px-2 py-2 text-xs text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none"
                  placeholder="Adults"
                />
                <input
                  type="number"
                  min="0"
                  value={formData.children}
                  onChange={(e) => setFormData({ ...formData, children: Number(e.target.value) || 0 })}
                  className="w-1/2 px-2 py-2 text-xs text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none"
                  placeholder="Kids"
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-600">
                  Room Category (Live Booking API)
                </label>
                {isLoadingRooms && (
                  <span className="text-[10px] text-lime-700 font-semibold animate-pulse">Syncing...</span>
                )}
              </div>
              <select
                value={availableRoomTypes.some(r => r.name === formData.roomType) ? formData.roomType : 'CUSTOM'}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'CUSTOM') return;
                  const matchObj = availableRoomTypes.find(r => r.name === val);
                  if (matchObj) handleSelectRoomType(matchObj);
                }}
                className="w-full px-3 py-2 text-xs font-semibold text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500 cursor-pointer mb-1.5 shadow-2xs"
              >
                <option value="CUSTOM">Custom / Manual Room Category</option>
                {availableRoomTypes.map((r, i) => (
                  <option key={i} value={r.name}>
                    {r.name} — ₹{Number(r.price).toLocaleString('en-IN')}/night
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={formData.roomType}
                onChange={(e) => setFormData({ ...formData, roomType: e.target.value })}
                className="w-full px-3 py-1.5 text-xs text-slate-800 bg-slate-50 rounded-lg border border-slate-200 focus:outline-none font-medium"
                placeholder="Or type custom room name..."
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Meal Plan (Live Selection & Custom)
              </label>
              <select
                value={[
                  'CP - Continental Plan (Breakfast Included)',
                  'EP - European Plan (Room Only)',
                  'MAP - Modified American Plan (Breakfast + Dinner)',
                  'AP - American Plan (All Meals Included)'
                ].includes(formData.mealPlan) ? formData.mealPlan : 'CUSTOM'}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val !== 'CUSTOM') {
                    setFormData({ ...formData, mealPlan: val });
                  }
                }}
                className="w-full px-3 py-2 text-xs font-semibold text-slate-800 bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500 cursor-pointer mb-1.5 shadow-2xs"
              >
                <option value="CP - Continental Plan (Breakfast Included)">CP - Continental Plan (Breakfast Included)</option>
                <option value="EP - European Plan (Room Only)">EP - European Plan (Room Only)</option>
                <option value="MAP - Modified American Plan (Breakfast + Dinner)">MAP - Modified American Plan (Breakfast + Dinner)</option>
                <option value="AP - American Plan (All Meals Included)">AP - American Plan (All Meals Included)</option>
                <option value="CUSTOM">Custom Catering / Meal Package</option>
              </select>
              <input
                type="text"
                value={formData.mealPlan}
                onChange={(e) => setFormData({ ...formData, mealPlan: e.target.value })}
                className="w-full px-3 py-1.5 text-xs text-slate-800 bg-slate-50 rounded-lg border border-slate-200 focus:outline-none font-medium"
                placeholder="Customize meal plan description..."
              />
            </div>
          </div>
        </div>

        {/* Section 4: 100% Customizable Line Items Table */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                4. Customizable Line Items & Pricing Breakdown
              </span>
              <p className="text-[11px] text-slate-500">
                Every line item, quantity, rate, and description is 100% editable.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={Plus}
              onClick={handleAddItem}
              className="text-xs font-bold"
            >
              Add Line Item
            </Button>
          </div>

          <div className="space-y-2">
            {formData.items.map((item, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 grid grid-cols-12 gap-2 items-center"
              >
                <div className="col-span-12 sm:col-span-5">
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Item Description</label>
                  <input
                    type="text"
                    value={item.desc}
                    onChange={(e) => handleItemChange(idx, 'desc', e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs text-slate-800 bg-white rounded-lg border border-slate-200 focus:outline-none"
                    placeholder="Description"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">SAC / HSN</label>
                  <input
                    type="text"
                    value={item.sac}
                    onChange={(e) => handleItemChange(idx, 'sac', e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-mono text-slate-700 bg-white rounded-lg border border-slate-200 focus:outline-none text-center"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Qty</label>
                  <input
                    type="number"
                    min="1"
                    value={item.qty}
                    onChange={(e) => handleItemChange(idx, 'qty', e.target.value)}
                    className="w-full px-2 py-1.5 text-xs text-slate-800 bg-white rounded-lg border border-slate-200 focus:outline-none text-center"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Rate (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={item.rate}
                    onChange={(e) => handleItemChange(idx, 'rate', e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-bold text-slate-800 bg-white rounded-lg border border-slate-200 focus:outline-none text-right"
                  />
                </div>
                <div className="col-span-12 sm:col-span-1 flex items-center justify-end pt-3 sm:pt-0">
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(idx)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                    title="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Financial Calculation Controls */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Subtotal (Calculated)
              </label>
              <div className="px-3 py-2 rounded-xl bg-white border border-slate-200 font-extrabold text-slate-900">
                ₹{subtotal.toLocaleString('en-IN')}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Special Discount (₹)
              </label>
              <input
                type="number"
                min="0"
                value={formData.discount}
                onChange={(e) => setFormData({ ...formData, discount: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold text-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                GST / Tax Rate (%)
              </label>
              <select
                value={formData.taxRate}
                onChange={(e) => setFormData({ ...formData, taxRate: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold text-slate-800 focus:outline-none"
              >
                <option value="0">0% (Zero Rated / Exempt)</option>
                <option value="5">5% (Budget tariff)</option>
                <option value="12">12% (Standard hotel GST)</option>
                <option value="18">18% (Luxury &gt; ₹7,500)</option>
                <option value="28">28% (Special category)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Grand Total
              </label>
              <div className="px-3 py-2 rounded-xl bg-lime-100 border border-lime-300 font-black text-slate-950 text-sm">
                ₹{total.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Advance Deposit Required to Confirm (₹)
              </label>
              <input
                type="number"
                min="0"
                max={total}
                value={formData.advanceRequired}
                onChange={(e) => setFormData({ ...formData, advanceRequired: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold text-amber-800 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Balance Due at Check-in
              </label>
              <div className="px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold text-slate-800">
                ₹{balance.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </div>

        {/* Section 5: Text Customizations (Inclusions, Exclusions, Terms, Notes) */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-4">
          <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
            5. Proposal Text, Terms & Special Messages (Fully Editable)
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-emerald-800 mb-1">
                Complimentary Inclusions (Bullet Points)
              </label>
              <textarea
                rows="4"
                value={formData.inclusions}
                onChange={(e) => setFormData({ ...formData, inclusions: e.target.value })}
                className="w-full px-3 py-2 text-xs text-slate-800 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500 font-sans"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Exclusions & Add-On Charges
              </label>
              <textarea
                rows="4"
                value={formData.exclusions}
                onChange={(e) => setFormData({ ...formData, exclusions: e.target.value })}
                className="w-full px-3 py-2 text-xs text-slate-800 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500 font-sans"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Reservation Terms & Cancellation Policies
              </label>
              <textarea
                rows="4"
                value={formData.terms}
                onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
                className="w-full px-3 py-2 text-xs text-slate-800 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500 font-sans"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Special Message / Notes to Guest
              </label>
              <textarea
                rows="4"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="w-full px-3 py-2 text-xs text-slate-800 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-lime-500 font-sans"
              />
            </div>
          </div>
        </div>

        {/* Section 6: Hotel Bank Transfer & UPI Details (Collapsible) */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-lime-700" />
              <span>6. Settlement Bank Account & UPI ID</span>
            </span>
            <button
              type="button"
              onClick={() => setShowBankCustomization(!showBankCustomization)}
              className="text-xs font-bold text-lime-700 hover:text-lime-800 flex items-center gap-1 cursor-pointer"
            >
              <span>{showBankCustomization ? 'Collapse' : 'Customize Bank Info'}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showBankCustomization ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {showBankCustomization && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Bank Name</label>
                <input
                  type="text"
                  value={formData.bankDetails?.bankName || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    bankDetails: { ...formData.bankDetails, bankName: e.target.value }
                  })}
                  className="w-full px-3 py-1.5 text-xs text-slate-800 bg-white rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Account Number</label>
                <input
                  type="text"
                  value={formData.bankDetails?.accountNumber || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    bankDetails: { ...formData.bankDetails, accountNumber: e.target.value }
                  })}
                  className="w-full px-3 py-1.5 text-xs font-mono text-slate-800 bg-white rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Account Name</label>
                <input
                  type="text"
                  value={formData.bankDetails?.accountName || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    bankDetails: { ...formData.bankDetails, accountName: e.target.value }
                  })}
                  className="w-full px-3 py-1.5 text-xs text-slate-800 bg-white rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">IFSC Code</label>
                <input
                  type="text"
                  value={formData.bankDetails?.ifsc || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    bankDetails: { ...formData.bankDetails, ifsc: e.target.value }
                  })}
                  className="w-full px-3 py-1.5 text-xs font-mono text-slate-800 bg-white rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">UPI ID</label>
                <input
                  type="text"
                  value={formData.bankDetails?.upiId || ''}
                  onChange={(e) => setFormData({
                    ...formData,
                    bankDetails: { ...formData.bankDetails, upiId: e.target.value }
                  })}
                  className="w-full px-3 py-1.5 text-xs text-slate-800 bg-white rounded-lg border border-slate-200"
                />
              </div>
            </div>
          )}
        </div>

      </form>
    </Modal>
  );
}
