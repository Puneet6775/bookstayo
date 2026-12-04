import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Phone, Send, X } from 'lucide-react';
import { money, nextDay, publicAPI, today } from '../api';
import { payForStay } from '../payStay';
import { usePremium } from './CRMContext';

type Stay = { slug: string; name: string; destination: string; nightly: number; nightlyMax?: number; roomName: string; roomTypeId: number; available: number };
type Memory = { destination?: string | null; stay?: string | null; min?: number | null; max?: number | null; adults?: number | null; children?: number | null };
type Draft = Stay & { checkin: string; checkout: string; adults: number; children: number };

function GuideFace({ live = false }: { live?: boolean }) {
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const apple = typeof navigator !== 'undefined' && ((/safari/i.test(navigator.userAgent) && !/chrome|chromium|crios|edg|android/i.test(navigator.userAgent)) || /iPad|iPhone|iPod/.test(navigator.userAgent));
  const [mode, setMode] = useState<'still' | 'gif' | 'webm'>(!live || reduce ? 'still' : apple ? 'gif' : 'webm');
  if (mode !== 'webm') return <img className="koa-face" src={mode === 'gif' ? '/media/koa.gif' : '/media/koa.png'} alt="" />;
  return (
    <video className="koa-face koa-live" autoPlay muted loop playsInline poster="/media/koa.png" onError={() => setMode('gif')}>
      <source src="/media/koa.webm" type="video/webm" />
    </video>
  );
}

