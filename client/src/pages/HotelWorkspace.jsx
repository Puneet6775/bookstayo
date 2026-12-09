import React, { useEffect, useState } from 'react';
import { ArrowLeft, BedDouble, Image as ImageIcon, Plus, Save, Trash2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { ActivePill } from '../components/common/ActivePill';
import { Button } from '../components/common/Button';
import { showToast } from '../components/common/Toast';
import { AMENITY_OPTIONS, normalizeAmenity, normalizePlace } from '../../../shared/catalogue.mjs';

function amenitySelection(values = []) {
  const selected = [];
  for (const value of values) {
    const name = normalizeAmenity(value);
    if (name && !selected.includes(name)) selected.push(name);
  }
  return selected;
}

const fieldClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800';

function slugify(value) {
  return String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}

function readImage(file, onLoad, onError) {
  if (!file) return;
  if (file.size > 3 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    onError('Choose a JPEG, PNG or WebP image under 3 MB.');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => onLoad(String(reader.result || ''));
  reader.readAsDataURL(file);
}

function destinationChoices(...groups) {
  const map = new Map();
  const add = (value) => {
    const name = String(value || '').trim().replace(/\s+/g, ' ');
    const key = normalizePlace(name);
    if (key && !map.has(key)) map.set(key, name);
  };
  for (const group of groups) {
    for (const item of group || []) {
      if (item && typeof item === 'object') add(item.city || item.site?.destination);
      else add(item);
    }
  }
  return [...map.values()].sort((a, b) => a.localeCompare(b));
}

function Field({ label, children }) {
  return (
    <label className="block space-y-1.5 text-sm font-medium text-slate-700">
      <span>{label}</span>
      {children}
    </label>
  );
}

function PhotoField({ label, value, onChange }) {
  return (
    <Field label={label}>
      <div className="flex flex-wrap items-center gap-3">
        <input className={fieldClass} value={value} onChange={(e) => onChange(e.target.value)} placeholder="Paste an image URL or upload" />
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
          <ImageIcon className="h-4 w-4" /> Upload
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => readImage(e.target.files?.[0], onChange, (message) => showToast.error(message))} />
        </label>
      </div>
      {value && <img src={value} alt="" className="mt-2 h-36 w-full max-w-sm rounded-xl object-cover" />}
    </Field>
  );
}

export function blankHotel(hotels) {
  const nextId = hotels.reduce((max, hotel) => Math.max(max, Number(hotel.hotelId) || 0), 0) + 1;
  return {
    hotelId: nextId,
    name: '',
    address: '',
    taxRate: 12,
    checkInTime: '14:00',
    checkOutTime: '11:00',
    slug: '',
    destination: '',
    propertyType: 'Hotel',
    description: '',
    cover: '',
    startingPrice: '',
    gallery: [],
    galleryCategories: [],
    videos: [],
    amenities: [],
    policies: '',
    published: false,
    featured: false,
    allowPayAtProperty: true,
    slugTouched: false
  };
}

export function hotelToForm(hotel) {
  const site = hotel.site || {};
  return {
    hotelId: hotel.hotelId,
    name: hotel.name || '',
    address: hotel.address || '',
    taxRate: hotel.taxRate ?? 12,
    checkInTime: hotel.checkInTime || '14:00',
    checkOutTime: hotel.checkOutTime || '11:00',
    slug: site.slug || hotel.slug || '',
    destination: site.destination || hotel.city || '',
    propertyType: site.propertyType || 'Hotel',
    description: site.description || '',
    cover: site.cover || '',
    startingPrice: site.startingPrice ?? '',
    gallery: Array.isArray(site.gallery) && site.gallery.length ? site.gallery : (hotel.gallery || []),
    galleryCategories: Array.isArray(site.galleryCategories) && site.galleryCategories.length ? site.galleryCategories : (hotel.galleryCategories || []),
    videos: site.videos || [],
    amenities: amenitySelection(site.amenities),
    policies: site.policies || '',
    published: Boolean(site.published),
    featured: Boolean(site.featured),
    allowPayAtProperty: site.allowPayAtProperty !== false,
    slugTouched: true
  };
}

function payloadFrom(form) {
  return {
    hotelId: Number(form.hotelId),
    name: form.name,
    address: form.address,
    taxRate: Number(form.taxRate),
    checkInTime: form.checkInTime,
    checkOutTime: form.checkOutTime,
    slug: form.slug,
    destination: form.destination,
    propertyType: form.propertyType,
    description: form.description,
    cover: form.cover,
    startingPrice: form.startingPrice === '' ? null : Number(form.startingPrice),
    gallery: form.gallery,
    galleryCategories: form.galleryCategories,
    videos: form.videos,
    amenities: form.amenities,
    policies: form.policies,
    published: form.published,
    featured: form.featured,
    allowPayAtProperty: form.allowPayAtProperty
  };
}

function blankRoom() {
  return { optionValueId: Date.now(), name: '', price: '', weekendRate: '', quantity: 1, maxOcc: 2, images: [], isNew: true };
}

function roomToForm(room) {
  return {
    optionValueId: room.optionValueId,
    name: room.name || room.type || '',
    price: room.weekdayRate ?? room.basePrice ?? room.price ?? '',
    weekendRate: room.weekendRate ?? room.basePrice ?? room.price ?? '',
    quantity: room.quantity ?? 1,
    maxOcc: room.maxOcc || 2,
    images: room.images || [],
    isNew: false
  };
}

export function HotelWorkspace({ hotels, hotel, creating, onBack }) {
  const cache = useQueryClient();
  const [form, setForm] = useState(() => hotel ? hotelToForm(hotel) : blankHotel(hotels));
  const [room, setRoom] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(!creating);
  const [destinations, setDestinations] = useState(() => destinationChoices(hotels, [hotel ? (hotel.site?.destination || hotel.city) : '']));
  const [addingDestination, setAddingDestination] = useState(false);
  const [destinationDraft, setDestinationDraft] = useState('');
  useEffect(() => {
    let cancel = false;
    api.getDestinations().then((result) => {
      if (!cancel) setDestinations(destinationChoices(result.destinations || [], hotels));
    }).catch(() => {});
    return () => { cancel = true; };
  }, [hotels]);
  const set = (key, value) => setForm((current) => {
    const next = { ...current, [key]: value };
    if (key === 'name' && !current.slugTouched) next.slug = slugify(value);
    if (key === 'slug') next.slugTouched = true;
    return next;
  });

  const saveNewDestination = async () => {
    const name = destinationDraft.trim().replace(/\s+/g, ' ');
    if (!name) {
      showToast.error('Enter a destination name.');
      return;
    }
    setBusy(true);
    try {
      const result = await api.saveDestination(name);
      setDestinations(destinationChoices(hotels, result.destinations || [result.name]));
      set('destination', result.name);
      setAddingDestination(false);
      setDestinationDraft('');
      showToast.success(`${result.name} is saved. You can select it for this hotel.`);
    } catch (error) {
      showToast.error(error.message || 'The destination could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  const saveHotel = async (event) => {
    event.preventDefault();
    if (addingDestination) {
      showToast.error('Save the new destination, or choose one from the list.');
      return;
    }
    setBusy(true);
    try {
      const payload = payloadFrom(form);
      let savedHotel;
      try {
        savedHotel = await api.saveWebsiteHotel(form.hotelId, payload);
      } catch (error) {
        if (!(payload.allowPayAtProperty && /online reservations|book online/i.test(error.message || ''))) throw error;
        savedHotel = await api.saveWebsiteHotel(form.hotelId, { ...payload, allowPayAtProperty: false });
        set('allowPayAtProperty', false);
      }
      await cache.invalidateQueries({ queryKey: ['hotels'] });
      await cache.invalidateQueries({ queryKey: ['rooms'] });
      setSaved(true);
      if (form.allowPayAtProperty && savedHotel?.site?.allowPayAtProperty === false) {
        set('allowPayAtProperty', false);
        showToast.success('Hotel saved. Add a room with a rate and units, then turn on online booking.');
      } else {
        showToast.success('Hotel saved.');
      }
    } catch (error) {
      showToast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  const saveRoom = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.saveWebsiteRoom(form.hotelId, room.optionValueId, {
        name: room.name,
        price: Number(room.price),
        weekendRate: Number(room.weekendRate || room.price),
        quantity: Number(room.quantity),
        maxOcc: Number(room.maxOcc),
        images: room.images
      });
      await cache.invalidateQueries({ queryKey: ['hotels'] });
      await cache.invalidateQueries({ queryKey: ['rooms'] });
      setRoom(null);
      showToast.success('Room saved. It is open for booking unless you mark it Sold Out.');
    } catch (error) {
      showToast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  const deleteHotel = async () => {
    const name = form.name || 'this hotel';
    if (!window.confirm(`Delete ${name}? This removes the hotel and its rooms from the website.`)) return;
    setBusy(true);
    try {
      await api.deleteWebsiteHotel(form.hotelId);
      await cache.invalidateQueries({ queryKey: ['hotels'] });
      await cache.invalidateQueries({ queryKey: ['rooms'] });
      showToast.success('Hotel deleted.');
      onBack();
    } catch (error) {
      showToast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  const deleteRoom = async (item) => {
    const name = item.name || item.type || 'this room';
    if (!window.confirm(`Delete ${name}? It will no longer appear for this hotel.`)) return;
    setBusy(true);
    try {
      await api.deleteWebsiteRoom(form.hotelId, item.optionValueId);
      await cache.invalidateQueries({ queryKey: ['hotels'] });
      await cache.invalidateQueries({ queryKey: ['rooms'] });
      if (room && Number(room.optionValueId) === Number(item.optionValueId)) setRoom(null);
      showToast.success('Room deleted.');
    } catch (error) {
      showToast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  const rooms = (hotels.find((item) => Number(item.hotelId) === Number(form.hotelId))?.roomTypes || hotel?.roomTypes || []);

  return (
    <div className="space-y-6 pb-12">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> All hotels
      </button>

      <form onSubmit={saveHotel} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 md:p-7">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">{saved && hotel ? form.name || 'Hotel' : 'Add hotel'}</h2>
          <p className="mt-1 text-sm text-slate-500">These details are what guests see on the website: the story, the photos, and how the stay is booked.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Hotel name"><input required className={fieldClass} value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Destination">
            <select
              required={form.allowPayAtProperty}
              className={fieldClass}
              value={addingDestination ? '__new__' : form.destination}
              onChange={(e) => {
                if (e.target.value === '__new__') {
                  setAddingDestination(true);
                  return;
                }
                setAddingDestination(false);
                setDestinationDraft('');
                set('destination', e.target.value);
              }}
            >
              <option value="">Select a destination</option>
              {destinationChoices(destinations, [form.destination]).map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
              <option value="__new__">Add new destination</option>
            </select>
            {addingDestination && (
              <div className="mt-2 flex gap-2">
                <input
                  className={fieldClass}
                  value={destinationDraft}
                  autoFocus
                  placeholder="Destination name"
                  onChange={(e) => setDestinationDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      saveNewDestination();
                    }
                  }}
                />
                <button type="button" disabled={busy} onClick={saveNewDestination} className="shrink-0 rounded-xl bg-slate-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">
                  Save
                </button>
              </div>
            )}
          </Field>
          <Field label="Website address"><input required className={fieldClass} value={form.slug} onChange={(e) => set('slug', slugify(e.target.value))} /></Field>
          <Field label="Property type"><input required className={fieldClass} value={form.propertyType} onChange={(e) => set('propertyType', e.target.value)} /></Field>
          <Field label="Address"><input className={fieldClass} value={form.address} onChange={(e) => set('address', e.target.value)} /></Field>
          <Field label="Tax %"><input required type="number" min="0" max="100" className={fieldClass} value={form.taxRate} onChange={(e) => set('taxRate', e.target.value)} /></Field>
          <Field label="Check-in"><input required type="time" className={fieldClass} value={form.checkInTime} onChange={(e) => set('checkInTime', e.target.value)} /></Field>
          <Field label="Check-out"><input required type="time" className={fieldClass} value={form.checkOutTime} onChange={(e) => set('checkOutTime', e.target.value)} /></Field>
        </div>
        <Field label="About this hotel"><textarea required={form.published && form.allowPayAtProperty} rows={5} className={fieldClass} value={form.description} onChange={(e) => set('description', e.target.value)} /></Field>
        <Field label="Policies"><textarea required={form.published && form.allowPayAtProperty} rows={4} className={fieldClass} value={form.policies} onChange={(e) => set('policies', e.target.value)} placeholder="Cancellation, payment, and house rules" /></Field>
        <PhotoField label="Cover photo" value={form.cover} onChange={(value) => set('cover', value)} />
        <Field label="More photos">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {form.gallery.map((src, index) => (
              <button type="button" key={`${src}-${index}`} className="group relative h-20 overflow-hidden rounded-lg" onClick={() => set('gallery', form.gallery.filter((_, i) => i !== index))} title="Remove photo">
                <img src={src} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
          <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
            <Plus className="h-4 w-4" /> Add photo
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => readImage(e.target.files?.[0], (url) => set('gallery', [...form.gallery, url]), (message) => showToast.error(message))} />
          </label>
        </Field>
        <fieldset>
          <legend className="text-sm font-medium text-slate-700">Amenities</legend>
          <p className="mt-1 text-xs text-slate-500">Tick the ones this hotel offers. They appear on the website.</p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[...AMENITY_OPTIONS, ...form.amenities.filter((name) => !AMENITY_OPTIONS.includes(name))].map((name) => {
              const selected = form.amenities.includes(name);
              return (
                <label key={name} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm ${selected ? 'border-lime-400 bg-lime-50 font-semibold text-lime-950' : 'border-slate-200 bg-white text-slate-700'}`}>
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-lime-600"
                    checked={selected}
                    onChange={(event) => set('amenities', event.target.checked ? [...form.amenities.filter((item) => item !== name), name] : form.amenities.filter((item) => item !== name))}
                  />
                  {name}
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center gap-5 text-sm text-slate-700">
          <div className="space-y-1">
            <ActivePill active={form.published} disabled={busy} onChange={(next) => set('published', next)} />
            <p className="text-[11px] text-slate-400">Inactive hotels stay in the CRM and come off the website. Save the hotel to keep this.</p>
          </div>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.allowPayAtProperty} onChange={(e) => set('allowPayAtProperty', e.target.checked)} /> Guests can book online</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.featured} onChange={(e) => set('featured', e.target.checked)} /> Featured</label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy} icon={Save}>{busy ? 'Saving…' : 'Save hotel'}</Button>
          {saved && <Button type="button" variant="danger" disabled={busy} icon={Trash2} onClick={deleteHotel}>Delete hotel</Button>}
        </div>
      </form>

      {saved && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 md:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">Rooms</h3>
              <p className="mt-1 text-sm text-slate-500">Add each room here, with its photos and how many units are open. Sold Out in Rooms & Inventory is what takes a room off the website.</p>
            </div>
            <Button variant="outline" icon={Plus} onClick={() => setRoom(blankRoom())}>Add room</Button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {rooms.map((item) => {
              const open = item.available != null ? Number(item.available) : Number(item.quantity) || 0;
              const rate = Number(item.weekdayRate ?? item.basePrice ?? item.price) || 0;
              const closed = Boolean(item.soldOut) || open <= 0;
              return (
              <div key={item.optionValueId || item.name} className="flex gap-3 rounded-xl border border-slate-200 p-3">
                <button type="button" onClick={() => setRoom(roomToForm(item))} className="flex min-w-0 flex-1 gap-3 text-left">
                  {item.images?.[0] ? <img src={item.images[0]} alt="" className="h-16 w-20 rounded-lg object-cover" /> : <span className="flex h-16 w-20 items-center justify-center rounded-lg bg-slate-100 text-slate-400"><BedDouble className="h-5 w-5" /></span>}
                  <span>
                    <strong className="block text-slate-900">{item.name || item.type}</strong>
                    <span className="mt-1 block text-sm text-slate-500">{item.quantity || 0} units · sleeps {item.maxOcc || 2} · ₹{rate.toLocaleString('en-IN')}</span>
                    <span className={`mt-1 block text-xs font-semibold ${closed ? 'text-rose-700' : 'text-emerald-700'}`}>{closed ? 'Not available' : `${open} open`}</span>
                  </span>
                </button>
                <button type="button" disabled={busy} onClick={() => deleteRoom(item)} className="self-start rounded-lg px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50" aria-label={`Delete ${item.name || item.type}`}>Delete</button>
              </div>
              );
            })}
            {rooms.length === 0 && <p className="text-sm text-slate-500">No rooms yet. Add the first room for this hotel.</p>}
          </div>
          {room && (
            <form onSubmit={saveRoom} className="space-y-4 rounded-xl bg-slate-50 p-4">
              <h4 className="font-bold text-slate-900">{room.isNew ? 'New room' : room.name}</h4>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Room name"><input required className={fieldClass} value={room.name} onChange={(e) => setRoom({ ...room, name: e.target.value })} /></Field>
                <Field label="Weekday rate (₹)"><input required type="number" min="1" className={fieldClass} value={room.price} onChange={(e) => setRoom({ ...room, price: e.target.value })} /></Field>
                <Field label="Weekend rate (₹)"><input required type="number" min="1" className={fieldClass} value={room.weekendRate} onChange={(e) => setRoom({ ...room, weekendRate: e.target.value })} /></Field>
                <Field label="Units available"><input required type="number" min="0" max="300" className={fieldClass} value={room.quantity} onChange={(e) => setRoom({ ...room, quantity: e.target.value })} /></Field>
                <Field label="Guests per room"><input required type="number" min="1" max="20" className={fieldClass} value={room.maxOcc} onChange={(e) => setRoom({ ...room, maxOcc: e.target.value })} /></Field>
              </div>
              <Field label="Room photo">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
                  <ImageIcon className="h-4 w-4" /> Upload room photo
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => readImage(e.target.files?.[0], (url) => setRoom({ ...room, images: [url, ...room.images.filter((item) => item !== url)] }), (message) => showToast.error(message))} />
                </label>
                {room.images[0] && <img src={room.images[0]} alt="" className="mt-2 h-32 rounded-xl object-cover" />}
              </Field>
              <div className="flex gap-2">
                <Button type="submit" disabled={busy} icon={Save}>{busy ? 'Saving…' : 'Save room'}</Button>
                <Button type="button" variant="outline" onClick={() => setRoom(null)}>Cancel</Button>
                {!room.isNew && <Button type="button" variant="danger" disabled={busy} icon={Trash2} onClick={() => deleteRoom(room)}>Delete room</Button>}
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
