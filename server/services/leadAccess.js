export function buildLeadAccessQuery({
  leadId,
  scopeHotelId,
  isSuperadmin = false
}) {
  const query = { id: leadId };

  if (!isSuperadmin && scopeHotelId != null && scopeHotelId !== -1) {
    query.hotelId = Number(scopeHotelId);
  } else if (!isSuperadmin && scopeHotelId === -1) {
    return null;
  } else if (!isSuperadmin && scopeHotelId == null) {
    return null;
  }

  return query;
}
