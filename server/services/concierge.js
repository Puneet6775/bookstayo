import { matchesPlace, normalizePlace } from '../../shared/catalogue.mjs';

const money = value => `₹${Math.round(value).toLocaleString('en-IN')}`;
const diningAmenity = value => /restaurant|caf|bar|dining/i.test(String(value || ''));
const blank = value => !String(value || '').trim();

export function cleanMemory(input = {}) {
  const count = (value, min, max) => {
    const number = Number(value);
    return Number.isInteger(number) && number >= min && number <= max ? number : null;
  };
  const amount = value => {
    if (value == null || value === '') return null;
    const number = Number(String(value).replace(/,/g, ''));
    return Number.isFinite(number) && number > 0 && number <= 10000000 ? number : null;
  };
  const text = (value, max) => {
    const clean = String(value || '').trim().slice(0, max);
    return clean || null;
  };
  return {
    destination: text(input.destination, 80),
    stay: text(input.stay, 120),
    min: amount(input.min),
    max: amount(input.max),
    adults: count(input.adults, 1, 12),
    children: count(input.children, 0, 8)
  };
}

function mentioned(text, names) {
  const norm = normalizePlace(text);
  if (!norm) return null;
  return names
    .map(name => ({ name, key: normalizePlace(name) }))
    .filter(item => item.key && (norm.includes(item.key) || (item.key.includes(norm) && norm.length > 3)))
    .sort((a, b) => b.key.length - a.key.length)[0]?.name || null;
}

