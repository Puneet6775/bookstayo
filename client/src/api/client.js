// StayFlow Hotel Booking CRM API Client
// In development: uses Vite proxy (/api -> localhost:5000)
// Defaults to the same application backend; VITE_API_BASE_URL can override it.
const resolveApiBase = () => {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL;
  }
  return '/api';
};

const API_BASE = resolveApiBase().replace(/\/+$/, '');

export const authStorage = {
  getToken: () => localStorage.getItem('stayflow_admin_token'),
  setToken: (token) => localStorage.setItem('stayflow_admin_token', token),
  removeToken: () => localStorage.removeItem('stayflow_admin_token'),
  getAdmin: () => {
    try {
      const data = localStorage.getItem('stayflow_admin_user');
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  },
  setAdmin: (admin) => localStorage.setItem('stayflow_admin_user', JSON.stringify(admin)),
  removeAdmin: () => localStorage.removeItem('stayflow_admin_user'),
  getSelectedHotelId: () => localStorage.getItem('stayflow_selected_hotel_id') || 'ALL',
  setSelectedHotelId: (id) => localStorage.setItem('stayflow_selected_hotel_id', id),
  clear: () => {
    localStorage.removeItem('stayflow_admin_token');
    localStorage.removeItem('stayflow_admin_user');
  }
};

function authHeaders(extra = {}) {
  const token = authStorage.getToken();
  const admin = authStorage.getAdmin();
  const selectedHotelId = authStorage.getSelectedHotelId();
  const hotelIdHeader = admin?.hotelId != null
    ? String(admin.hotelId)
    : (selectedHotelId && selectedHotelId !== 'ALL' ? selectedHotelId : null);
  const tenantIdHeader = admin?.tenantId || (hotelIdHeader ? `HTL-${String(hotelIdHeader).padStart(3, '0')}` : null);
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(hotelIdHeader ? { 'x-hotel-id': hotelIdHeader } : {}),
    ...(tenantIdHeader ? { 'x-tenant-id': tenantIdHeader } : {}),
    ...extra,
  };
}

async function fetchJson(endpoint, options = {}) {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...authHeaders(options.headers),
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    if (response.status === 401 && !endpoint.includes('/auth/login')) {
      authStorage.clear();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('stayflow_unauthorized'));
      }
    }
    const error = new Error(errorData.message || errorData.error || `Request failed with status ${response.status}`);
    error.status = response.status;
    throw error;
  }

  return response.json();
}

