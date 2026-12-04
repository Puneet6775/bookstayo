import { useEffect, useLayoutEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { Compass, Eye, EyeOff, Lock, Mail, Phone, ShieldCheck, Ticket, UserRound, X } from 'lucide-react';
import { dateLabel, money } from '../api';
import { accountAPI, accountModal, closeAccount, guestSession, openAccount, setGuestToken, subscribeAccount, subscribeGuest } from '../accountSession';
import { Photo } from './Photo';

const VERIFY_KEY = 'bookstayo-verify';

type View = 'signin' | 'register' | 'verify' | 'bookings';
type VerifyNote = { userId: string; channel: 'email' | 'phone'; delivered: boolean; devCode?: string; testMode?: boolean };
type Booking = { reference: string; property: string; roomType: string; checkin: string; checkout: string; status: string; paymentStatus: string; total: number; amountDue: number };

function saveVerify(note: VerifyNote) {
  sessionStorage.setItem(VERIFY_KEY, JSON.stringify(note));
}
function readVerify(): VerifyNote | null {
  try { return JSON.parse(sessionStorage.getItem(VERIFY_KEY) || 'null'); } catch { return null; }
}

function Panel({ icon, eyebrow, title, text, children, compact = false }: { icon: typeof UserRound; eyebrow: string; title: string; text: string; children: ReactNode; compact?: boolean }) {
  const Icon = icon;
  return (
    <>
      {!compact && <span className="account-symbol"><Icon size={26} /></span>}
      <p className="eyebrow">{eyebrow}</p>
      <Dialog.Title>{title}</Dialog.Title>
      <Dialog.Description>{text}</Dialog.Description>
      {children}
    </>
  );
}

function SignIn() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [channel, setChannel] = useState<'phone' | 'email'>('phone');
  const [method, setMethod] = useState<'otp' | 'password'>('otp');
  const [identifier, setIdentifier] = useState('');
  const [needsName, setNeedsName] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const otpLabel = channel === 'phone' ? 'Login with phone OTP' : 'Login with email OTP';
  const intro = needsName
    ? `This ${channel === 'phone' ? 'number' : 'email'} is new. Add your name and we will send a code to open the account.`
    : method === 'otp'
      ? channel === 'phone'
        ? 'We will text a 6-digit code. A new number can register from here.'
        : 'We will email a 6-digit code. A new email can register from here.'
      : channel === 'phone'
        ? 'Use the phone number from your registration, and your password.'
        : 'Use the email from your registration, and your password.';

  function chooseChannel(next: 'phone' | 'email') {
    setChannel(next);
    setMethod(next === 'phone' ? 'otp' : 'password');
    setIdentifier('');
    setNeedsName(false);
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      if (method === 'password') {
        const result = await accountAPI('/login', { userId: identifier, password: fields.password });
        setGuestToken(result.token);
        closeAccount();
        window.location.assign('/account');
        return;
      }
      const result = await accountAPI('/otp', channel === 'phone'
        ? { phone: identifier, name: fields.name || '' }
        : { email: identifier, name: fields.name || '', channel: 'email' });
      if (result.needsName) {
        setNeedsName(true);
        return;
      }
      saveVerify({ userId: result.userId, channel, delivered: result.delivered, devCode: result.devCode, testMode: result.testMode });
      openAccount('verify');
    } catch (reason: any) {
      if (reason.code === 'unverified' && reason.userId) {
        saveVerify({ userId: reason.userId, channel, delivered: false });
        openAccount('verify');
        return;
      }
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel icon={UserRound} eyebrow="YOUR ACCOUNT" title="Sign in" text={intro} compact>
      <div className="signin-tabs" role="tablist" aria-label="Sign in with">
        <button type="button" role="tab" aria-selected={channel === 'phone'} onClick={() => chooseChannel('phone')}><Phone size={16} /> Phone number</button>
        <button type="button" role="tab" aria-selected={channel === 'email'} onClick={() => chooseChannel('email')}><Mail size={16} /> Email</button>
      </div>
      <form className="premium-commerce-form account-form" onSubmit={submit}>
        <div className="signin-methods" role="radiogroup" aria-label="How to sign in">
          {(channel === 'phone'
            ? [{ id: 'otp' as const, label: otpLabel, Icon: ShieldCheck }, { id: 'password' as const, label: 'Login with password', Icon: Lock }]
            : [{ id: 'password' as const, label: 'Login with password', Icon: Lock }, { id: 'otp' as const, label: otpLabel, Icon: ShieldCheck }]
          ).map(choice => (
            <button key={choice.id} type="button" role="radio" aria-checked={method === choice.id} className={method === choice.id ? 'selected' : ''} onClick={() => { setMethod(choice.id); setNeedsName(false); setError(''); }}>
              <span className="signin-dot" />
              <choice.Icon size={16} />
              {choice.label}
            </button>
          ))}
        </div>
        <label>
          {channel === 'phone' ? 'Phone number' : 'Email'}
          <input
            name={channel}
            type={channel === 'phone' ? 'tel' : 'email'}
            required
            autoComplete={channel === 'phone' ? 'tel' : 'email'}
            placeholder={channel === 'phone' ? '98XXX XXXXX' : 'you@email.com'}
            value={identifier}
            onChange={event => { setIdentifier(event.target.value); setNeedsName(false); }}
          />
        </label>
        {method === 'otp' && needsName && <label>Full name<input name="name" required autoComplete="name" minLength={2} maxLength={150} /></label>}
        {method === 'password' && (
          <label>
            Password
            <span className="signin-password">
              <input name="password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" minLength={8} />
              <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(value => !value)}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </label>
        )}
        {error && <p className="signin-alert" role="alert">{error}</p>}
        <button className="button signin-continue" disabled={busy}>{busy ? 'Please wait…' : 'Continue'}</button>
      </form>
      <p className="signin-switch">New customer? <button className="text-link" type="button" onClick={() => openAccount('register')}>Create an account</button></p>
      <div className="account-ctas">
        <a className="text-link" href="/crm">Staff member? CRM login</a>
        <Link className="text-link" to="/booking" onClick={() => closeAccount()}><Ticket size={17} /> Find a booking with a reference</Link>
      </div>
    </Panel>
  );
}

