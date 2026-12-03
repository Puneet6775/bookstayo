// Shared by the public API and the website so city aliases and filters agree.
export function normalizePlace(value = '') {
  const key=String(value).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  return ({nanital:'nainital',nainitaal:'nainital',corbett:'jim corbett','new delhi':'delhi','mussoorie uttarakhand':'mussoorie'})[key]||key;
}
export function matchesPlace(property, query) {
  const needle=normalizePlace(query);
  if(!needle)return true;
  return [property.destination,property.city,property.name,property.address].some(value=>normalizePlace(value).includes(needle));
}
export const AMENITY_OPTIONS = [
  'Wi-Fi', 'Parking', 'Breakfast', 'Restaurant', 'Café', 'Room service',
  'Air conditioning', 'Heater', 'Hot water', 'TV', 'Pool', 'Jacuzzi',
  'Bonfire', 'Garden', 'Balcony', 'Mountain view', 'Kitchen', 'Caretaker',
  'Housekeeping', 'Laundry', 'Power backup', 'CCTV', 'Pet friendly',
  'Bar', 'Spa', 'Gym', 'Indoor games', 'Doctor on call', 'First aid'
];

export function normalizeAmenity(value='') {
  const key=String(value).toLowerCase().replace(/[^a-z0-9]/g,'');
  if(/wifi|internet/.test(key))return 'Wi-Fi';
  if(/swimming|pool/.test(key))return 'Pool';
  if(/parking/.test(key))return 'Parking';
  if(/restaurant|dining/.test(key))return 'Restaurant';
  if(/cafe|café/.test(String(value).toLowerCase()))return 'Café';
  return String(value).trim();
}