export const api = {
  getImportedContent:()=>fetchJson('/website-admin/imported'),
  getImportedContentRecord:id=>fetchJson(`/website-admin/imported/${id}`),
  saveImportedContentNotes:(id,reviewNotes)=>fetchJson(`/website-admin/imported/${id}`,{method:'PATCH',body:JSON.stringify({reviewNotes})}),
  getWebsiteAdmin:()=>fetchJson('/website-admin'),
  getDestinations:()=>fetchJson('/website-admin/destinations'),
  saveDestination:(name)=>fetchJson('/website-admin/destinations',{method:'POST',body:JSON.stringify({name})}),
  saveWebsiteContent:(content,publish)=>fetchJson('/website-admin/content',{method:'PUT',body:JSON.stringify({content,publish})}),
  saveWebsiteHotel:(id,data)=>fetchJson(`/website-admin/hotels/${id}`,{method:'PUT',body:JSON.stringify(data)}),
  setHotelVisibility:(id,published)=>fetchJson(`/website-admin/hotels/${id}/visibility`,{method:'PATCH',body:JSON.stringify({published})}),
  deleteWebsiteHotel:(id)=>fetchJson(`/website-admin/hotels/${id}`,{method:'DELETE'}),
  saveWebsiteRoom:(id,typeId,data)=>fetchJson(`/website-admin/hotels/${id}/room-types/${typeId}`,{method:'PUT',body:JSON.stringify(data)}),
  deleteWebsiteRoom:(id,typeId)=>fetchJson(`/website-admin/hotels/${id}/room-types/${typeId}`,{method:'DELETE'}),
  saveWebsiteTrip:(data)=>fetchJson(`/website-admin/trips/${data.slug}`,{method:'PUT',body:JSON.stringify(data)}),
  // Auth API
  login: async (email, password) => {
    const res = await fetchJson('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    if (res.token && res.admin) {
      authStorage.setToken(res.token);
      authStorage.setAdmin(res.admin);
      if (res.admin.hotelId) {
        authStorage.setSelectedHotelId(String(res.admin.hotelId));
      }
    }
    return res;
  },
  forgotPassword: (email) => fetchJson('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email })
  }),
  resetPassword: async (data) => {
    const res = await fetchJson('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    if (res.token && res.admin) {
      authStorage.setToken(res.token);
      authStorage.setAdmin(res.admin);
    }
    return res;
  },
  getMe: () => fetchJson('/auth/me'),
  updateProfile: async (data) => {
    const res = await fetchJson('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
    if (res.token && res.admin) {
      authStorage.setToken(res.token);
      authStorage.setAdmin(res.admin);
    }
    return res;
  },
  logout: async () => {
    try {
      await fetchJson('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout call error
    } finally {
      authStorage.clear();
    }
  },

  // Dynamic Dashboard
  getDashboardSummary: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/dashboard/summary${query ? `?${query}` : ''}`);
  },

  // Bookings
  getBookings: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/bookings${query ? `?${query}` : ''}`);
  },
  getBooking: (id) => fetchJson(`/bookings/${id}`),
  bookingIdProofs: (id) => fetchJson(`/bookings/${encodeURIComponent(id)}/id-proofs`),
  uploadBookingIdProof: (id, data) => fetchJson(`/bookings/${encodeURIComponent(id)}/id-proofs`, { method: 'POST', body: JSON.stringify(data) }),
  guestIdProofs: (id) => fetchJson(`/guests/${encodeURIComponent(id)}/id-proofs`),
  openIdProof: async (id) => {
    const response = await fetch(`${API_BASE}/id-proofs/${encodeURIComponent(id)}`, { headers: authHeaders(), cache: 'no-store' });
    if (!response.ok) throw new Error('The ID file could not be opened.');
    const url = URL.createObjectURL(await response.blob());
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  },
  createBooking: (data) => fetchJson('/bookings', { method: 'POST', body: JSON.stringify(data) }),
  updateBooking: (id, data) => fetchJson(`/bookings/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  cancelBooking: (id) => fetchJson(`/bookings/${id}`, { method: 'DELETE' }),
  deleteBooking: (id) => fetchJson(`/bookings/${id}`, { method: 'DELETE' }),
  sendBookingEmail: (id, email) => fetchJson(`/bookings/${id}/send-email`, { method: 'POST', body: JSON.stringify({ email }) }),
  invoiceLink: (id) => fetchJson(`/bookings/${encodeURIComponent(id)}/invoice-link`, { method: 'POST', body: '{}' }),
  getBookingEmailPreviewUrl: (id) => `${API_BASE}/bookings/${id}/email-preview`,

  // Hotels
  getHotels: () => fetchJson('/hotels'),
  getHotel: (id, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/hotels/${id}${query ? `?${query}` : ''}`);
  },
  getHotelRooms: (id, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/hotels/${id}/rooms${query ? `?${query}` : ''}`);
  },
  getHotelGallery: (id) => fetchJson(`/hotels/${id}/gallery`),
  getHotelAvailability: (id, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/hotels/${id}/availability${query ? `?${query}` : ''}`);
  },

  // Hotel Settings & Invoice Customization
  getHotelSettings: (hotelId = null) => {
    const query = hotelId && hotelId !== 'ALL' ? `?hotelId=${hotelId}` : '';
    return fetchJson(`/hotel-settings${query}`);
  },
  updateHotelSettings: (hotelId, data) => fetchJson(`/hotel-settings/${hotelId}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),

  // Users, Roles & Permissions Management
  getUsers: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/users${query ? `?${query}` : ''}`);
  },
  createUser: (data) => fetchJson('/users', { method: 'POST', body: JSON.stringify(data) }),
  updateUser: (id, data) => fetchJson(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteUser: (id) => fetchJson(`/users/${id}`, { method: 'DELETE' }),
  getPermissionsList: () => fetchJson('/permissions/list'),

  // Backward compatibility: Admins
  getAdmins: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/users${query ? `?${query}` : ''}`);
  },
  createAdmin: (data) => fetchJson('/users', { method: 'POST', body: JSON.stringify(data) }),
  updateAdmin: (id, data) => fetchJson(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Rooms
  getRooms: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/rooms${query ? `?${query}` : ''}`);
  },
  getRoom: (number) => fetchJson(`/rooms/${number}`),
  updateRoom: (number, data) => fetchJson(`/rooms/${number}`, { method: 'PUT', body: JSON.stringify(data) }),
  updateRoomControl: (data) => fetchJson('/room-controls', { method: 'PUT', body: JSON.stringify(data) }),
  createOtaBooking: (data) => fetchJson('/ota-bookings', { method: 'POST', body: JSON.stringify(data) }),

  // Guests & CRM
  getGuests: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/guests${query ? `?${query}` : ''}`);
  },
  createGuest: (data) => fetchJson('/guests', { method: 'POST', body: JSON.stringify(data) }),
  updateGuest: (id, data) => fetchJson(`/guests/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Leads & Enquiries
  getLeads: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/leads${query ? `?${query}` : ''}`);
  },
  createLead: (data) => fetchJson('/leads', { method: 'POST', body: JSON.stringify(data) }),
  updateLead: (id, data) => fetchJson(`/leads/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Housekeeping & Maintenance
  getHousekeeping: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/housekeeping${query ? `?${query}` : ''}`);
  },
  updateHousekeepingRoom: (number, data) => fetchJson(`/housekeeping/room/${number}`, { method: 'PUT', body: JSON.stringify(data) }),
  getMaintenance: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/maintenance${query ? `?${query}` : ''}`);
  },
  createMaintenanceTicket: (data) => fetchJson('/maintenance', { method: 'POST', body: JSON.stringify(data) }),
  updateMaintenanceTicket: (id, data) => fetchJson(`/maintenance/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Editable Invoices & Billing
  getInvoices: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/invoices${query ? `?${query}` : ''}`);
  },
  createInvoice: (data) => fetchJson('/invoices', { method: 'POST', body: JSON.stringify(data) }),
  updateInvoice: (id, data) => fetchJson(`/invoices/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  payInvoice: (data) => fetchJson('/invoices/pay', { method: 'POST', body: JSON.stringify(data) }),
  refundInvoice: (data) => fetchJson('/invoices/refund', { method: 'POST', body: JSON.stringify(data) }),
  sendInvoiceEmail: (id, email) => fetchJson(`/invoices/${id}/send-email`, { method: 'POST', body: JSON.stringify({ email }) }),

  // Quotations & Proposals
  getQuotations: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/quotations${query ? `?${query}` : ''}`);
  },
  getQuotation: (id) => fetchJson(`/quotations/${id}`),
  getPublicQuotation: (shareKey) => fetchJson(`/quotations/public/${shareKey}`),
  createQuotation: (data) => fetchJson('/quotations', { method: 'POST', body: JSON.stringify(data) }),
  updateQuotation: (id, data) => fetchJson(`/quotations/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteQuotation: (id) => fetchJson(`/quotations/${id}`, { method: 'DELETE' }),
  sendQuotationEmail: (id, data) => fetchJson(`/quotations/${id}/send-email`, { method: 'POST', body: JSON.stringify(data) }),
  convertQuotationToBooking: (id, data = {}) => fetchJson(`/quotations/${id}/convert-to-booking`, { method: 'POST', body: JSON.stringify(data) }),


  // Razorpay Gateway
  getRazorpayConfig: () => fetchJson('/payment/config'),
  createRazorpayOrder: (data) => fetchJson('/payment/create-order', { method: 'POST', body: JSON.stringify(data) }),
  verifyRazorpayPayment: (data) => fetchJson('/payment/verify', { method: 'POST', body: JSON.stringify(data) }),
  getPayments: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/payments${query ? `?${query}` : ''}`);
  },

  // Tasks
  getTasks: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/tasks${query ? `?${query}` : ''}`);
  },
  createTask: (data) => fetchJson('/tasks', { method: 'POST', body: JSON.stringify(data) }),
  toggleTask: (id) => fetchJson(`/tasks/${id}/toggle`, { method: 'PUT' }),

  // Messages & Notifications
  getMessages: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/messages${query ? `?${query}` : ''}`);
  },
  sendMessage: (data) => fetchJson('/messages', { method: 'POST', body: JSON.stringify(data) }),
  markMessageRead: (id) => fetchJson(`/messages/${encodeURIComponent(id)}/read`, { method: 'PUT' }),
  getNotifications: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/notifications${query ? `?${query}` : ''}`);
  },
  markAllNotificationsRead: () => fetchJson('/notifications/mark-all-read', { method: 'PUT' }),
  markNotificationRead: (id) => fetchJson(`/notifications/${id}/read`, { method: 'PUT' }),

  // Rates & Coupons
  getRates: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/rates${query ? `?${query}` : ''}`);
  },
  createRate: (data) => fetchJson('/rates', { method: 'POST', body: JSON.stringify(data) }),
  createCoupon: (data) => fetchJson('/coupons', { method: 'POST', body: JSON.stringify(data) }),

  // Staff
  getStaff: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/staff${query ? `?${query}` : ''}`);
  },
  createStaff: (data) => fetchJson('/staff', { method: 'POST', body: JSON.stringify(data) }),
  updateStaff: (id, data) => fetchJson(`/staff/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteStaff: (id) => fetchJson(`/staff/${id}`, { method: 'DELETE' }),

  // Audit & Settings
  getAuditLogs: () => fetchJson('/audit-logs'),
  getSettings: () => fetchJson('/settings'),
  updateSettings: (data) => fetchJson('/settings', { method: 'PUT', body: JSON.stringify(data) }),
  testSmtp: (data) => fetchJson('/email/test-smtp', { method: 'POST', body: JSON.stringify(data) }),

  // Reports
  getReportsSummary: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchJson(`/reports/summary${query ? `?${query}` : ''}`);
  },

  // Global Search
  search: (q) => fetchJson(`/search?q=${encodeURIComponent(q)}`),
};