function Register() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [channel, setChannel] = useState<'email' | 'phone'>('email');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const fields = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    if (fields.password !== fields.confirm) {
      setError('Those passwords do not match.');
      setBusy(false);
      return;
    }
    const email = String(fields.email || '').trim();
    const phone = String(fields.phone || '').trim();
    if (!email && !phone) {
      setError('Enter an email or a phone number.');
      setBusy(false);
      return;
    }
    const chosen = channel === 'phone' && !phone && email ? 'email' : channel === 'email' && !email && phone ? 'phone' : channel;
    try {
      const result = await accountAPI('/register', { name: fields.name, email, phone, password: fields.password, channel: chosen });
      saveVerify({ userId: result.userId, channel: result.channel, delivered: result.delivered, devCode: result.devCode, testMode: result.testMode });
      openAccount('verify');
    } catch (reason: any) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel icon={UserRound} eyebrow="JOIN BOOKSTAYO" title="Create an account" text="Register with an email, a phone number, or both. We verify whichever one you choose, and that same detail signs you in afterwards.">
      <form className="premium-commerce-form account-form" onSubmit={submit}>
        <label>Full name<input name="name" required autoComplete="name" minLength={2} maxLength={150} /></label>
        <label>Email<input name="email" type="email" autoComplete="email" placeholder="Optional if you use a phone" onChange={event => { if (event.target.value && channel !== 'phone') setChannel('email'); }} /></label>
        <label>Phone<input name="phone" type="tel" autoComplete="tel" placeholder="Optional if you use an email" minLength={7} /></label>
        <fieldset className="account-verify">
          <legend>Verify with</legend>
          <label><input type="radio" name="channel" value="email" checked={channel === 'email'} onChange={() => setChannel('email')} /> Email</label>
          <label><input type="radio" name="channel" value="phone" checked={channel === 'phone'} onChange={() => setChannel('phone')} /> Phone</label>
        </fieldset>
        <label>Password<input name="password" type="password" required autoComplete="new-password" minLength={8} /></label>
        <label>Confirm password<input name="confirm" type="password" required autoComplete="new-password" minLength={8} /></label>
        {error && <p role="alert">{error}</p>}
        <button className="button" disabled={busy}>{busy ? 'Creating your account…' : 'Register'}</button>
      </form>
      <div className="account-ctas">
        <button className="text-link" type="button" onClick={() => openAccount('signin')}>Already registered? Sign in</button>
      </div>
    </Panel>
  );
}

