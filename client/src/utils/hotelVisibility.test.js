import test from 'node:test';
import assert from 'node:assert/strict';
import { destinationImage } from '../../../shared/destinationImages.mjs';
import { hotelIsActive, visibilityPayload } from './hotelVisibility.js';

test('a published hotel is active and an unpublished hotel is inactive', () => {
  assert.equal(hotelIsActive({ site: { published: true }, active: false }), true);
  assert.equal(hotelIsActive({ site: { published: false }, active: true }), false);
  assert.equal(hotelIsActive({ active: true }), true);
});

test('visibility keeps the stored public details and omits an empty gallery group list', () => {
  const payload = visibilityPayload({
    name: 'Bliss & Co Manor',
    address: '',
    taxRate: 12,
    checkInTime: '14:00',
    checkOutTime: '11:00',
    city: 'Mussoorie',
    site: {
      slug: 'bliss-co-manor',
      destination: 'Mussoorie',
      propertyType: 'Hotel',
      description: 'A manor',
      cover: '/properties/bliss-co-manor.webp',
      startingPrice: 3000,
      gallery: ['/properties/bliss-co-manor.webp'],
      videos: [],
      amenities: ['Wi-Fi'],
      policies: 'House rules',
      published: true,
      featured: false,
      allowPayAtProperty: false
    }
  }, false);
  assert.equal(payload.published, false);
  assert.equal(payload.startingPrice, 3000);
  assert.equal(payload.cover, '/properties/bliss-co-manor.webp');
  assert.deepEqual(payload.gallery, ['/properties/bliss-co-manor.webp']);
  assert.equal(payload.allowPayAtProperty, false);
  assert.equal(Object.hasOwn(payload, 'galleryCategories'), false);
});

test('turning a hotel on without a cover uses the destination photo', () => {
  const payload = visibilityPayload({
    name: 'Regenta Central Noida',
    site: { slug: 'regenta-central-noida', destination: 'Noida', cover: '', published: false, allowPayAtProperty: false }
  }, true);
  assert.equal(payload.published, true);
  assert.equal(payload.cover, destinationImage('Noida'));
  assert.equal(payload.allowPayAtProperty, false);
});

test('a saved gallery group is sent back with the visibility change', () => {
  const groups = [{ name: 'Exterior', images: ['/exterior.jpg'] }];
  const payload = visibilityPayload({ name: 'Sansa', site: { slug: 'sansa', galleryCategories: groups, cover: '/cover.jpg', published: true } }, true);
  assert.deepEqual(payload.galleryCategories, groups);
});
