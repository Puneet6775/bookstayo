export const ALL_PERMISSIONS = [
  // Dashboard
  { id: 'dashboard.view', label: 'View Dashboard', category: 'Dashboard', desc: 'Access KPIs, charts, arrivals & departures' },

  // Bookings & Orders
  { id: 'bookings.view', label: 'View Bookings', category: 'Bookings & Reservations', desc: 'Browse reservations & orders' },
  { id: 'bookings.create', label: 'Create Reservations', category: 'Bookings & Reservations', desc: 'Create direct walk-ins and bookings' },
  { id: 'bookings.edit', label: 'Edit Reservations', category: 'Bookings & Reservations', desc: 'Modify room assignments, dates, guests' },
  { id: 'bookings.cancel', label: 'Cancel Reservations', category: 'Bookings & Reservations', desc: 'Cancel reservations or process checkouts' },

  // Rooms & Operations
  { id: 'rooms.view', label: 'View Rooms & Inventory', category: 'Rooms & Operations', desc: 'View live room availability grid' },
  { id: 'rooms.edit', label: 'Manage Room Status', category: 'Rooms & Operations', desc: 'Change room status, block rooms for repair' },

  // Housekeeping & Maintenance
  { id: 'housekeeping.view', label: 'View Housekeeping', category: 'Housekeeping', desc: 'View cleanliness board and attendants' },
  { id: 'housekeeping.edit', label: 'Update Housekeeping', category: 'Housekeeping', desc: 'Mark rooms Dirty, Cleaning, or Cleaned' },
  { id: 'maintenance.view', label: 'View Maintenance', category: 'Maintenance', desc: 'View tickets and repair logs' },
  { id: 'maintenance.edit', label: 'Manage Maintenance', category: 'Maintenance', desc: 'Create, assign, and resolve tickets' },

  // Guests & CRM
  { id: 'guests.view', label: 'View Guests', category: 'Guests & CRM', desc: 'View guest directory and stay histories' },
  { id: 'guests.create', label: 'Create Guests', category: 'Guests & CRM', desc: 'Register guest profiles and documentation' },
  { id: 'guests.edit', label: 'Edit Guests', category: 'Guests & CRM', desc: 'Update guest details, notes, preferences' },
  { id: 'leads.view', label: 'View Leads & Enquiries', category: 'Guests & CRM', desc: 'View sales pipeline and group booking leads' },
  { id: 'leads.create', label: 'Create Leads', category: 'Guests & CRM', desc: 'Capture new enquiries' },
  { id: 'leads.edit', label: 'Update Leads', category: 'Guests & CRM', desc: 'Update enquiry statuses and quotes' },
  { id: 'communications.view', label: 'View Communications', category: 'Guests & CRM', desc: 'Read guest chats and messages' },
  { id: 'communications.send', label: 'Send Messages', category: 'Guests & CRM', desc: 'Reply to WhatsApp, SMS, or emails' },

  // Billing & Invoices
  { id: 'billing.view', label: 'View Billing & Invoices', category: 'Billing & Invoices', desc: 'Access folios, invoices, and payments' },
  { id: 'invoices.create', label: 'Create Invoices', category: 'Billing & Invoices', desc: 'Generate new GST folios' },
  { id: 'invoices.edit', label: 'Edit Invoices', category: 'Billing & Invoices', desc: 'Edit line items, taxes, discounts, notes' },
  { id: 'invoices.pay', label: 'Collect Payments', category: 'Billing & Invoices', desc: 'Collect cash/card/UPI or Razorpay payments' },

  // Quotations & Proposals
  { id: 'quotations.view', label: 'View Quotations', category: 'Quotations & Proposals', desc: 'Browse hotel quotations & price proposals' },
  { id: 'quotations.create', label: 'Create Quotations', category: 'Quotations & Proposals', desc: 'Create new quotations with customizable pricing & rooms' },
  { id: 'quotations.edit', label: 'Edit Quotations', category: 'Quotations & Proposals', desc: 'Customize room rates, taxes, discounts, terms & line items' },
  { id: 'quotations.share', label: 'Share Quotations', category: 'Quotations & Proposals', desc: 'Share quotation via WhatsApp, Public Link, Email & PDF' },
  { id: 'quotations.delete', label: 'Delete Quotations', category: 'Quotations & Proposals', desc: 'Delete or archive quotations' },

  // Rates & Offers
  { id: 'rates.view', label: 'View Rates & Rules', category: 'Rates & Pricing', desc: 'Inspect dynamic pricing and coupons' },
  { id: 'rates.edit', label: 'Manage Rates & Rules', category: 'Rates & Pricing', desc: 'Add pricing adjustments and coupons' },

  // Reports
  { id: 'reports.view', label: 'View Reports & Analytics', category: 'Reports', desc: 'View revenue and financial reports' },

  // Hotel & Users Management
  { id: 'hotel_settings.view', label: 'View Hotel Settings', category: 'Settings', desc: 'View hotel configuration' },
  { id: 'hotel_settings.edit', label: 'Edit Hotel Settings', category: 'Settings', desc: 'Modify hotel GSTIN, bank info, terms' },
  { id: 'users.manage', label: 'Manage Users & Permissions', category: 'User Management', desc: 'Create, edit staff/employees and permissions' },
];

export const ROLE_PRESETS = {
  Superadmin: ALL_PERMISSIONS.map(p => p.id),
  Admin: ALL_PERMISSIONS.map(p => p.id),
  FrontDesk: [
    'dashboard.view', 'bookings.view', 'bookings.create', 'bookings.edit',
    'rooms.view', 'guests.view', 'guests.create', 'guests.edit',
    'quotations.view', 'quotations.create', 'quotations.edit', 'quotations.share',
    'billing.view', 'invoices.create', 'invoices.edit', 'invoices.pay',
    'communications.view', 'communications.send'
  ],
  Housekeeping: [
    'dashboard.view', 'rooms.view', 'housekeeping.view', 'housekeeping.edit',
    'maintenance.view', 'maintenance.edit'
  ],
  Billing: [
    'dashboard.view', 'bookings.view', 'billing.view', 'invoices.create',
    'invoices.edit', 'invoices.pay', 'reports.view',
    'quotations.view', 'quotations.create', 'quotations.edit', 'quotations.share'
  ],
  Sales: [
    'dashboard.view', 'guests.view', 'guests.create', 'guests.edit',
    'leads.view', 'leads.create', 'leads.edit', 'communications.view', 'communications.send',
    'quotations.view', 'quotations.create', 'quotations.edit', 'quotations.share', 'quotations.delete'
  ],
  Staff: [
    'dashboard.view', 'bookings.view', 'rooms.view', 'guests.view', 'quotations.view'
  ]
};

export function hasPermission(user, requiredPermission) {
  if (!user) return false;
  const role = String(user.role || '').toLowerCase().replace(/\s+/g, '');
  if (role === 'superadmin') return true;

  const permissions = Array.isArray(user.permissions) ? user.permissions : [];
  if (permissions.includes('*') || permissions.includes('all')) return true;

  if (permissions.includes(requiredPermission)) return true;

  // Wildcard match, e.g. 'bookings.*' matches 'bookings.view'
  const [scope] = requiredPermission.split('.');
  if (scope && permissions.includes(`${scope}.*`)) return true;

  // Hotel admin default permissions fallback (when no custom permissions array assigned)
  if (role === 'admin' && (!user.permissions || user.permissions.length === 0)) {
    return true;
  }

  return false;
}