function readIntent(message, memory, places, hotels) {
  const text = String(message || '');
  const lower = text.toLowerCase();
  const next = cleanMemory(memory);
  const place = mentioned(text, places);
  const stay = hotels.find(hotel => {
    const key = normalizePlace(hotel.name);
    return key.length > 3 && normalizePlace(text).includes(key);
  });
  if (place) next.destination = place;
  if (stay) {
    next.stay = stay.name;
    if (!next.destination) next.destination = stay.destination;
  }
  const range = lower.match(/(?:₹|rs\.?|inr)?\s*(\d[\d,]{2,})\s*(?:-|to|and)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]{2,})/);
  const under = lower.match(/(?:under|below|less than|upto|up to|within|max(?:imum)?)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]{2,})/);
  const around = lower.match(/(?:around|about|near|budget(?: of)?)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]{2,})/);
  if (range) {
    next.min = Number(range[1].replace(/,/g, ''));
    next.max = Number(range[2].replace(/,/g, ''));
    if (next.min > next.max) [next.min, next.max] = [next.max, next.min];
  } else if (under) next.max = Number(under[1].replace(/,/g, ''));
  else if (around) next.max = Number(around[1].replace(/,/g, ''));
  const party = lower.match(/(?:we are|we're|party of|group of|for)\s+(\d{1,2})|(\d{1,2})\s*(?:people|guests|adults|persons|pax|of us)/);
  const children = lower.match(/(\d{1,2})\s*child/);
  const adults = party ? Number(party[1] || party[2]) : null;
  if (adults >= 1 && adults <= 12) next.adults = adults;
  if (children) {
    const count = Number(children[1]);
    if (count >= 0 && count <= 8) next.children = count;
  }
  return {
    memory: next,
    dining: /restaurant|dining|cafe|café|food|eat|meal|\bbar\b/.test(lower),
    deal: /deal|cheap|budget|affordable|lowest|best price/.test(lower),
    contact: /phone|whatsapp|email|contact|call us|\boffice\b|address/.test(lower),
    trip: /\btrip\b|itinerary|\bpackage\b/.test(lower),
    policy: /cancel|policy|check-?in|check-?out|\btax\b/.test(lower),
    book: /\bbook\b|reserve|pay for/.test(lower),
    about: /who are you|what is bookstayo|about bookstayo|about you/.test(lower),
    pay: /when do i pay|how (do i|to) pay|payment|razorpay/.test(lower),
    how: /how (do i|to|can i) book/.test(lower),
    find: /find my booking|my booking|reservation reference|where is my booking/.test(lower),
    places: /which place|destinations|where can i (go|stay)|places do you/.test(lower),
    browse: /stay|hotel|villa|resort|property|show me|list|available|\bprice\b/.test(lower) || next.max != null || next.min != null
  };
}

function roomFits(room, memory) {
  const guests = (memory.adults || 0) + (memory.children || 0);
  if (!(room.nightly > 0) || !(room.available > 0)) return false;
  if (memory.max != null && room.nightly > memory.max) return false;
  if (memory.min != null && room.nightly < memory.min) return false;
  if (guests && room.maxOcc && room.maxOcc < guests) return false;
  return true;
}

function cardFor(hotel, memory) {
  const rooms = hotel.roomTypes.filter(room => roomFits(room, memory)).sort((a, b) => a.nightly - b.nightly);
  const room = rooms[0];
  if (!room) return null;
  return {
    slug: hotel.slug,
    name: hotel.name,
    destination: hotel.destination,
    nightly: room.nightly,
    nightlyMax: rooms[rooms.length - 1].nightly,
    roomName: room.name,
    roomTypeId: room.id,
    available: room.available,
    dining: hotel.amenities.some(diningAmenity),
    checkInTime: hotel.checkInTime,
    checkOutTime: hotel.checkOutTime
  };
}

function pricedRange(hotels, availableOnly = false) {
  const values = hotels.flatMap(hotel => hotel.roomTypes.filter(room => room.nightly > 0 && (!availableOnly || room.available > 0)).map(room => room.nightly));
  if (!values.length) return null;
  return { min: Math.min(...values), max: Math.max(...values) };
}

const greeting = message => /^(hi|hello|hey|hii+|heya|howdy|namaste|yo|hola|good\s+(morning|afternoon|evening)|how are you)[.!?\s]*$/i.test(String(message || '').trim());

function propertyFacts(hotel, dates) {
  const amenities = (hotel.amenities || []).filter(Boolean).slice(0, 8);
  const open = pricedRange([hotel], true);
  const published = pricedRange([hotel], false);
  const lines = [`${hotel.name}${hotel.destination ? ` is in ${hotel.destination}` : ''}.`];
  if (hotel.description) lines.push(String(hotel.description).trim());
  if (amenities.length) lines.push(`It lists ${amenities.join(', ')}.`);
  if (hotel.checkInTime || hotel.checkOutTime) lines.push(`Check-in is ${hotel.checkInTime || 'on the property page'} and check-out is ${hotel.checkOutTime || 'on the property page'}.`);
  if (open) lines.push(`Open rooms run from ${money(open.min)} to ${money(open.max)} a night${/^\d{4}-\d{2}-\d{2}$/.test(dates.checkin || '') ? ` on ${dates.checkin}` : ''}.`);
  else if (published) lines.push(`Published rates run from ${money(published.min)} to ${money(published.max)} a night, and nothing is open on these dates.`);
  else lines.push('I don’t have a nightly rate for it on these dates.');
  return lines.join(' ');
}

export function composeConcierge({ message, memory, hotels = [], trips = [], site = {}, dates = {} }) {
  if (greeting(message)) {
    return { reply: 'How may I help you?', stays: [], memory: cleanMemory({}), suggestions: [] };
  }
  const places = [...new Set(hotels.map(hotel => hotel.destination).filter(Boolean))];
  const intent = readIntent(message, memory, places, hotels);
  const remembered = intent.memory;
  const inPlace = hotel => blank(remembered.destination) || matchesPlace({ destination: hotel.destination, city: hotel.destination, name: hotel.name, address: hotel.destination }, remembered.destination);
  const named = remembered.stay ? hotels.find(hotel => hotel.name === remembered.stay) : null;
  let pool = named ? [named] : hotels.filter(inPlace);
  if (intent.dining) {
    const withDining = pool.filter(hotel => hotel.amenities.some(diningAmenity));
    if (withDining.length) pool = withDining;
  }
  const cards = pool.map(hotel => cardFor(hotel, remembered)).filter(Boolean);
  cards.sort((a, b) => a.nightly - b.nightly);
  const shown = cards.slice(0, 4);
  const guests = remembered.adults ? `${remembered.adults} ${remembered.adults === 1 ? 'adult' : 'adults'}${remembered.children ? ` and ${remembered.children} ${remembered.children === 1 ? 'child' : 'children'}` : ''}` : '';
  const budget = remembered.max != null ? `${remembered.min ? `${money(remembered.min)} to ` : 'under '}${money(remembered.max)}` : '';
  const placeName = remembered.destination || 'BookStayo';
  const night = /^\d{4}-\d{2}-\d{2}$/.test(dates.checkin || '') ? ` Prices are for ${dates.checkin}.` : '';
  const askedForOptions = intent.dining || intent.deal || intent.book || intent.browse || remembered.max != null || remembered.min != null;
  let reply = '';
  let stays = [];
  if (intent.about && !intent.dining && !intent.book && !named) {
    reply = `${site.about || 'BookStayo lists boutique stays you can book on this website.'} Call ${site.phone || 'the number in the header'} if you want a person.`;
  } else if ((intent.pay || intent.how) && !intent.dining) {
    reply = 'You pay when you book. I take your name, address, email and phone, then open Razorpay for the quoted total. The confirmation is emailed to you.';
  } else if (intent.find) {
    reply = 'Open Find your booking and enter the reservation reference plus the email you used at checkout.';
  } else if (intent.contact && !intent.dining && !intent.book) {
    reply = `You can call ${site.phone || 'the number in the header'} or email ${site.email || 'the team'}${site.address ? `. The office is ${site.address}` : ''}.`;
  } else if (intent.places && !intent.dining) {
    reply = `I can look in ${places.slice(0, 12).join(', ') || 'the stays published on this site'}. Tell me one place or a property name.`;
  } else if (intent.trip && !intent.dining && !remembered.destination) {
    const list = trips.slice(0, 3).map(trip => `${trip.title}${trip.destination ? ` in ${trip.destination}` : ''}${trip.price ? ` from ${money(trip.price)}` : ''}`).join('; ');
    reply = list ? `The planned trips on the site are ${list}.` : 'There are no published trips at the moment. I can still find a stay.';
  } else if (named && intent.policy) {
    reply = `${named.name} lists check-in at ${named.checkInTime || 'the time on its page'} and check-out at ${named.checkOutTime || 'the time on its page'}. The property page has the house rules before you pay.`;
  } else if (named && !askedForOptions) {
    reply = propertyFacts(named, dates);
  } else if (askedForOptions && !remembered.destination && !named) {
    reply = `Tell me the place or the property, and I’ll answer from what’s on the site. I cover ${places.slice(0, 6).join(', ') || 'the published stays'}.`;
  } else if (remembered.destination && !places.some(place => matchesPlace({ destination: place, city: place, name: place, address: place }, remembered.destination)) && !named) {
    reply = `I don’t have stays listed for ${remembered.destination}. I can look through ${places.slice(0, 6).join(', ')}.`;
  } else if (askedForOptions && !shown.length && remembered.destination) {
    const open = pricedRange(hotels.filter(inPlace), true);
    const published = pricedRange(hotels.filter(inPlace), false);
    reply = open
      ? `Nothing in ${placeName} is available ${budget ? `for ${budget} a night` : 'on these dates'}${guests ? ` for ${guests}` : ''}. Open rooms there run from ${money(open.min)} to ${money(open.max)} a night.`
      : published
        ? `Nothing in ${placeName} is available on these dates. Published rates there run from ${money(published.min)} to ${money(published.max)} a night.`
        : `I don’t have a nightly rate for ${placeName} yet. I can show another place, or you can call ${site.phone || 'the team'}.`;
  } else if (askedForOptions && shown.length) {
    const diningNote = intent.dining
      ? `BookStayo books the stay, and these ${placeName} houses list dining. `
      : '';
    const dealNote = intent.deal || budget ? 'These are the better-priced rooms I can book. ' : '';
    const low = Math.min(...cards.map(card => card.nightly));
    const high = Math.max(...cards.map(card => card.nightlyMax || card.nightly));
    const band = high > low ? ` Rooms in this list run from ${money(low)} to ${money(high)} a night.` : '';
    const who = [budget && `${budget} a night`, guests].filter(Boolean).join(' for ');
    const headline = shown.length === 1
      ? `${shown[0].name} is available from ${money(shown[0].nightly)} a night.`
      : `${who ? 'here' : 'Here'} are ${shown.length} stays.`;
    const extra = cards.length > shown.length ? ` ${cards.length - shown.length} more match if you want them.` : '';
    const closed = intent.dining ? pool.filter(hotel => !cards.some(card => card.slug === hotel.slug)).map(hotel => hotel.name) : [];
    const head = closed.slice(0, 3);
    const label = head.length < 2 ? head[0] || '' : `${head.slice(0, -1).join(', ')} and ${head[head.length - 1]}`;
    const closedNote = closed.length ? ` ${label}${closed.length > head.length ? `, plus ${closed.length - head.length} more,` : ''} also list dining, with no open room on these dates.` : '';
    reply = `${diningNote}${dealNote}${who ? `For ${who} in ${placeName}, ` : ''}${headline}${band}${extra}${closedNote}${night}`;
    if (remembered.max == null || !remembered.adults) reply += ' What price range are you looking for, and how many people are travelling?';
    else reply += ' Choose Book on a stay and I’ll take the guest details for payment.';
    stays = shown;
  } else if (remembered.destination) {
    reply = `${placeName} is on BookStayo. Ask me about a property there, the prices, or which stays list dining.`;
  } else {
    reply = 'How may I help you? Ask me about a property, a destination, prices, dining at a stay, or a booking.';
  }
  const suggestions = stays.length
    ? [remembered.max == null ? 'Under ₹5,000' : 'How do I book?', remembered.adults ? null : 'For 2 people'].filter(Boolean)
    : [];
  return { reply, stays, memory: remembered, suggestions };
}
