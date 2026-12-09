const TEXT_FIELDS = [
  'name', 'address', 'phone', 'email', 'website', 'gstin', 'pan', 'currency',
  'checkInTime', 'checkOutTime', 'logoUrl', 'invoicePrefix', 'invoiceTerms', 'invoiceNotes'
];

// Fields a settings save is allowed to change. Public site content stays untouched.
export function hotelSettingsPatch(hotelId, body = {}) {
  const id = Number(hotelId);
  const patch = {
    hotelId: id,
    tenantId: `HTL-${String(id).padStart(3, '0')}`
  };
  for (const key of TEXT_FIELDS) {
    if (body[key] !== undefined) patch[key] = body[key];
  }
  if (body.taxRate !== undefined) patch.taxRate = Number(body.taxRate);
  if (body.totalRooms !== undefined) patch.totalRooms = Number(body.totalRooms);
  if (body.bankDetails && typeof body.bankDetails === 'object') patch.bankDetails = body.bankDetails;

  const smtp = body.smtp;
  if (smtp && typeof smtp === 'object') {
    for (const key of ['service', 'host', 'user', 'from']) {
      if (smtp[key] !== undefined) patch[`smtp.${key}`] = smtp[key];
    }
    if (smtp.port !== undefined) patch['smtp.port'] = Number(smtp.port);
    if (smtp.secure !== undefined) patch['smtp.secure'] = Boolean(smtp.secure);
    const pass = String(smtp.pass || '').replace(/\s+/g, '').trim();
    if (pass) patch['smtp.pass'] = pass;
  }
  return patch;
}

// Password stays on the server. The editor only learns whether one is already saved.
export function publicSmtp(smtp = {}) {
  return {
    service: smtp?.service || 'gmail',
    host: smtp?.host || 'smtp.gmail.com',
    port: smtp?.port || 465,
    secure: smtp?.secure ?? true,
    user: smtp?.user || '',
    from: smtp?.from || '',
    hasPassword: Boolean(smtp?.pass)
  };
}
