import React from 'react';
import { Mail, Phone, MessageSquare } from 'lucide-react';
import {
  canEmail,
  canMessage,
  openCall,
  openEmail,
  openSms,
  openWhatsApp,
  stayMessage
} from '../../utils/contact';

function WhatsAppIcon({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M20.52 3.48A11.76 11.76 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.96L0 24l6.3-1.65a11.86 11.86 0 0 0 5.76 1.47h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.44ZM12.07 21.15h-.01a9.86 9.86 0 0 1-5.02-1.38l-.36-.21-3.74.98 1-3.64-.24-.37a9.84 9.84 0 0 1-1.51-5.26c0-5.44 4.43-9.87 9.88-9.87 2.64 0 5.12 1.03 6.98 2.9a9.82 9.82 0 0 1 2.89 6.97c0 5.44-4.43 9.88-9.87 9.88Zm5.41-7.39c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.04-.17-.3-.02-.46.13-.6.13-.13.3-.35.44-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.8.37-.27.3-1.05 1.02-1.05 2.5s1.07 2.9 1.22 3.1c.15.2 2.11 3.22 5.1 4.51.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35Z" />
    </svg>
  );
}

const ACTIONS = [
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    title: 'Open WhatsApp chat',
    className: 'bg-[#25D366] hover:bg-[#1ebe57] text-white',
    enabled: (contact) => canMessage(contact.phone),
    run: (contact, text) => openWhatsApp({ phone: contact.phone, text })
  },
  {
    id: 'email',
    label: 'Email',
    title: 'Send email',
    className: 'bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-100',
    Icon: Mail,
    enabled: (contact) => canEmail(contact.email),
    run: (contact, text, subject) => openEmail({
      email: contact.email,
      subject: subject || `BookStayo${contact.bookingId ? ` • ${contact.bookingId}` : ''}`,
      body: text
    })
  },
  {
    id: 'call',
    label: 'Call',
    title: 'Call guest',
    className: 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200',
    Icon: Phone,
    enabled: (contact) => canMessage(contact.phone),
    run: (contact) => openCall(contact.phone)
  },
  {
    id: 'sms',
    label: 'SMS',
    title: 'Send SMS',
    className: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-100',
    Icon: MessageSquare,
    enabled: (contact) => canMessage(contact.phone),
    run: (contact, text) => openSms({ phone: contact.phone, text })
  }
];

export function ContactActions({
  name,
  phone,
  email,
  hotelName,
  checkIn,
  checkOut,
  bookingId,
  roomType,
  message,
  emailSubject,
  size = 'sm',
  showLabels = false,
  actions = ['whatsapp', 'email', 'call'],
  className = '',
  stopPropagation = false,
  onWhatsApp,
  onEmail
}) {
  const contact = { name, phone, email, hotelName, checkIn, checkOut, bookingId, roomType };
  const text = message || stayMessage(contact);
  const padding = size === 'xs' ? 'p-1.5' : showLabels ? 'px-2.5 py-1.5' : 'p-2';
  const iconSize = size === 'xs' ? 'w-3 h-3' : 'w-3.5 h-3.5';

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      {ACTIONS.filter((action) => actions.includes(action.id)).map((action) => {
        const enabled = action.enabled(contact);
        const Icon = action.Icon;
        return (
          <button
            key={action.id}
            type="button"
            disabled={!enabled}
            title={enabled ? action.title : `No ${action.label.toLowerCase()} on file`}
            onClick={(event) => {
              if (stopPropagation) event.stopPropagation();
              if (!enabled) return;
              if (action.id === 'whatsapp' && onWhatsApp) { onWhatsApp(contact); return; }
              if (action.id === 'email' && onEmail) { onEmail(contact); return; }
              action.run(contact, text, emailSubject);
            }}
            className={`inline-flex items-center justify-center gap-1 rounded-xl ${padding} text-[11px] font-bold transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${action.className}`}
          >
            {Icon ? <Icon className={iconSize} /> : <WhatsAppIcon className={iconSize} />}
            {showLabels ? action.label : <span className="sr-only">{action.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