function Verify() {
  const note = readVerify();
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState<VerifyNote | null>(note);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!current?.userId) return;
    setBusy(true);
    setError('');
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const result = await accountAPI('/verify', { userId: current.userId, code: fields.code });
      setGuestToken(result.token);
      sessionStorage.removeItem(VERIFY_KEY);
      closeAccount();
      window.location.assign('/account');
    } catch (reason: any) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  async function resend() {
    if (!current?.userId) return;
    setBusy(true);
    setError('');
    try {
      const result = await accountAPI('/resend', { userId: current.userId, channel: current.channel });
      const next = { userId: result.userId, channel: result.channel, delivered: result.delivered, devCode: result.devCode, testMode: result.testMode };
      saveVerify(next);
      setCurrent(next);
      setInfo(result.delivered ? 'We sent a new code.' : 'A new code is ready below.');
    } catch (reason: any) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  if (!current?.userId) {
    return (
      <Panel icon={ShieldCheck} eyebrow="VERIFY" title="Enter your details again" text="Register first, then we can send a verification code.">
        <div className="account-ctas">
          <button className="button" type="button" onClick={() => openAccount('register')}>Create an account</button>
        </div>
      </Panel>
    );
  }
  const where = current.channel === 'phone' ? 'phone' : 'email';
  const verifyText = current.testMode
    ? 'Texts are in test mode until the DLT template is approved. Enter the code shown here. It expires in 10 minutes.'
    : current.delivered
      ? `We sent a 6-digit code to your ${where}. It expires in 10 minutes.`
      : `Confirm the ${where} on this account. The code expires in 10 minutes.`;
  return (
    <Panel icon={ShieldCheck} eyebrow="VERIFY" title="Enter your code" text={verifyText}>
      {current.devCode && <p className="account-code" role="status">{current.testMode ? 'Texts are in test mode until the DLT template is approved. ' : `This server cannot send ${where === 'phone' ? 'texts' : 'email'} yet. `}Your verification code is <strong>{current.devCode}</strong>.</p>}
      <form className="premium-commerce-form account-form" onSubmit={submit}>
        <label>Verification code<input name="code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" placeholder="6 digits" /></label>
        {error && <p role="alert">{error}</p>}
        {info && <p>{info}</p>}
        <button className="button" disabled={busy}>{busy ? 'Checking…' : 'Verify and continue'}</button>
      </form>
      <div className="account-ctas">
        <button className="text-link" type="button" onClick={resend} disabled={busy}>Send a new code</button>
        <button className="text-link" type="button" onClick={() => openAccount('signin')}>Back to sign in</button>
      </div>
    </Panel>
  );
}

function Bookings() {
  const session = useSyncExternalStore(subscribeGuest, guestSession, () => null);
  const [rows, setRows] = useState<Booking[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let gone = false;
    accountAPI('/bookings').then(result => { if (!gone) setRows(result.bookings || []); }).catch((reason: any) => {
      if (gone) return;
      if (String(reason.message).toLowerCase().includes('sign in')) {
        setGuestToken('');
        openAccount('signin');
      }
      setError(reason.message);
      setRows([]);
    });
    return () => { gone = true; };
  }, []);
  return (
    <Panel icon={Ticket} eyebrow="YOUR TRAVEL JOURNAL" title={`Hello${session?.name ? `, ${session.name.split(' ')[0]}` : ''}`} text="Bookings made with this email or phone number are listed here.">
      {error && <p role="alert">{error}</p>}
      {rows === null && <p>Looking up your bookings…</p>}
      {rows?.length === 0 && !error && <p>No bookings yet. A stay booked with this email or phone will appear here.</p>}
      {!!rows?.length && <div className="account-bookings">{rows.map(row => (
        <article key={row.reference}>
          <strong>{row.property}</strong>
          <small>{row.roomType} · {dateLabel(row.checkin)} – {dateLabel(row.checkout)}</small>
          <b>{money(row.total)} · {row.paymentStatus === 'PAID' ? 'Paid' : row.paymentStatus === 'PENDING' ? 'Payment pending' : row.paymentStatus}</b>
          <small>{row.reference}</small>
        </article>
      ))}</div>}
      <div className="account-ctas">
        <Link className="button" to="/stays" onClick={() => closeAccount()}><Compass size={17} /> Explore stays</Link>
        <Link className="text-link" to="/booking" onClick={() => closeAccount()}>Find a booking with a reference</Link>
        <button className="text-link" type="button" onClick={() => { setGuestToken(''); openAccount('signin'); }}>Sign out</button>
      </div>
    </Panel>
  );
}

function viewFor(pathname: string): View {
  if (pathname === '/account/register') return 'register';
  if (pathname === '/account/verify') return 'verify';
  if (pathname === '/bookings') return guestSession() ? 'bookings' : 'signin';
  return 'signin';
}

export function AccountRedirect() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useLayoutEffect(() => {
    if (pathname === '/bookings' && guestSession()) {
      navigate('/account#trips', { replace: true });
      return;
    }
    openAccount(viewFor(pathname));
    navigate('/', { replace: true });
  }, [pathname, navigate]);
  return null;
}

export function AccountModal() {
  const view = useSyncExternalStore(subscribeAccount, accountModal, () => null) as View | null;
  const session = useSyncExternalStore(subscribeGuest, guestSession, () => null);
  const shown: View | null = view === 'bookings' && !session ? 'signin' : view;
  return (
    <Dialog.Root open={shown !== null} onOpenChange={open => { if (!open) closeAccount(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay account-overlay" />
        <Dialog.Content className="account-modal">
          <div className="account-art">
            <Photo src="/media/stay-suite.jpg" alt="Illustrative boutique room" />
            <div>
              <p className="eyebrow">STAYS WITH A SOUL</p>
              <h2>Some places<br />stay with you.</h2>
            </div>
          </div>
          <div className="account-content" key={shown || 'closed'}>
            {shown === 'register' && <Register />}
            {shown === 'verify' && <Verify />}
            {shown === 'bookings' && <Bookings />}
            {shown === 'signin' && <SignIn />}
          </div>
          <Dialog.Close className="account-close" aria-label="Close">
            <X size={18} />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
