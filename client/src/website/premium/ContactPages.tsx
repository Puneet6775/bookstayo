import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Mail, Phone, MapPin, CheckCircle2, Handshake, MessageCircle } from 'lucide-react';
import { usePremium } from './CRMContext';
import { EnquiryForm } from './Commerce';
import { publicAPI } from '../api';
import './contact-pages.css';

export function ContactPage({ partner = false }: { partner?: boolean }) {
  const { site } = usePremium();
  return <section className="section page contact-pages">
    <p className="eyebrow">CONTACT US</p>
    <h1>{partner ? 'Partner Registration' : 'Inquiry Now'}</h1>
    <p className="contact-introduction">{partner ? 'Bring your business into the BookStayo journey. Tell us about your property, agency or organisation and explore a partnership with our team.' : 'A memorable stay starts with a conversation. Tell us about your travel plans, a group getaway or anything you need help with.'}</p>
    <nav className="contact-page-tabs" aria-label="Contact Us">
      <NavLink to="/contact/inquiry" className={!partner ? 'selected' : ''}>Inquiry Now</NavLink>
      <NavLink to="/contact/partner-registration" className={partner ? 'selected' : ''}>Partner Registration</NavLink>
    </nav>
    <div className="contact-page-layout">
      <aside className="contact-methods">
        <div className="contact-method"><span className="method-icon"><Phone /></span><div><h2>Give us a call</h2><a href={`tel:${site.phone}`}>{site.phone}</a></div></div>
        <div className="contact-method"><span className="method-icon"><Mail /></span><div><h2>Write to us</h2><a href={`mailto:${site.email}`}>{site.email}</a></div></div>
        {site.whatsapp && <div className="contact-method"><span className="method-icon"><MessageCircle /></span><div><h2>Message on WhatsApp</h2><a href={`https://wa.me/${site.whatsapp.replace(/\D/g, '')}`}>{site.whatsapp}</a></div></div>}
        {site.officeAddress && <div className="contact-method"><span className="method-icon"><MapPin /></span><div><h2>Our office</h2><p>{site.officeAddress}</p></div></div>}
        {partner && <div className="contact-partner-note"><Handshake size={28}/><h2>Let’s grow together.</h2><p>We welcome property owners, travel agents and corporate partners. Our team will review your details and discuss the next steps with you.</p></div>}
      </aside>
      <div className="contact-form-panel">{partner ? <PartnerForm /> : <EnquiryForm />}</div>
    </div>
  </section>;
}

function PartnerForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<{ reference: string; message: string } | null>(null);
  if (receipt) return <div className="contact-success" role="status" tabIndex={0}><CheckCircle2 size={38}/><h2>Thank you for your interest.</h2><p>{receipt.message}</p><p>Your reference: <strong>{receipt.reference}</strong></p></div>;
  return <form className="premium-commerce-form" aria-label="Partner registration" onSubmit={async event => {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true); setError('');
    try { setReceipt(await publicAPI('/partners', fields)); }
    catch (error: any) { setError(error.message || 'We couldn’t send your registration. Please try again.'); }
    finally { setBusy(false); }
  }}>
    <h2>Tell us about your business.</h2>
    <p>Fields marked * are required.</p>
    <fieldset disabled={busy} className="contact-fields">
      <div className="premium-two-fields">
        <label>Full name *<input name="name" autoComplete="name" required maxLength={150}/></label>
        <label>Email address *<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
      </div>
      <div className="premium-two-fields">
        <label>Phone number *<input name="phone" type="tel" autoComplete="tel" required minLength={7} maxLength={25}/></label>
        <label>Partner type *<select name="partnerType" required defaultValue=""><option value="" disabled>Select partner type</option>{['Property owner', 'Travel agent', 'Corporate partner', 'Other'].map(type => <option key={type}>{type}</option>)}</select></label>
      </div>
      <label>Business / property name *<input name="companyName" autoComplete="organization" required maxLength={200}/></label>
      <label>City *<input name="city" autoComplete="address-level2" required maxLength={150}/></label>
      <label>Business address *<textarea name="address" autoComplete="street-address" required rows={2} maxLength={500}/></label>
      <label>Website (optional)<input name="website" type="url" placeholder="https://" maxLength={300}/></label>
      <label>How would you like to partner with us?<textarea name="message" rows={4} maxLength={5000} placeholder="Tell us about your business and partnership plans"/></label>
    </fieldset>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="button" type="submit" disabled={busy}>{busy ? 'Sending registration…' : 'Register your interest'}</button>
  </form>;
}
