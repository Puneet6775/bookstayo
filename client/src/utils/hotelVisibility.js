import { destinationImage } from '../../../shared/destinationImages.mjs';

export function hotelIsActive(hotel) {
  if (hotel?.site && Object.prototype.hasOwnProperty.call(hotel.site, 'published')) return hotel.site.published === true;
  return hotel?.active === true;
}

// Full property save replaces the whole site object. Send the stored public fields back
// so a visibility change does not drop a starting price or a saved gallery group.
// An empty galleryCategories list would hide groups that still live on the import record.
export function visibilityPayload(hotel, published) {
  const site = hotel?.site || {};
  const active = published === true;
  const cover = String(site.cover || '').trim() || (active ? destinationImage(site.destination || hotel?.city || '') : '');
  const payload = {
    name: hotel?.name || '',
    address: hotel?.address || '',
    taxRate: Number(hotel?.taxRate ?? 12),
    checkInTime: hotel?.checkInTime || '14:00',
    checkOutTime: hotel?.checkOutTime || '11:00',
    slug: site.slug || hotel?.slug || '',
    destination: site.destination || hotel?.city || '',
    propertyType: site.propertyType || 'Hotel',
    description: site.description || '',
    cover,
    startingPrice: site.startingPrice ?? null,
    gallery: Array.isArray(site.gallery) ? site.gallery : [],
    videos: Array.isArray(site.videos) ? site.videos : [],
    amenities: Array.isArray(site.amenities) ? site.amenities : [],
    policies: site.policies || '',
    published: active,
    featured: site.featured === true,
    allowPayAtProperty: site.allowPayAtProperty === true
  };
  if (Array.isArray(site.galleryCategories) && site.galleryCategories.length) payload.galleryCategories = site.galleryCategories;
  return payload;
}
