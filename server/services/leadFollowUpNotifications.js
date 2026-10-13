import { Lead, Notification } from '../models/index.js';

export function getFollowUpDateTime(date, time) {
  if (!date && !time) return null;
  if (date && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(date)) {
    const d = new Date(date);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  if (!date) return null;

  const safeTime = time && /^\d{1,2}:\d{2}/.test(time) ? (time.length === 5 ? `${time}:00` : time) : '10:00:00';
  let parsed = new Date(`${date}T${safeTime}`);

  if (Number.isNaN(parsed.getTime())) {
    parsed = new Date(`${date} ${safeTime}`);
  }

  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function isFollowUpDue(date, time, now = new Date(), explicitFollowUpAt = null) {
  const current = new Date(now);
  if (Number.isNaN(current.getTime())) return false;

  let dueIso = explicitFollowUpAt;
  if (!dueIso && date) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && time && /^\d{2}:\d{2}$/.test(time)) {
      const localDate = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}-${String(current.getDate()).padStart(2, '0')}`;
      const localTime = `${String(current.getHours()).padStart(2, '0')}:${String(current.getMinutes()).padStart(2, '0')}`;
      if (date === localDate && time === localTime) return true;
    }
    dueIso = getFollowUpDateTime(date, time);
  }

  if (!dueIso) return false;
  const due = new Date(dueIso);
  if (Number.isNaN(due.getTime())) return false;

  const dueTime = due.getTime();
  const nowTime = current.getTime();
  const diffMs = nowTime - dueTime;

  // Follow-up is due if scheduled time has arrived within the past 24 hours (with a 15-second grace window)
  return diffMs >= -15000 && diffMs <= 24 * 60 * 60 * 1000;
}

export function buildFollowUpNotification({ lead, now = new Date() }) {
  const followUpAt = lead.followUpAt || getFollowUpDateTime(lead.followUpDate, lead.followUpTime);
  const salesperson = lead.salesperson || 'Staff';
  const hotelId = lead.hotelId != null && !Number.isNaN(Number(lead.hotelId)) ? Number(lead.hotelId) : null;
  return {
    id: `NOTIF-LEAD-${lead.id}-${followUpAt?.replace(/[:.]/g, '-') || Date.now()}`,
    hotelId,
    hotelName: lead.hotelName || '',
    tenantId: lead.tenantId || '',
    category: 'Leads',
    title: 'Lead follow-up due',
    desc: `${lead.clientName} requires follow-up for ${lead.roomsNeeded || 1} rooms at ${lead.followUpTime || 'the scheduled time'} (Assigned: ${salesperson}).`,
    time: now.toLocaleString('en-IN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' }),
    unread: true,
    icon: 'alert',
    leadId: lead.id,
    followUpAt,
    targetUser: salesperson,
    leadUrl: `/leads?leadId=${encodeURIComponent(lead.id)}`
  };
}

export async function dispatchDueLeadFollowUps(io) {
  if (!io) return;
  const now = new Date();
  const leads = await Lead.find({
    status: { $ne: 'Booking Converted' },
    $or: [
      { followUpDate: { $exists: true, $ne: '' } },
      { followUpAt: { $exists: true, $ne: '' } }
    ]
  });

  for (const lead of leads) {
    if (!lead.followUpDate && !lead.followUpAt) continue;
    if (!isFollowUpDue(lead.followUpDate, lead.followUpTime, now, lead.followUpAt)) continue;

    const followUpAt = lead.followUpAt || getFollowUpDateTime(lead.followUpDate, lead.followUpTime);
    if (!followUpAt) continue;

    const notification = buildFollowUpNotification({ lead, now });
    const existing = await Notification.findOne({
      leadId: lead.id,
      followUpAt: notification.followUpAt,
      category: 'Leads'
    });
    if (existing) continue;

    await Notification.create(notification);

    // 1. Emit to the assigned salesperson user room (direct user room)
    if (lead.salesperson) {
      const userRoom = `user:${lead.salesperson.trim().toLowerCase()}`;
      io.to(userRoom).emit('lead:follow-up-due', {
        ...notification,
        isAssignedToYou: true
      });
    }

    // 2. Emit to the specific hotel room (hotel admins)
    if (notification.hotelId != null) {
      io.to(`hotel:${notification.hotelId}`).emit('lead:follow-up-due', notification);
    }

    // 3. Emit to all admins & superadmins
    io.to('admins').emit('lead:follow-up-due', notification);
    io.to('role:superadmin').emit('lead:follow-up-due', notification);
    io.to('role:admin').emit('lead:follow-up-due', notification);

    // 4. Global broadcast fallback
    io.to('hotel:all').emit('lead:follow-up-due', notification);
  }
}
