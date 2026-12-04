import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BadgeCheck, Heart, Luggage, Share2, ShieldCheck, UserRound } from 'lucide-react';
import { dateLabel, money } from '../api';
import { buildInvoicePdf } from '../../utils/bookingDocument';
import { accountAPI, closeAccount, guestSession, openAccount, openAccountFile, setGuestToken, subscribeGuest } from '../accountSession';
import { usePremium } from './CRMContext';
import { Photo } from './Photo';
import { useSavedStays } from './SavedStays';
import type { Property } from './data';

type DocumentRow = { kind: string; number: string; nameOnDocument: string; status?: string };
type Traveller = { name: string; gender: string; birthday: string; relationship: string; documentKind: string; documentNumber: string };
type Profile = {
  name: string; email: string; phone: string; emailVerified: boolean; phoneVerified: boolean;
  gender: string; birthday: string; nationality: string; maritalStatus: string; address: string;
  documents: DocumentRow[]; travellers: Traveller[]; wishlist: string[];
  idProofs?: { id: string; kind: string; fileName: string; source?: string }[];
};
type InvoiceView = {
  id: string; date?: string; guestAddress?: string; items?: { desc: string; amount: number }[];
  subtotal?: number; taxRate?: number; tax?: number; discount?: number; total?: number;
  paidAmount?: number; balance?: number; gstin?: string; status?: string;
};
type Trip = {
  reference: string; property: string; guest?: string; phone?: string; email?: string;
  roomType: string; roomNumber: string; rooms: number;
  checkin: string; checkout: string; checkInTime: string; checkOutTime: string; nights: number;
  status: string; paymentStatus: string; total: number; paid: number; amountDue: number;
  refundStatus: string; changeRequest: string; createdDate?: string;
  hotelPhone?: string; hotelEmail?: string; hotelAddress?: string; hotelGstin?: string;
  invoice?: InvoiceView | null;
};

const sections = [
  { id: 'profile', title: 'My Profile', text: 'Manage your profile, traveller details, login details and password', icon: UserRound },
  { id: 'wishlist', title: 'Wishlist', text: 'Save your favorite hotels and homestays. Share with loved ones and plan your trip together.', icon: Heart },
  { id: 'trips', title: 'My Trips', text: 'Open the invoice for a booking, cancel a booking, request a change, and check refund status.', icon: Luggage }
];
const documentKinds = ['Passport', 'Aadhaar', 'PAN', 'Driving licence', 'Voter ID', 'Other'];

function sectionFrom(hash: string) {
  const id = hash.replace('#', '');
  return sections.some(item => item.id === id) ? id : 'profile';
}

function refundLine(trip: Trip) {
  if (trip.refundStatus) return `Refund status: ${trip.refundStatus}.`;
  if (trip.status === 'CANCELLED') return 'Cancelled. Nothing further is due.';
  if (trip.paymentStatus === 'PAID') return 'Paid in full. No refund is due.';
  if (trip.paymentStatus === 'PARTIAL') return `Part paid. Balance ${money(trip.amountDue)}.`;
  if (trip.paymentStatus === 'PENDING') return 'Payment is still pending.';
  return trip.paymentStatus || 'Payment recorded.';
}

function invoiceUrlFor(trip: Trip, profile: Profile) {
  const booking = {
    guest: trip.guest || profile.name || 'Guest',
    phone: trip.phone || profile.phone || '',
    email: trip.email || profile.email || '',
    hotelName: trip.property,
    roomNumber: trip.roomNumber,
    roomType: trip.roomType,
    checkIn: trip.checkin,
    checkOut: trip.checkout,
    checkInTime: trip.checkInTime,
    checkOutTime: trip.checkOutTime,
    nights: trip.nights,
    code: trip.reference,
    id: trip.reference,
    amount: trip.total,
    paidAmount: trip.paid,
    balance: trip.amountDue,
    paymentStatus: trip.paymentStatus,
    createdDate: trip.createdDate
  };
  const hotel = {
    name: trip.property,
    phone: trip.hotelPhone || '',
    email: trip.hotelEmail || '',
    address: trip.hotelAddress || '',
    gstin: trip.hotelGstin || ''
  };
  const bytes = buildInvoicePdf(booking, trip.invoice || null, hotel);
  return URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
}

