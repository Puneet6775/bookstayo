const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function applyStayRecord(booking, record, by = 'Front desk') {
  const action = String(record?.action || '');
  const time = String(record?.time || '');
  if (action !== 'check-in' && action !== 'check-out') {
    const error = new Error('Choose check-in or check-out.');
    error.statusCode = 400;
    throw error;
  }
  if (!TIME.test(time)) {
    const error = new Error('Enter the time as HH:MM.');
    error.statusCode = 400;
    throw error;
  }
  if (action === 'check-out' && booking.status !== 'CHECKED IN' && booking.status !== 'CHECKED OUT') {
    const error = new Error('Record check-in before check-out.');
    error.statusCode = 400;
    throw error;
  }
  if (!Array.isArray(booking.stayLog)) booking.stayLog = [];
  booking.stayLog.push({ action, time, at: new Date().toISOString(), by: by || 'Front desk' });
  if (action === 'check-in') {
    booking.checkInTime = time;
    if (!['CHECKED OUT', 'CANCELLED'].includes(booking.status)) booking.status = 'CHECKED IN';
  } else {
    booking.checkOutTime = time;
    if (booking.status !== 'CANCELLED') booking.status = 'CHECKED OUT';
  }
  return booking;
}