export function AssistDock() {
  const { site, values } = usePremium();
  const digits = String(site.phone || '').replace(/\D/g, '');
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(() => {
    try { return sessionStorage.getItem('koa-hidden') === '1'; } catch { return false; }
  });
  const [greet, setGreet] = useState(true);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [memory, setMemory] = useState<Memory>({});
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [messages, setMessages] = useState<{ role: 'koa' | 'you'; text: string; stays?: Stay[] }[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [note, setNote] = useState('');
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' }); }, [messages, draft, busy]);

  async function ask(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setOpen(true);
    setGreet(false);
    setInput('');
    setNote('');
    setMessages(current => [...current, { role: 'you', text: message }]);
    setBusy(true);
    try {
      const result = await publicAPI('/concierge', { message, memory, checkin: values.checkin, checkout: values.checkout });
      setMemory(result.memory || {});
      setSuggestions(result.suggestions || []);
      setMessages(current => [...current, { role: 'koa', text: result.reply, stays: result.stays || [] }]);
    } catch (error: any) {
      setMessages(current => [...current, { role: 'koa', text: error.message || 'I couldn’t check the stays just now.' }]);
    } finally {
      setBusy(false);
    }
  }

  async function book(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setBusy(true);
    setNote('');
    const body = { slug: draft.slug, roomTypeId: draft.roomTypeId, checkin: fields.checkin, checkout: fields.checkout, rooms: 1, adults: Number(fields.adults), children: Number(fields.children || 0) };
    let order: any = null;
    try {
      const quote = await publicAPI('/quote', body);
      order = await publicAPI('/payments', { ...body, ...fields, acceptedTotal: quote.total, acceptPolicies: true, requestKey: crypto.randomUUID() });
      const saved = await payForStay(order);
      setDraft(null);
      setMessages(current => [...current, { role: 'koa', text: `You’re booked at ${saved.property}. Reference ${saved.reference}. The confirmation goes to ${fields.email}.` }]);
    } catch (error: any) {
      if (error?.dismissed && order?.reference) {
        try { await publicAPI('/payments/cancel', { reference: order.reference, email: fields.email }); } catch { /* The hold expires on its own. */ }
      }
      setNote(error.message || 'The booking didn’t go through.');
    } finally {
      setBusy(false);
    }
  }

  function hideGuide() {
    setOpen(false);
    setGreet(false);
    setHidden(true);
    try { sessionStorage.setItem('koa-hidden', '1'); } catch { /* Private browsing can block storage. */ }
  }

  return (
    <div className="contact-float">
      {digits && <a className="contact-float-call" href={`tel:+${digits}`} aria-label={`Call ${site.phone}`}><Phone size={22} /></a>}
      {digits && <a className="contact-float-whatsapp" href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${site.phone}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.96L0 24l6.3-1.65a11.86 11.86 0 0 0 5.76 1.47h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.44Zm-8.45 17.67h-.01a9.86 9.86 0 0 1-5.02-1.38l-.36-.21-3.74.98 1-3.64-.24-.37a9.84 9.84 0 0 1-1.51-5.26c0-5.45 4.43-9.88 9.88-9.88 2.64 0 5.12 1.03 6.98 2.9a9.82 9.82 0 0 1 2.89 6.98c0 5.45-4.43 9.88-9.87 9.88Zm5.41-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.04-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.5 0 1.47 1.07 2.89 1.22 3.09.15.2 2.11 3.22 5.11 4.52.71.31 1.27.49 1.7.63.71.23 1.36.2 1.87.12.58-.08 1.76-.72 2.01-1.42.25-.69.25-1.28.17-1.41-.07-.12-.27-.2-.57-.35Z" /></svg></a>}
      {!hidden && <div className="koa-slot">
        {greet && !open && <button className="koa-greet" onClick={() => { setOpen(true); setGreet(false); }}>Do you need any assistance ?</button>}
        <div className="koa-launcher-wrap">
          <button type="button" className="koa-dismiss" aria-label="Hide Koa" onClick={hideGuide}><X size={12} /></button>
          <button className="koa-launcher" aria-expanded={open} aria-controls="koa-panel" onClick={() => { setOpen(value => !value); setGreet(false); }}>
            <GuideFace live />
            <span className="sr-only">Open Koa, the stay guide</span>
          </button>
        </div>
        {open && <section id="koa-panel" className="koa-panel" role="dialog" aria-label="Koa, BookStayo guide">
          <header>
            <GuideFace />
            <div><strong>Koa</strong><small>Ask me about BookStayo</small></div>
            <button aria-label="Hide Koa" onClick={hideGuide}><X size={18} /></button>
          </header>
          <div className="koa-log" ref={scroller}>
            <p className="koa-line koa-them">How may I help you?</p>
            {messages.map((entry, index) => <div key={index} className={entry.role === 'you' ? 'koa-line koa-you' : 'koa-line koa-them'}>
              <p>{entry.text}</p>
              {!!entry.stays?.length && <div className="koa-stays">{entry.stays.map(stay => <article key={`${stay.slug}-${stay.roomTypeId}`}>
                <div><strong>{stay.name}</strong><small>{stay.destination} · {stay.roomName}</small><b>{stay.nightlyMax && stay.nightlyMax > stay.nightly ? `${money(stay.nightly)}–${money(stay.nightlyMax)}` : money(stay.nightly)} / night</b></div>
                <div>
                  <Link to={`/stays/${stay.slug}`}>View</Link>
                  <button type="button" onClick={() => setDraft({ ...stay, checkin: today(), checkout: nextDay(), adults: memory.adults || 2, children: memory.children || 0 })}>Book</button>
                </div>
              </article>)}</div>}
            </div>)}
            {busy && <p className="koa-line koa-them">Looking through the stays…</p>}
            {draft && <form className="koa-book" onSubmit={book}>
              <strong>Book {draft.name}</strong>
              <small>{draft.roomName} · {money(draft.nightly)} / night</small>
              <label>Check-in<input name="checkin" type="date" required defaultValue={draft.checkin} min={today()} /></label>
              <label>Check-out<input name="checkout" type="date" required defaultValue={draft.checkout} /></label>
              <label>Adults<input name="adults" type="number" min={1} max={12} required defaultValue={draft.adults} /></label>
              <label>Children<input name="children" type="number" min={0} max={8} defaultValue={draft.children} /></label>
              <label>Full name<input name="name" required maxLength={150} autoComplete="name" /></label>
              <label>Email<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
              <label>Phone<input name="phone" type="tel" required minLength={7} maxLength={25} autoComplete="tel" /></label>
              <label>Address<textarea name="address" required minLength={5} maxLength={500} rows={2} /></label>
              <label className="koa-terms"><input name="accept" type="checkbox" required /> I accept the property terms before paying.</label>
              {note && <p role="alert">{note}</p>}
              <button className="button" disabled={busy}>Pay and book</button>
            </form>}
          </div>
          {!!suggestions.length && <div className="koa-suggestions">{suggestions.map(item => <button key={item} type="button" onClick={() => ask(item)}>{item}</button>)}</div>}
          <form className="koa-compose" onSubmit={event => { event.preventDefault(); ask(input); }}>
            <input value={input} onChange={event => setInput(event.target.value)} maxLength={500} placeholder="Ask about a stay, a place, or a booking" aria-label="Message Koa" />
            <button aria-label="Send" disabled={busy || !input.trim()}><Send size={16} /></button>
          </form>
        </section>}
      </div>}
    </div>
  );
}