export function GuestProfile() {
  const session = useSyncExternalStore(subscribeGuest, guestSession, () => null);
  const navigate = useNavigate();
  const { hash } = useLocation();
  const section = sectionFrom(hash);
  const { properties } = usePremium() as { properties: Property[] };
  const { ids, toggle } = useSavedStays();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [tripTab, setTripTab] = useState('upcoming');
  const [proofKind, setProofKind] = useState('Aadhaar');
  const [openTrip, setOpenTrip] = useState('');
  const [invoiceUrl, setInvoiceUrl] = useState('');
  const [modifyTrip, setModifyTrip] = useState('');
  const [changeNote, setChangeNote] = useState('');

  function replaceInvoice(next: string) {
    setInvoiceUrl(current => {
      if (current && current !== next) URL.revokeObjectURL(current);
      return next;
    });
  }

  useEffect(() => {
    if (!session) {
      openAccount('signin');
      navigate('/', { replace: true });
    }
  }, [session, navigate]);

  useEffect(() => {
    if (!session) return;
    let gone = false;
    accountAPI('/profile').then(result => { if (!gone) setProfile(result.profile); }).catch((reason: any) => { if (!gone) setError(reason.message); });
    accountAPI('/bookings').then(result => { if (!gone) setTrips(result.bookings || []); }).catch(() => { if (!gone) setTrips([]); });
    return () => { gone = true; };
  }, [session]);

  if (!session || !profile) {
    return <section className="section page guest-profile"><div id={section}><p>{error || 'Opening your profile…'}</p></div></section>;
  }

  const saved = properties.filter(property => ids.includes(property.id));
  const grouped = {
    upcoming: (trips || []).filter(trip => trip.status === 'EXPECTED' || trip.status === 'CHECKED IN'),
    completed: (trips || []).filter(trip => trip.status === 'CHECKED OUT'),
    cancelled: (trips || []).filter(trip => trip.status === 'CANCELLED' || trip.status === 'NO SHOW')
  };

  function update(partial: Partial<Profile>) {
    setProfile(current => current ? { ...current, ...partial } : current);
  }

  function fileData(file: File) {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  async function uploadProof(file: File) {
    setBusy('proof');
    setError('');
    setNotice('');
    try {
      if (file.size > 4 * 1024 * 1024) throw new Error('The ID file must be under 4 MB.');
      const name = file.name.toLowerCase();
      const mime = file.type || (name.endsWith('.png') ? 'image/png' : name.endsWith('.webp') ? 'image/webp' : name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
      const result = await accountAPI('/documents', { kind: proofKind, fileName: file.name, mime, data: await fileData(file) });
      setProfile(current => current ? { ...current, idProofs: result.proofs } : current);
      setNotice('Your ID proof is saved. The hotel can use it when you arrive.');
    } catch (reason: any) {
      setError(reason.message);
    } finally {
      setBusy('');
    }
  }

  async function removeProof(id: string) {
    setBusy('proof');
    setError('');
    try {
      const result = await accountAPI(`/documents/${id}`, undefined, 'DELETE');
      setProfile(current => current ? { ...current, idProofs: result.proofs } : current);
    } catch (reason: any) {
      setError(reason.message);
    } finally {
      setBusy('');
    }
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    setBusy('profile');
    setError('');
    setNotice('');
    try {
      const result = await accountAPI('/profile', {
        name: profile.name, gender: profile.gender, birthday: profile.birthday, nationality: profile.nationality,
        maritalStatus: profile.maritalStatus, address: profile.address, documents: (profile.documents || []), travellers: (profile.travellers || [])
      }, 'PUT');
      setProfile(result.profile);
      if (result.token) setGuestToken(result.token);
      setNotice('Your profile is saved.');
    } catch (reason: any) {
      setError(reason.message);
    } finally {
      setBusy('');
    }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy('password');
    setError('');
    setNotice('');
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await accountAPI('/password', { current: fields.current, next: fields.next });
      event.currentTarget.reset();
      setNotice('Your password is updated.');
    } catch (reason: any) {
      setError(reason.message);
    } finally {
      setBusy('');
    }
  }

  async function shareWishlist() {
    const text = saved.map(property => `${property.name} — ${window.location.origin}/stays/${property.id}`).join('\n');
    const message = text || 'My BookStayo wishlist is still empty.';
    if (navigator.share) {
      try { await navigator.share({ title: 'BookStayo wishlist', text: message }); return; } catch { /* The guest closed the share sheet. */ }
    }
    try { await navigator.clipboard.writeText(message); setNotice('Wishlist copied. Send it to the people you are travelling with.'); } catch { setError('The wishlist could not be copied from this browser.'); }
  }

  async function cancelTrip(reference: string) {
    setBusy(reference);
    setError('');
    try {
      const result = await accountAPI(`/bookings/${reference}/cancel`, {});
      setTrips(current => (current || []).map(trip => trip.reference === reference ? result.booking : trip));
      setTripTab('cancelled');
      setNotice('The booking is cancelled. A paid stay shows the refund as requested until the hotel confirms it.');
    } catch (reason: any) {
      setError(reason.message);
    } finally {
      setBusy('');
    }
  }

  async function sendChange(reference: string) {
    setBusy(reference);
    setError('');
    try {
      const result = await accountAPI(`/bookings/${reference}/change`, { note: changeNote });
      setTrips(current => (current || []).map(trip => trip.reference === reference ? result.booking : trip));
      setNotice('Your change request is with the property.');
    } catch (reason: any) {
      setError(reason.message);
    } finally {
      setBusy('');
    }
  }

  return (
    <section className="section page guest-profile">
      <div className="profile-layout">
        <aside className="profile-menu">
          <p>You are viewing your personal profile</p>
          <strong>{profile.email || profile.phone}</strong>
          <nav>
            {sections.map(item => (
              <button key={item.id} type="button" className={section === item.id ? 'selected' : ''} onClick={() => navigate(`/account#${item.id}`)}>
                <item.icon size={22} />
                <span><b>{item.title}</b><small>{item.text}</small></span>
              </button>
            ))}
          </nav>
          <button className="text-link" type="button" onClick={() => { setGuestToken(''); closeAccount(); navigate('/'); }}>Sign out</button>
        </aside>
        <div className="profile-main">
          {error && <p className="signin-alert" role="alert">{error}</p>}
          {notice && <p className="profile-notice" role="status">{notice}</p>}
          {section === 'profile' && (
            <div className="profile-stack" id="profile">
            <form className="profile-stack" onSubmit={saveProfile}>
              <article>
                <h1>My Profile</h1>
                <p>These details travel with your bookings. Email and phone show Verified after the sign-in code is confirmed. An identity document you add is kept on file. BookStayo does not mark that document verified.</p>
                <div className="profile-grid">
                  <label>Full name<input value={profile.name} onChange={event => update({ name: event.target.value })} required minLength={2} /></label>
                  <label>Gender<select value={profile.gender} onChange={event => update({ gender: event.target.value })}><option value="">Select</option><option>Male</option><option>Female</option><option>Other</option></select></label>
                  <label>Birthday<input type="date" value={profile.birthday} onChange={event => update({ birthday: event.target.value })} /></label>
                  <label>Nationality<input value={profile.nationality} onChange={event => update({ nationality: event.target.value })} placeholder="India" /></label>
                  <label>Marital status<select value={profile.maritalStatus} onChange={event => update({ maritalStatus: event.target.value })}><option value="">Select</option><option>Single</option><option>Married</option></select></label>
                  <label className="profile-wide">Address<textarea value={profile.address} onChange={event => update({ address: event.target.value })} rows={2} /></label>
                </div>
              </article>
              <article>
                <h2>Login details</h2>
                <div className="profile-contact">
                  <span>Email <b>{profile.email || 'Not added'}</b> {profile.emailVerified && <em><BadgeCheck size={14} /> Verified</em>}</span>
                  <span>Phone <b>{profile.phone || 'Not added'}</b> {profile.phoneVerified && <em><BadgeCheck size={14} /> Verified</em>}</span>
                </div>
              </article>
              <article>
                <h2>Traveller details</h2>
                {(profile.travellers || []).map((traveller, index) => (
                  <div className="profile-grid" key={index}>
                    <label>Name<input value={traveller.name} onChange={event => update({ travellers: (profile.travellers || []).map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item) })} /></label>
                    <label>Relationship<input value={traveller.relationship} onChange={event => update({ travellers: (profile.travellers || []).map((item, itemIndex) => itemIndex === index ? { ...item, relationship: event.target.value } : item) })} /></label>
                    <label>Gender<select value={traveller.gender} onChange={event => update({ travellers: (profile.travellers || []).map((item, itemIndex) => itemIndex === index ? { ...item, gender: event.target.value } : item) })}><option value="">Select</option><option>Male</option><option>Female</option><option>Other</option></select></label>
                    <label>Birthday<input type="date" value={traveller.birthday} onChange={event => update({ travellers: (profile.travellers || []).map((item, itemIndex) => itemIndex === index ? { ...item, birthday: event.target.value } : item) })} /></label>
                    <button className="text-link" type="button" onClick={() => update({ travellers: (profile.travellers || []).filter((_, itemIndex) => itemIndex !== index) })}>Remove traveller</button>
                  </div>
                ))}
                <button className="text-link" type="button" onClick={() => update({ travellers: [...(profile.travellers || []), { name: '', gender: '', birthday: '', relationship: '', documentKind: '', documentNumber: '' }] })}>Add a traveller</button>
              </article>
              <article>
                <h2>Documents</h2>
                {(profile.documents || []).map((document, index) => (
                  <div className="profile-grid" key={index}>
                    <label>Document<select value={document.kind} onChange={event => update({ documents: (profile.documents || []).map((item, itemIndex) => itemIndex === index ? { ...item, kind: event.target.value } : item) })}>{documentKinds.map(kind => <option key={kind}>{kind}</option>)}</select></label>
                    <label>Number<input value={document.number} onChange={event => update({ documents: (profile.documents || []).map((item, itemIndex) => itemIndex === index ? { ...item, number: event.target.value } : item) })} /></label>
                    <label>Name on document<input value={document.nameOnDocument} onChange={event => update({ documents: (profile.documents || []).map((item, itemIndex) => itemIndex === index ? { ...item, nameOnDocument: event.target.value } : item) })} /></label>
                    <span className="profile-file"><ShieldCheck size={16} /> {document.status || 'On file'}</span>
                    <button className="text-link" type="button" onClick={() => update({ documents: (profile.documents || []).filter((_, itemIndex) => itemIndex !== index) })}>Remove document</button>
                  </div>
                ))}
                <button className="text-link" type="button" onClick={() => update({ documents: [...(profile.documents || []), { kind: 'Passport', number: '', nameOnDocument: profile.name, status: 'On file' }] })}>Add a document</button>
                <div className="profile-grid">
                  <label>ID file<select value={proofKind} onChange={event => setProofKind(event.target.value)}>{documentKinds.map(kind => <option key={kind}>{kind}</option>)}</select></label>
                  <label>Photo or PDF<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={busy === 'proof'} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) uploadProof(file); }} /></label>
                </div>
                <p>Upload Aadhaar, PAN, or another ID. A file on your profile is the ID the hotel uses at arrival.</p>
                {(profile.idProofs || []).map(proof => (
                  <p key={proof.id}>
                    <button className="text-link" type="button" onClick={() => openAccountFile(`/documents/${proof.id}`)}>{proof.kind} · {proof.fileName}</button>
                    {proof.source !== 'hotel' && <button className="text-link" type="button" onClick={() => removeProof(proof.id)}>Remove</button>}
                  </p>
                ))}
              </article>
              <button className="button" disabled={busy === 'profile'}>{busy === 'profile' ? 'Saving…' : 'Save profile'}</button>
            </form>
            <article>
                <h2>Password</h2>
                <form className="profile-grid" onSubmit={savePassword}>
                  <label>Current password<input name="current" type="password" autoComplete="current-password" placeholder="Leave blank if you sign in with a code" /></label>
                  <label>New password<input name="next" type="password" required minLength={8} autoComplete="new-password" /></label>
                  <button className="button" disabled={busy === 'password'}>{busy === 'password' ? 'Saving…' : 'Update password'}</button>
                </form>
            </article>
            </div>
          )}
          {section === 'wishlist' && (
            <div className="profile-stack" id="wishlist">
              <article>
                <h1>Wishlist</h1>
                <p>Stays you have saved. Share the list when you are planning together. Saving a stay does not reserve the room.</p>
                <button className="button" type="button" onClick={shareWishlist}><Share2 size={16} /> Share wishlist</button>
              </article>
              {saved.length === 0 && <article><p>No saved stays yet. Tap the heart on a hotel to keep it here.</p><Link className="button" to="/stays">Find a stay</Link></article>}
              <div className="profile-wishlist">
                {saved.map(property => (
                  <article key={property.id}>
                    <Photo src={property.image} alt="" />
                    <div>
                      <h2>{property.name}</h2>
                      <p>{property.destination}</p>
                      <Link to={`/stays/${property.id}`}>View stay</Link>
                      <button className="text-link" type="button" onClick={() => toggle(property.id)}>Remove</button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
          {section === 'trips' && (
            <div className="profile-stack" id="trips">
              <article>
                <h1>My Trips</h1>
                <div className="profile-tabs">
                  {(['upcoming', 'completed', 'cancelled'] as const).map(tab => (
                    <button key={tab} type="button" className={tripTab === tab ? 'selected' : ''} onClick={() => setTripTab(tab)}>{tab} ({grouped[tab].length})</button>
                  ))}
                </div>
              </article>
              {trips === null && <p>Looking up your trips…</p>}
              {trips && grouped[tripTab as keyof typeof grouped].length === 0 && <article><p>Nothing in {tripTab} yet.</p></article>}
              {grouped[tripTab as keyof typeof grouped].map(trip => (
                <article key={trip.reference} className="profile-trip">
                  <div>
                    <h2>{trip.property}</h2>
                    <p>{trip.roomNumber ? `${trip.roomNumber} · ` : ''}{trip.roomType}</p>
                    <p>{dateLabel(trip.checkin)} {trip.checkInTime} → {dateLabel(trip.checkout)} {trip.checkOutTime} · {trip.nights}N</p>
                    <p><b>{money(trip.total)}</b> · {trip.status} · {trip.paymentStatus}</p>
                    <p>{trip.reference}</p>
                  </div>
                  <div className="profile-trip-actions">
                    <button type="button" className={openTrip === trip.reference ? 'selected' : ''} onClick={() => {
                      if (openTrip === trip.reference) { setOpenTrip(''); replaceInvoice(''); return; }
                      replaceInvoice(invoiceUrlFor(trip, profile));
                      setOpenTrip(trip.reference);
                    }}>Booking details</button>
                    {trip.status === 'EXPECTED' && <button type="button" onClick={() => cancelTrip(trip.reference)} disabled={busy === trip.reference}>Cancel booking</button>}
                    {trip.status === 'EXPECTED' && <button type="button" className={modifyTrip === trip.reference ? 'selected' : ''} onClick={() => setModifyTrip(modifyTrip === trip.reference ? '' : trip.reference)}>Modify booking</button>}
                    <span>{refundLine(trip)}</span>
                  </div>
                  {openTrip === trip.reference && invoiceUrl && (
                    <iframe className="profile-invoice" title={`Invoice ${trip.reference}`} src={invoiceUrl} />
                  )}
                  {modifyTrip === trip.reference && (
                    <div className="profile-trip-detail">
                      {trip.changeRequest && <p>Change requested: {trip.changeRequest}</p>}
                      <label>What should change?
                        <textarea value={changeNote} onChange={event => setChangeNote(event.target.value)} rows={3} placeholder="New dates, guests, or a note for the property" />
                      </label>
                      <button className="button" type="button" onClick={() => sendChange(trip.reference)} disabled={busy === trip.reference}>Send change request</button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
