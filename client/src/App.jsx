import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { api, authStorage } from './api/client';
import { AuthPage } from './pages/AuthPage';

// Layout components
import { Plus } from 'lucide-react';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { MobileTabBar } from './components/layout/MobileTabBar';

// Pages
import { DashboardPage } from './pages/DashboardPage';
import { FrontDeskPage } from './pages/FrontDeskPage';
import { BookingsPage } from './pages/BookingsPage';
import { CalendarPage } from './pages/CalendarPage';
import { RoomsPage } from './pages/RoomsPage';
import { GuestsPage } from './pages/GuestsPage';
import { LeadsCRMPage } from './pages/LeadsCRMPage';
import { RatesPage } from './pages/RatesPage';
import { BillingInvoicesPage } from './pages/BillingInvoicesPage';
import { HousekeepingPage } from './pages/HousekeepingPage';
import { MaintenancePage } from './pages/MaintenancePage';
import { CommunicationsPage } from './pages/CommunicationsPage';
import { ReportsPage } from './pages/ReportsPage';
import { MarketingPage } from './pages/MarketingPage';
import { StaffPage } from './pages/StaffPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { SettingsPage } from './pages/SettingsPage';
import { WebsiteManagerPage } from './pages/WebsiteManagerPage';
import { HotelsPage } from './pages/HotelsPage';
import { QuotationsPage } from './pages/QuotationsPage';

// Overlays & Drawers
import { GlobalSearchOverlay } from './components/overlays/GlobalSearchOverlay';
import { NotificationPanel } from './components/overlays/NotificationPanel';
import { RoomDrawer } from './components/overlays/RoomDrawer';
import { NewBookingModal } from './components/overlays/NewBookingModal';
import { OtaBookingModal } from './components/overlays/OtaBookingModal';
import { CheckInOutModal } from './components/overlays/CheckInOutModal';
import { ReservationDetailModal } from './components/overlays/ReservationDetailModal';
import { QuickFolioModal } from './components/overlays/QuickFolioModal';
import { NewLeadModal } from './components/overlays/NewLeadModal';
import { NewTicketModal } from './components/overlays/NewTicketModal';
import { UserProfileModal } from './components/overlays/UserProfileModal';
import { NewAdminModal } from './components/overlays/NewAdminModal';
import { InvoiceEditorModal } from './components/overlays/InvoiceEditorModal';
import { UserPermissionsModal } from './components/overlays/UserPermissionsModal';
import { NewTaskModal } from './components/overlays/NewTaskModal';
import { QuotationEditorModal } from './components/overlays/QuotationEditorModal';
import { QuotationShareModal } from './components/overlays/QuotationShareModal';
import { PublicQuotationView } from './components/overlays/PublicQuotationView';
import { hasPermission } from './utils/permissions';
import { playNotificationSound } from './utils/notificationSound';
import { TablePageSkeleton, RoomGridSkeleton } from './components/common/Skeleton';
import { ConfirmationModal } from './components/common/ConfirmationModal';
import { ToastContainer, showToast } from './components/common/Toast';

function sameInventoryRoom(room, variables) {
  if (variables.roomNumber && room.number && room.number === variables.roomNumber) return true;
  return Number(room.hotelId) === Number(variables.hotelId)
    && variables.optionValueId != null
    && Number(room.optionValueId) === Number(variables.optionValueId);
}

function inventoryView(entity, variables) {
  const total = variables.totalRooms != null ? Number(variables.totalRooms) : Number(entity.quantity) || 0;
  const blocked = variables.blockedRooms != null ? Number(variables.blockedRooms) : (Number(entity.blocked) || 0);
  const available = variables.availableRooms != null
    ? Number(variables.availableRooms)
    : (variables.soldOut ? 0 : total);
  const booked = Math.max(0, total - available - blocked);
  const soldOut = variables.soldOut != null ? Boolean(variables.soldOut) : available <= 0;
  return {
    quantity: total,
    available,
    openAvailable: available,
    blocked,
    booked,
    soldOut,
    soldOutManual: soldOut && blocked === 0 && available <= 0,
    status: available <= 0 ? 'Sold Out' : 'Available'
  };
}

function patchInventoryList(list, variables) {
  const hasInventory = variables.totalRooms != null || variables.availableRooms != null || variables.soldOut != null;
  if (!Array.isArray(list) || !hasInventory) {
    return list;
  }
  return list.map((room) => (
    sameInventoryRoom(room, variables) ? { ...room, ...inventoryView(room, variables) } : room
  ));
}

function patchHotelInventory(hotels, variables) {
  if (!Array.isArray(hotels)) return hotels;
  return hotels.map((hotel) => {
    if (Number(hotel.hotelId) !== Number(variables.hotelId)) return hotel;
    return {
      ...hotel,
      roomTypes: (hotel.roomTypes || []).map((type) => {
        const match = variables.optionValueId != null && Number(type.optionValueId) === Number(variables.optionValueId);
        if (!match) return type;
        const next = inventoryView({ ...type, quantity: type.quantity }, variables);
        return {
          ...type,
          quantity: next.quantity,
          available: next.available,
          booked: next.booked,
          blocked: next.blocked,
          soldOut: next.soldOut
        };
      })
    };
  });
}

export default function App() {
  const queryClient = useQueryClient();
  const [currentModule, setCurrentModule] = useState('dashboard');
  const [messageFocus, setMessageFocus] = useState(0);
  const openMessages = () => {
    setCurrentModule('communications');
    setMessageFocus((value) => value + 1);
  };

  // ─── Admin Authentication State ───────────────────────────────────────────
  const [adminUser, setAdminUser] = useState(() => {
    const token = authStorage.getToken();
    const admin = authStorage.getAdmin();
    return (token && admin) ? admin : null;
  });

  const isSuperadmin = String(adminUser?.role || '').toLowerCase().replace(/\s+/g, '') === 'superadmin' || Boolean(adminUser?.isOwner);

  useEffect(() => {
    if (!adminUser) return undefined;
    const socketUrl = import.meta.env.VITE_SOCKET_URL || (import.meta.env.VITE_API_BASE_URL?.startsWith('http') ? new URL(import.meta.env.VITE_API_BASE_URL).origin : window.location.origin);
    const socket = io(socketUrl, {
      auth: { token: authStorage.getToken() },
      transports: ['websocket', 'polling']
    });
    socket.on('lead:follow-up-due', (notification) => {
      playNotificationSound();
      const isAssigned = notification.isAssignedToYou ||
        (adminUser?.name && notification.targetUser &&
          adminUser.name.trim().toLowerCase() === notification.targetUser.trim().toLowerCase());

      if (isAssigned) {
        showToast.warning(
          notification.desc || 'Follow-up is due right now!',
          `🔔 Priority: Assigned Follow-up Due`
        );
      } else {
        showToast.info(
          notification.desc || 'A lead follow-up reminder is due now.',
          notification.title || 'Lead Follow-up Due'
        );
      }
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
    });
    return () => socket.disconnect();
  }, [adminUser?.id, adminUser?.name, adminUser?.hotelId]);

  // Listen for unauthorized 401 events globally
  useEffect(() => {
    const handleUnauthorized = () => {
      setAdminUser(null);
    };
    window.addEventListener('stayflow_unauthorized', handleUnauthorized);
    return () => window.removeEventListener('stayflow_unauthorized', handleUnauthorized);
  }, []);

  // Session verification on mount (only clear session if server explicitly returns 401)
  useEffect(() => {
    const token = authStorage.getToken();
    if (token) {
      api.getMe()
        .then(res => {
          if (res && res.admin) {
            setAdminUser(res.admin);
            authStorage.setAdmin(res.admin);
          }
        })
        .catch((err) => {
          console.warn('Session verification notice:', err?.message);
          // ONLY clear session if server explicitly rejected the token (401 Unauthorized)
          // NEVER clear on network errors, offline, or transient connection issues
          if (err?.status === 401 || err?.message?.includes('401') || err?.message?.toLowerCase().includes('unauthorized')) {
            authStorage.clear();
            setAdminUser(null);
          }
        });
    }
  }, []);

  // Permission guard: If currentModule is not permitted, fallback to dashboard
  useEffect(() => {
    if (!adminUser) return;
    const modulePermMap = {
      'front-desk': 'bookings.view',
      'reservations': 'bookings.view',
      'calendar': 'bookings.view',
      'rooms': 'rooms.view',
      'housekeeping': 'housekeeping.view',
      'maintenance': 'maintenance.view',
      'guests': 'guests.view',
      'leads': 'leads.view',
      'quotations': 'quotations.view',
      'communications': 'communications.view',
      'rates': 'rates.view',
      'billing': 'billing.view',
      'reports': 'reports.view',
      'hotels': '*',
      'website': 'hotel_settings.view',
      'marketing': '*',
      'staff': 'users.manage',
      'settings': 'hotel_settings.view'
    };
    const reqPerm = modulePermMap[currentModule];
    if (reqPerm) {
      if (reqPerm === '*' && !isSuperadmin) {
        setCurrentModule('dashboard');
      } else if (!hasPermission(adminUser, reqPerm)) {
        setCurrentModule('dashboard');
      }
    }
  }, [currentModule, adminUser, isSuperadmin]);

  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handlePromptLogout = () => {
    setLogoutConfirmOpen(true);
  };

  const handleConfirmLogout = async () => {
    try {
      setIsLoggingOut(true);
      await api.logout();
    } catch (e) {
      console.warn('Logout error:', e);
    } finally {
      setIsLoggingOut(false);
      setLogoutConfirmOpen(false);
      setAdminUser(null);
      queryClient.clear();
    }
  };

  // Modal / Drawer states
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('stayflow_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('stayflow_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [roomDrawerOpen, setRoomDrawerOpen] = useState(false);
  const [newBookingOpen, setNewBookingOpen] = useState(false);
  const [otaBookingOpen, setOtaBookingOpen] = useState(false);
  const [preselectedRoomForBooking, setPreselectedRoomForBooking] = useState(null);
  const [preselectedGuestForBooking, setPreselectedGuestForBooking] = useState(null);
  const [preselectedHotelForBooking, setPreselectedHotelForBooking] = useState(null);
  const [checkInOutModalOpen, setCheckInOutModalOpen] = useState(false);
  const [selectedBookingForCheckInOut, setSelectedBookingForCheckInOut] = useState(null);
  const [reservationOpen, setReservationOpen] = useState(false);
  const [selectedReservation, setSelectedReservation] = useState(null);
  const [folioModalOpen, setFolioModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [invoiceEditorOpen, setInvoiceEditorOpen] = useState(false);
  const [invoiceToEdit, setInvoiceToEdit] = useState(null);
  const [userPermissionsModalOpen, setUserPermissionsModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState(null);
  const [newLeadModalOpen, setNewLeadModalOpen] = useState(false);
  const [newTicketModalOpen, setNewTicketModalOpen] = useState(false);
  const [newTaskModalOpen, setNewTaskModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [newAdminOpen, setNewAdminOpen] = useState(false);
  const [quotationEditorOpen, setQuotationEditorOpen] = useState(false);
  const [quotationToEdit, setQuotationToEdit] = useState(null);
  const [quotationShareOpen, setQuotationShareOpen] = useState(false);
  const [quotationToShare, setQuotationToShare] = useState(null);
  const [quotationPreviewOpen, setQuotationPreviewOpen] = useState(false);
  const [quotationToPreview, setQuotationToPreview] = useState(null);
  const [quotationDeleteConfirmOpen, setQuotationDeleteConfirmOpen] = useState(false);
  const [quotationToDelete, setQuotationToDelete] = useState(null);
  const [leadSearchQuery, setLeadSearchQuery] = useState('');

  // Check URL parameters for public shared quotation link (?quotationId=... or ?token=...)
  const [publicShareKey, setPublicShareKey] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('token') || params.get('quotationId') || params.get('quotation') || null;
    } catch {
      return null;
    }
  });
  const [selectedHotelId, setSelectedHotelId] = useState(() => authStorage.getSelectedHotelId() || 'ALL');
  const [selectedHotelName, setSelectedHotelName] = useState('ALL');
  const [stayDates, setStayDates] = useState(() => {
    const today = new Date().toISOString().split('T')[0];
    const checkout = new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0];
    return { checkIn: today, checkOut: checkout, nights: 2 };
  });

  const activeHotelFilter = isSuperadmin
    ? (selectedHotelId !== 'ALL' ? selectedHotelId : undefined)
    : (adminUser?.hotelId ? String(adminUser.hotelId) : undefined);

  // ─── React Query — Primary Dashboard Summary (Optimized with enabled) ─────
  const { data: summary, isLoading: isSummaryLoading, error } = useQuery({
    queryKey: ['dashboardSummary', activeHotelFilter],
    queryFn: () => api.getDashboardSummary(activeHotelFilter ? { hotelId: activeHotelFilter } : {}),
    enabled: !!adminUser,
    refetchInterval: 60000,
    staleTime: 10000
  });

  // ─── Dedicated Module Queries (Optimized with enabled) ─────────────────────

  // Rooms — dedicated query with live availability for stay dates (lazy loaded for relevant views)
  const { data: rooms = [], isLoading: isRoomsLoading } = useQuery({
    queryKey: ['rooms', stayDates.checkIn, stayDates.checkOut, activeHotelFilter],
    queryFn: () => api.getRooms({
      checkin: stayDates.checkIn,
      checkout: stayDates.checkOut,
      ...(activeHotelFilter ? { hotelId: activeHotelFilter } : {})
    }),
    enabled: !!adminUser && (
      currentModule === 'rooms' || currentModule === 'calendar' || currentModule === 'front-desk'
      || currentModule === 'housekeeping' || currentModule === 'rates' || currentModule === 'reservations'
      || newBookingOpen || otaBookingOpen
    ),
    staleTime: 20000
  });

  // Bookings — dedicated query with filter support (lazy loaded for relevant views)
  const { data: bookings = [], isLoading: isBookingsLoading } = useQuery({
    queryKey: ['bookings', activeHotelFilter],
    queryFn: () => api.getBookings(activeHotelFilter ? { hotelId: activeHotelFilter } : {}),
    enabled: !!adminUser && ['reservations', 'front-desk', 'calendar', 'housekeeping', 'marketing', 'communications', 'rooms'].includes(currentModule),
    staleTime: 20000
  });

  const { data: hotels = [] } = useQuery({
    queryKey: ['hotels'],
    queryFn: api.getHotels,
    enabled: !!adminUser,
    staleTime: 60000
  });

  const { data: users = [], isLoading: isUsersLoading } = useQuery({
    queryKey: ['users', activeHotelFilter],
    queryFn: () => api.getUsers(activeHotelFilter ? { hotelId: activeHotelFilter } : {}),
    enabled: !!adminUser && (currentModule === 'staff' || currentModule === 'settings'),
    staleTime: 30000
  });

  const { data: admins = [] } = useQuery({
    queryKey: ['admins', activeHotelFilter],
    queryFn: () => api.getAdmins(activeHotelFilter ? { hotelId: activeHotelFilter } : {}),
    enabled: !!adminUser && isSuperadmin && currentModule === 'settings',
    staleTime: 30000
  });

  // Invoices — dedicated query (lazy loaded)
  const { data: invoices = [], isLoading: isInvoicesLoading } = useQuery({
    queryKey: ['invoices', activeHotelFilter],
    queryFn: () => api.getInvoices(activeHotelFilter ? { hotelId: activeHotelFilter } : {}),
    enabled: !!adminUser && (currentModule === 'billing' || currentModule === 'front-desk'),
    staleTime: 20000
  });

  // Guests — dedicated query (lazy loaded)
  const { data: guests = [], isLoading: isGuestsLoading } = useQuery({
    queryKey: ['guests', activeHotelFilter],
    queryFn: () => api.getGuests(activeHotelFilter ? { hotelId: activeHotelFilter } : {}),
    enabled: !!adminUser && currentModule === 'guests',
    staleTime: 30000
  });

  // Rates & Coupons — dedicated query (lazy loaded)
  const { data: ratesData = { rates: [], coupons: [] }, isLoading: isRatesLoading } = useQuery({
    queryKey: ['rates'],
    queryFn: api.getRates,
    enabled: !!adminUser && (currentModule === 'rates' || currentModule === 'marketing'),
    staleTime: 60000
  });

  // Staff & Technicians — dedicated query (lazy loaded)
  const { data: staff = [], isLoading: isStaffLoading } = useQuery({
    queryKey: ['staff', activeHotelFilter],
    queryFn: () => api.getStaff(activeHotelFilter ? { hotelId: activeHotelFilter } : {}),
    enabled: !!adminUser && (currentModule === 'staff' || currentModule === 'maintenance' || currentModule === 'housekeeping' || currentModule === 'leads' || currentModule === 'reservations' || newBookingOpen || newLeadModalOpen),
    staleTime: 30000
  });

  // Audit Logs — dedicated query (lazy loaded)
  const { data: auditLogs = [], isLoading: isAuditLoading } = useQuery({
    queryKey: ['auditLogs', activeHotelFilter],
    queryFn: () => api.getAuditLogs,
    enabled: !!adminUser && currentModule === 'audit-log',
    staleTime: 30000
  });

  // Maintenance Tickets — DEDICATED query (lazy loaded)
  const { data: maintenanceTickets = [], isLoading: isMaintenanceLoading } = useQuery({
    queryKey: ['maintenance', activeHotelFilter],
    queryFn: () => api.getMaintenance(activeHotelFilter ? { hotelId: activeHotelFilter } : {}),
    enabled: !!adminUser && currentModule === 'maintenance',
    staleTime: 20000
  });

  // Leads — DEDICATED query (lazy loaded)
  const { data: leadsData = { enquiries: 0, contacted: 0, proposals: 0, converted: 0, items: [] }, isLoading: isLeadsLoading } = useQuery({
    queryKey: ['leads', activeHotelFilter],
    queryFn: () => api.getLeads(activeHotelFilter ? { hotelId: activeHotelFilter } : {}),
    enabled: !!adminUser && currentModule === 'leads',
    refetchInterval: 30000,
    staleTime: 30000
  });

  // Housekeeping — DEDICATED query (lazy loaded)
  const { data: housekeepingData = {}, isLoading: isHousekeepingLoading } = useQuery({
    queryKey: ['housekeeping', activeHotelFilter],
    queryFn: () => api.getHousekeeping(activeHotelFilter ? { hotelId: activeHotelFilter } : {}),
    enabled: !!adminUser && currentModule === 'housekeeping',
    staleTime: 20000
  });

  // Messages — DEDICATED query (lazy loaded)
  const { data: messages = [], isLoading: isMessagesLoading } = useQuery({
    queryKey: ['messages', activeHotelFilter],
    queryFn: () => api.getMessages(activeHotelFilter ? { hotelId: activeHotelFilter } : {}),
    enabled: !!adminUser && currentModule === 'communications',
    staleTime: 20000
  });

  // Quotations & Proposals — dedicated query (lazy loaded)
  const { data: quotations = [], isLoading: isQuotationsLoading } = useQuery({
    queryKey: ['quotations', activeHotelFilter],
    queryFn: () => api.getQuotations(activeHotelFilter ? { hotelId: activeHotelFilter } : {}),
    enabled: !!adminUser && (currentModule === 'quotations' || currentModule === 'dashboard'),
    staleTime: 20000
  });

  // Public Quotation query for guests accessing shared link
  const { data: publicQuotationData, isLoading: isPublicQuotationLoading, error: publicQuotationError } = useQuery({
    queryKey: ['publicQuotation', publicShareKey],
    queryFn: () => api.getPublicQuotation(publicShareKey),
    enabled: !!publicShareKey,
    retry: false
  });

  // ─── Mutations ────────────────────────────────────────────────────────────

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
    queryClient.invalidateQueries({ queryKey: ['bookings'] });
    queryClient.invalidateQueries({ queryKey: ['rooms'] });
    queryClient.invalidateQueries({ queryKey: ['hotels'] });
    queryClient.invalidateQueries({ queryKey: ['invoices'] });
    queryClient.invalidateQueries({ queryKey: ['quotations'] });
    queryClient.invalidateQueries({ queryKey: ['guests'] });
    queryClient.invalidateQueries({ queryKey: ['leads'] });
    queryClient.invalidateQueries({ queryKey: ['housekeeping'] });
    queryClient.invalidateQueries({ queryKey: ['maintenance'] });
    queryClient.invalidateQueries({ queryKey: ['users'] });
    queryClient.invalidateQueries({ queryKey: ['admins'] });
    queryClient.invalidateQueries({ queryKey: ['staff'] });
    queryClient.invalidateQueries({ queryKey: ['auditLogs'] });
  };

  const createBookingMutation = useMutation({
    mutationFn: api.createBooking,
    onSuccess: () => {
      invalidateAll();
    }
  });

  const updateBookingMutation = useMutation({
    mutationFn: ({ id, data }) => api.updateBooking(id, data),
    onMutate: async ({ id, data }) => {
      const nextStatus = data.status
        || (data.recordStay?.action === 'check-out' ? 'CHECKED OUT' : data.recordStay?.action === 'check-in' ? 'CHECKED IN' : '');
      if (!nextStatus) return {};
      await queryClient.cancelQueries({ queryKey: ['bookings'] });
      const previous = queryClient.getQueriesData({ queryKey: ['bookings'] });
      queryClient.setQueriesData({ queryKey: ['bookings'] }, (current) => {
        if (!Array.isArray(current)) return current;
        return current.map((booking) => booking.id === id ? {
          ...booking,
          status: nextStatus,
          ...(data.recordStay?.action === 'check-out' ? { checkOutTime: data.recordStay.time } : {}),
          ...(data.recordStay?.action === 'check-in' ? { checkInTime: data.recordStay.time } : {})
        } : booking);
      });
      return { previous };
    },
    onError: (err, _variables, context) => {
      context?.previous?.forEach(([key, value]) => queryClient.setQueryData(key, value));
      showToast.error(err.message || 'The stay could not be updated.');
    },
    onSuccess: () => {
      invalidateAll();
    }
  });

  const createInvoiceMutation = useMutation({
    mutationFn: api.createInvoice,
    onSuccess: () => {
      invalidateAll();
      setInvoiceEditorOpen(false);
      showToast.success('Tax invoice created successfully!');
    },
    onError: (err) => {
      showToast.error(err.message || 'Failed to create invoice');
    }
  });

  const updateInvoiceMutation = useMutation({
    mutationFn: ({ id, data }) => api.updateInvoice(id, data),
    onSuccess: () => {
      invalidateAll();
      setInvoiceEditorOpen(false);
      showToast.success('Invoice updated and saved successfully!');
    },
    onError: (err) => {
      showToast.error(err.message || 'Failed to update invoice');
    }
  });

  const createUserMutation = useMutation({
    mutationFn: api.createUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['admins'] });
      queryClient.invalidateQueries({ queryKey: ['staff'] });
      setUserPermissionsModalOpen(false);
      showToast.success('User created and permissions configured!');
    },
    onError: (err) => {
      showToast.error(err.message || 'Failed to create user');
    }
  });

  const updateUserMutation = useMutation({
    mutationFn: ({ id, data }) => api.updateUser(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['admins'] });
      queryClient.invalidateQueries({ queryKey: ['staff'] });
      setUserPermissionsModalOpen(false);
      showToast.success('User profile & permissions updated!');
    },
    onError: (err) => {
      showToast.error(err.message || 'Failed to update user');
    }
  });

  // Cancel booking — calls DELETE endpoint
  const cancelBookingMutation = useMutation({
    mutationFn: (id) => api.cancelBooking(id),
    onSuccess: () => {
      invalidateAll();
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
    }
  });

  const saveRoomControlMutation = useMutation({
    mutationFn: api.updateRoomControl,
    onMutate: async (variables) => {
      if (variables?.totalRooms == null && variables?.availableRooms == null && variables?.soldOut == null) {
        return {};
      }
      await queryClient.cancelQueries({ queryKey: ['rooms'] });
      await queryClient.cancelQueries({ queryKey: ['hotels'] });
      const previousRooms = queryClient.getQueriesData({ queryKey: ['rooms'] });
      const previousHotels = queryClient.getQueriesData({ queryKey: ['hotels'] });
      queryClient.setQueriesData({ queryKey: ['rooms'] }, (current) => patchInventoryList(current, variables));
      queryClient.setQueriesData({ queryKey: ['hotels'] }, (current) => patchHotelInventory(current, variables));
      return { previousRooms, previousHotels };
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
      queryClient.invalidateQueries({ queryKey: ['hotels'] });
      queryClient.invalidateQueries({ queryKey: ['website-admin'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
      if (variables?.intent === 'sold-out') {
        showToast.success('Sold Out. Every room is booked.');
      } else if (variables?.intent === 'open') {
        showToast.success('Open. Every room is available.');
      } else if (variables?.weekdayRate != null && variables?.totalRooms == null) {
        showToast.success('Rates saved. The booking site picks them up within a minute.');
      } else if (variables?.totalRooms != null) {
        showToast.success('Inventory saved.');
      }
    },
    onError: (err, _variables, context) => {
      context?.previousRooms?.forEach(([key, data]) => queryClient.setQueryData(key, data));
      context?.previousHotels?.forEach(([key, data]) => queryClient.setQueryData(key, data));
      if (err.status === 404) {
        showToast.error('The live API does not have this update yet. Upload the new server folder and restart the Node app.');
        return;
      }
      showToast.error(err.message || 'Could not save the room update');
    }
  });

  const createOtaBookingMutation = useMutation({
    mutationFn: api.createOtaBooking,
    onSuccess: () => {
      invalidateAll();
      setOtaBookingOpen(false);
      showToast.success('Booking added. Those rooms are now off BookStayo inventory.');
    }
  });

  const updateHousekeepingMutation = useMutation({
    mutationFn: ({ number, data }) => api.updateHousekeepingRoom(number, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
      queryClient.invalidateQueries({ queryKey: ['housekeeping'] });
    }
  });

  const payInvoiceMutation = useMutation({
    mutationFn: api.payInvoice,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['auditLogs'] });
    },
    onError: (err) => showToast.error(err.message || 'The payment could not be recorded.')
  });

  const refundInvoiceMutation = useMutation({
    mutationFn: api.refundInvoice,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['auditLogs'] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      showToast.success('Refund recorded.');
    },
    onError: (err) => showToast.error(err.message || 'Refund could not be recorded')
  });

  const toggleTaskMutation = useMutation({
    mutationFn: api.toggleTask,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
    }
  });

  const createTaskMutation = useMutation({
    mutationFn: api.createTask,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      showToast.success('PMS task created successfully');
    }
  });

  const createLeadMutation = useMutation({
    mutationFn: api.createLead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      showToast.success('New sales lead / group enquiry created successfully!', 'Lead Created');
    },
    onError: (err) => {
      showToast.error(err.message || 'Failed to create lead', 'Create Lead Error');
    }
  });

  // Lead status and follow-up update — WIRED to real API
  const updateLeadMutation = useMutation({
    mutationFn: ({ id, data }) => api.updateLead(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
    },
    onError: (err) => {
      showToast.error(err.message || 'Failed to update lead', 'Update Error');
    }
  });

  const createTicketMutation = useMutation({
    mutationFn: api.createMaintenanceTicket,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance'] });
    }
  });

  const resolveTicketMutation = useMutation({
    mutationFn: (id) => api.updateMaintenanceTicket(id, { status: 'RESOLVED' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
      queryClient.invalidateQueries({ queryKey: ['maintenance'] });
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
    }
  });

  const markNotifsReadMutation = useMutation({
    mutationFn: api.markAllNotificationsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
    }
  });

  const saveSettingsMutation = useMutation({
    mutationFn: ({ hotelId, data }) => api.updateHotelSettings(hotelId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
      queryClient.invalidateQueries({ queryKey: ['hotels'] });
    }
  });

  const sendMessageMutation = useMutation({
    mutationFn: api.sendMessage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
    }
  });

  const createAdminMutation = useMutation({
    mutationFn: api.createAdmin,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admins'] });
    }
  });

  const updateAdminMutation = useMutation({
    mutationFn: ({ id, data }) => api.updateAdmin(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admins'] });
    }
  });

  const createQuotationMutation = useMutation({
    mutationFn: api.createQuotation,
    onSuccess: () => {
      invalidateAll();
      setQuotationEditorOpen(false);
      showToast.success('Quotation proposal created successfully!');
    },
    onError: (err) => {
      showToast.error(err.message || 'Failed to create quotation');
    }
  });

  const updateQuotationMutation = useMutation({
    mutationFn: ({ id, data }) => api.updateQuotation(id, data),
    onSuccess: () => {
      invalidateAll();
      setQuotationEditorOpen(false);
      showToast.success('Quotation proposal updated successfully!');
    },
    onError: (err) => {
      showToast.error(err.message || 'Failed to update quotation');
    }
  });

  const deleteQuotationMutation = useMutation({
    mutationFn: (id) => api.deleteQuotation(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
      setQuotationDeleteConfirmOpen(false);
      setQuotationToDelete(null);
      showToast.success('Quotation deleted successfully');
    },
    onError: (err) => {
      showToast.error(err.message || 'Failed to delete quotation');
    }
  });

  const convertQuotationMutation = useMutation({
    mutationFn: (id) => api.convertQuotationToBooking(id),
    onSuccess: (data) => {
      invalidateAll();
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
      showToast.success(data?.message || 'Quotation converted into confirmed booking successfully!');
    },
    onError: (err) => {
      showToast.error(err.message || 'Failed to convert quotation into booking');
    }
  });

  // Hotkey listener (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // ─── Handlers ─────────────────────────────────────────────────────────────

  const handleOpenRoomDrawer = (room) => {
    setSelectedRoom(room);
    setRoomDrawerOpen(true);
  };

  const openReservation = (booking) => {
    setSelectedReservation(booking);
    setReservationOpen(true);
  };

  const handleOpenBookingDetails = async (booking) => {
    let full = booking;
    try {
      if (booking?.id) {
        full = await api.getBooking(booking.id);
      }
    } catch (err) {
      console.error('Failed to load booking detail from server', err);
    }

    const allRooms = rooms.length > 0 ? rooms : (summary?.rooms || []);
    const r = allRooms.find(rm => rm.number === full.roomNumber && full.roomNumber !== 'Unassigned');
    if (r) {
      setSelectedRoom(r);
      setRoomDrawerOpen(true);
    } else {
      setSelectedBookingForCheckInOut(full);
      setCheckInOutModalOpen(true);
    }
  };

  const handleResolveAttention = async (issue) => {
    if (!issue) return;

    // 1. BILLING & PAYMENT FOLLOW UP
    if (issue.type === 'BILLING' || issue.action === 'Follow up' || issue.bookingId) {
      showToast.info(`Navigating to Billing Folio for ${issue.bookingId || issue.title}...`);
      setCurrentModule('billing');

      let foundInv = (invoices || []).find(inv =>
        inv.bookingId === issue.bookingId || inv.id === issue.bookingId
      );

      if (!foundInv && issue.bookingId) {
        try {
          const invList = await api.getInvoices({ hotelId: selectedHotelId });
          foundInv = invList.find(inv =>
            inv.bookingId === issue.bookingId || inv.id === issue.bookingId
          );
        } catch (err) {
          console.warn('Could not query invoice list for attention issue', err);
        }
      }

      if (foundInv) {
        setSelectedInvoice(foundInv);
        setFolioModalOpen(true);
      } else if (issue.bookingId) {
        try {
          const bk = await api.getBooking(issue.bookingId);
          if (bk) handleOpenBookingDetails(bk);
        } catch (e) {
          console.warn('Could not load booking details for attention', e);
        }
      }
      return;
    }

    // 2. MAINTENANCE DISPATCH
    if (issue.type === 'MAINTENANCE' || issue.action === 'Dispatch' || issue.ticketId) {
      showToast.info(`Opening Maintenance Desk for Ticket #${issue.ticketId || ''}`);
      setCurrentModule('maintenance');
      return;
    }

    // 3. ARRIVAL / ROOM ISSUE
    if (issue.type === 'ARRIVAL' || issue.room) {
      const allRooms = rooms.length > 0 ? rooms : (summary?.rooms || []);
      const r = allRooms.find(rm => rm.number === issue.room);
      if (r) {
        handleOpenRoomDrawer(r);
      } else {
        showToast.info(`Navigating to Housekeeping for Room ${issue.room}...`);
        setCurrentModule('housekeeping');
      }
      return;
    }

    // 4. HOUSEKEEPING
    if (issue.type === 'HK') {
      setCurrentModule('housekeeping');
      return;
    }

    showToast.info(`Reviewing: ${issue.title}`);
  };

  const handleSelectNotification = async (notif) => {
    if (!notif) return;

    // 1. Mark notification as read
    try {
      if (notif.unread) {
        await api.markNotificationRead(notif.id);
        queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
      }
    } catch (e) {
      console.warn('Could not mark notification read', e);
    }

    // 2. Dismiss drawer
    setNotificationsOpen(false);

    const title = notif.title || '';
    const desc = notif.desc || '';
    const text = `${title} ${desc}`.toLowerCase();
    const category = (notif.category || '').toLowerCase();

    // Check for Lead / Follow-up / Enquiry
    const isLeadNotification = notif.leadId ||
      category === 'leads' ||
      category === 'lead' ||
      text.includes('follow-up') ||
      text.includes('follow up') ||
      text.includes('lead') ||
      text.includes('enquiry');

    if (isLeadNotification) {
      setCurrentModule('leads');
      const leadNameMatch = title.replace(/^(follow-up due:?\s*|new lead:?\s*|lead:?\s*)/i, '').trim();
      const targetQuery = notif.leadId || (leadNameMatch && !leadNameMatch.toLowerCase().includes('follow') ? leadNameMatch : '');
      if (targetQuery) {
        setLeadSearchQuery(targetQuery);
      }
      showToast.info(title ? `Viewing Lead: ${title}` : 'Opened Leads & Enquiries CRM');
      return;
    }

    // Check for Quotation
    const qtMatch = (title + ' ' + desc).match(/\b(QT-\d+)\b/i);
    const isQuotation = notif.quotationId ||
      category === 'quotations' ||
      category === 'quotation' ||
      text.includes('quotation') ||
      qtMatch;

    if (isQuotation) {
      setCurrentModule('quotations');
      const targetQtId = notif.quotationId || (qtMatch ? qtMatch[1].toUpperCase() : null);
      if (targetQtId) {
        try {
          const remoteQt = await api.getQuotation(targetQtId);
          if (remoteQt) {
            setQuotationToEdit(remoteQt);
            setQuotationEditorOpen(true);
          }
        } catch {}
      }
      showToast.info('Navigated to Quotations Pipeline');
      return;
    }

    // Check for Booking ID pattern (e.g. BK-10488, BK-10501, BK-10842)
    const bkMatch = (title + ' ' + desc).match(/\b(BK-\d+|BS\d{8,9})\b/i);
    const orderIdMatch = (title + ' ' + desc).match(/\border\s*#?(\d+)\b/i);

    // Check for Room pattern (e.g. Room 305, Room 402, Room 112, Room 201)
    const roomMatch = (title + ' ' + desc).match(/Room\s+([A-Za-z0-9-]+)/i);

    if (bkMatch || orderIdMatch) {
      const targetBkId = bkMatch ? bkMatch[1].toUpperCase() : null;
      const targetOrderId = orderIdMatch ? orderIdMatch[1] : null;

      const allBk = Array.isArray(bookings) ? bookings : [];
      const found = allBk.find(b =>
        (targetBkId && (b.id?.toUpperCase() === targetBkId || b.code?.toUpperCase() === targetBkId)) ||
        (targetOrderId && String(b.orderId) === String(targetOrderId))
      );

      if (found) {
        handleOpenBookingDetails(found);
      } else if (targetBkId) {
        try {
          const remoteBk = await api.getBooking(targetBkId);
          if (remoteBk) handleOpenBookingDetails(remoteBk);
        } catch {
          // If remote fetch fails, navigate to reservations list
        }
      }

      if (category === 'payments' || text.includes('charge') || text.includes('declined') || text.includes('₹')) {
        setCurrentModule('billing');
      } else {
        setCurrentModule('reservations');
      }
      showToast.info(`Viewing details for ${targetBkId || 'reservation'}`);
      return;
    }

    if (roomMatch) {
      const roomNum = roomMatch[1];
      const allRm = rooms.length > 0 ? rooms : (currentSummary.rooms || []);
      const foundRoom = allRm.find(r => String(r.number).toLowerCase() === roomNum.toLowerCase());

      if (category === 'hk' || text.includes('housekeeping') || text.includes('clean') || text.includes('inspection')) {
        setCurrentModule('housekeeping');
        if (foundRoom) handleOpenRoomDrawer(foundRoom);
        showToast.info(`Navigated to Housekeeping for Room ${roomNum}`);
        return;
      }

      if (category === 'system' || text.includes('maintenance') || notif.icon === 'tool') {
        setCurrentModule('maintenance');
        if (foundRoom) handleOpenRoomDrawer(foundRoom);
        showToast.info(`Navigated to Maintenance for Room ${roomNum}`);
        return;
      }

      if (text.includes('checkout') || text.includes('check-in') || text.includes('checked in')) {
        setCurrentModule('front-desk');
        if (foundRoom) handleOpenRoomDrawer(foundRoom);
        showToast.info(`Navigated to Front Desk for Room ${roomNum}`);
        return;
      }

      // Default room navigation
      setCurrentModule('rooms');
      if (foundRoom) handleOpenRoomDrawer(foundRoom);
      showToast.info(`Opened details for Room ${roomNum}`);
      return;
    }

    // Category / Keyword routing
    if (category === 'payments' || text.includes('payment') || text.includes('invoice') || text.includes('₹') || text.includes('charge')) {
      setCurrentModule('billing');
      showToast.info('Navigated to Invoices & Payments');
      return;
    }

    if (text.includes('message') || text.includes('whatsapp') || notif.icon === 'mail') {
      openMessages();
      showToast.info('Opened Guest Messaging Center');
      return;
    }

    if (category === 'hk' || text.includes('housekeeping')) {
      setCurrentModule('housekeeping');
      showToast.info('Navigated to Housekeeping Desk');
      return;
    }

    if (category === 'system' || text.includes('maintenance') || notif.icon === 'tool') {
      setCurrentModule('maintenance');
      showToast.info('Navigated to Maintenance Desk');
      return;
    }

    if (category === 'bookings') {
      setCurrentModule('reservations');
      showToast.info('Navigated to Reservations');
      return;
    }

    setCurrentModule('dashboard');
  };

  const handleQuickAction = (action) => {
    switch (action) {
      case 'new-booking':
      case 'walk-in':
        setPreselectedRoomForBooking(null);
        setNewBookingOpen(true);
        break;
      case 'key-assigner':
      case 'checkout':
        setCurrentModule('front-desk');
        break;
      case 'log-payment':
      case 'print-folio':
        setCurrentModule('billing');
        break;
      case 'maintenance-issue':
        setNewTicketModalOpen(true);
        break;
      case 'hk-dispatch':
        setCurrentModule('housekeeping');
        break;
      case 'rooms':
        setCurrentModule('rooms');
        break;
      case 'guests':
        setCurrentModule('guests');
        break;
      default:
        break;
    }
  };

  // ─── Derived Data ─────────────────────────────────────────────────────────

  const currentSummary = summary || {};
  const hotelScopeId = !isSuperadmin && adminUser?.hotelId
    ? Number(adminUser.hotelId)
    : (selectedHotelId !== 'ALL' ? Number(selectedHotelId) : null);
  const hotelScopeName = hotelScopeId
    ? hotels.find(h => Number(h.hotelId || h.id) === hotelScopeId)?.name || (!isSuperadmin && adminUser?.hotelName ? adminUser.hotelName : null)
    : null;
  const currentHotels = hotelScopeId
    ? hotels.filter(h => Number(h.hotelId || h.id) === hotelScopeId)
    : hotels;

  const roomsFromHotels = currentHotels.flatMap((hotel) => {
    const types = (hotel.roomTypes && hotel.roomTypes.length)
      ? hotel.roomTypes
      : [{
          optionValueId: hotel.hotelId,
          name: 'Standard Room',
          price: hotel.basePrice > 0 ? hotel.basePrice : 2500,
          quantity: Math.max(1, Number(hotel.baseQuantity) || 1)
        }];
    return types.map((type) => ({
      number: `H${hotel.hotelId}-R${type.optionValueId || type.name}`,
      type: type.name,
      category: type.name,
      hotelId: hotel.hotelId,
      hotelName: hotel.name,
      floor: hotel.name,
      basePrice: type.price || (hotel.basePrice > 0 ? hotel.basePrice : 2500),
      quantity: Math.max(1, Number(type.quantity) || 1),
      available: type.available != null ? Number(type.available) : Math.max(1, Number(type.quantity) || 1),
      openAvailable: type.available != null ? Number(type.available) : Math.max(1, Number(type.quantity) || 1),
      blocked: Number(type.blocked) || 0,
      booked: Number(type.booked) || 0,
      soldOut: Boolean(type.soldOut),
      soldOutManual: Boolean(type.soldOut),
      discountPercent: type.discountPercent??0,
      nightlyBeforeDiscount:type.nightlyBeforeDiscount,
      weekdayRate: type.weekdayRate ?? null,
      weekendRate: type.weekendRate ?? null,
      status: type.soldOut ? 'Sold Out' : 'Available',
      cleanliness: 'Clean',
      images: (type.images && type.images.length) ? type.images : (hotel.gallery || []),
      address: hotel.address,
      optionValueId: type.optionValueId
    }));
  });

  const isHotelMatch = (item) => {
    if (!item) return false;
    if (!hotelScopeId && !hotelScopeName) return true;
    if (hotelScopeId && item.hotelId != null) {
      return Number(item.hotelId) === Number(hotelScopeId);
    }
    if (hotelScopeName && item.hotelName) {
      return item.hotelName.toLowerCase() === hotelScopeName.toLowerCase();
    }
    if (!isSuperadmin && adminUser?.tenantId && item.tenantId) {
      return item.tenantId === adminUser.tenantId;
    }
    return !hotelScopeId && !hotelScopeName;
  };

  const liveMappedRooms = Array.isArray(rooms) && rooms.length > 0;
  const apiRooms = liveMappedRooms
    ? ((hotelScopeId || hotelScopeName) ? rooms.filter(isHotelMatch) : rooms)
    : [];
  const currentRooms = apiRooms.length > 0 ? apiRooms : roomsFromHotels;
  const allBookings = Array.isArray(bookings) ? bookings : [];
  const currentBookings = (hotelScopeId || hotelScopeName)
    ? allBookings.filter(isHotelMatch)
    : allBookings;
  const unreadNotifs = (currentSummary.notifications || []).filter(n => n.unread).length || 0;
  const unreadMsgs = (currentSummary.guestMessages || []).filter((m) => m.unread && (m.phone || m.email)).length || 0;

  const moduleTitles = {
    'dashboard': 'BookStayo Dashboard',
    'front-desk': 'Front Desk Reception',
    'reservations': 'Reservation Management',
    'calendar': 'Reservation Calendar & Tape Chart',
    'rooms': 'Room Inventory & Availability Matrix',
    'housekeeping': 'Housekeeping Desk',
    'maintenance': 'Maintenance & Engineering Tickets',
    'guests': 'Guest Profiles & CRM Directory',
    'leads': 'Leads & Enquiries CRM',
    'communications': 'Customer Communications Hub',
    'rates': 'Rate Management & Dynamic Yield',
    'billing': 'Invoicing, Billing & Payments',
    'quotations': 'Hotel Quotations & Proposals',
    'reports': 'Reports & Yield Analytics',
    'marketing': 'Marketing & UTM Tracking',
    'staff': 'Staff Management & Permissions',
    'documents': 'Document Archive & Guest IDs',
    'audit-log': 'System Audit Log',
    'settings': 'Hotel Settings',
    'hotels': 'Hotels'
  };

  const mobileTitles = {
    dashboard: 'Dashboard',
    'front-desk': 'Front Desk',
    reservations: 'Reservations',
    calendar: 'Calendar',
    rooms: 'Rooms',
    housekeeping: 'Housekeeping',
    maintenance: 'Maintenance',
    guests: 'Guests',
    leads: 'Leads',
    communications: 'Inbox',
    rates: 'Rates',
    billing: 'Billing',
    quotations: 'Quotations',
    reports: 'Reports',
    marketing: 'Marketing',
    staff: 'Staff',
    documents: 'Documents',
    'audit-log': 'Audit Log',
    settings: 'Settings',
    hotels: 'Hotels',
    website: 'Website'
  };

  // ─── Public Proposal View Handler (Accessible without admin login) ─────────
  if (publicShareKey) {
    if (isPublicQuotationLoading) {
      return (
        <div className="min-h-screen min-h-dvh flex flex-col items-center justify-center bg-slate-900 text-white p-6">
          <div className="w-12 h-12 border-4 border-lime-500 border-t-transparent rounded-full animate-spin mb-4" />
          <h2 className="text-xl font-bold font-serif tracking-wide">BookStayo Luxury Proposals</h2>
          <p className="text-sm text-slate-400 mt-1">Preparing your tailored hotel stay quotation...</p>
        </div>
      );
    }
    if (publicQuotationError || !publicQuotationData?.quotation) {
      return (
        <div className="min-h-screen min-h-dvh flex flex-col items-center justify-center bg-slate-900 text-white p-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center text-2xl mb-4 font-bold">
            !
          </div>
          <h2 className="text-2xl font-bold text-white mb-2 font-serif">Quotation Unavailable or Expired</h2>
          <p className="text-slate-400 max-w-md text-sm mb-6">
            The quotation link you accessed is no longer active, has expired, or is invalid. Please contact the hotel reservation desk for a refreshed proposal.
          </p>
          <button
            onClick={() => {
              window.history.replaceState({}, '', window.location.pathname);
              setPublicShareKey(null);
            }}
            className="px-6 py-2.5 bg-lime-500 hover:bg-lime-400 text-slate-950 font-bold rounded-xl text-sm transition-all cursor-pointer shadow-lg shadow-lime-500/20"
          >
            Go to Portal
          </button>
        </div>
      );
    }
    return (
      <PublicQuotationView
        quotation={publicQuotationData.quotation}
        hotelInfo={publicQuotationData.hotel}
        onClose={() => {
          window.history.replaceState({}, '', window.location.pathname);
          setPublicShareKey(null);
        }}
      />
    );
  }

  // If not logged in as Admin, show the authentication portal
  if (!adminUser) {
    return <AuthPage onLoginSuccess={(admin) => setAdminUser(admin)} />;
  }

  return (
    <div className="crm-shell flex h-dvh max-h-dvh w-full max-w-full overflow-hidden bg-[#f8fafc] text-slate-800 font-sans">
      {/* 1. Left Navigation Sidebar */}
      <Sidebar
        currentModule={currentModule}
        onSelectModule={(id) => {
          if (id === 'communications') openMessages();
          else setCurrentModule(id);
        }}
        unreadNotifs={unreadNotifs}
        unreadMsgs={unreadMsgs}
        adminUser={adminUser}
        onOpenProfile={() => setProfileModalOpen(true)}
        onLogout={handlePromptLogout}
        isOpen={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapse}
      />

      {/* 2. Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Header */}
        <Header
          moduleTitle={moduleTitles[currentModule] || 'BookStayo PMS'}
          mobileTitle={mobileTitles[currentModule] || 'BookStayo'}
          breadcrumbs={`Operations / ${moduleTitles[currentModule] || 'Overview'}`}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenNewBooking={() => { setPreselectedRoomForBooking(null); setNewBookingOpen(true); }}
          onOpenNotifications={() => setNotificationsOpen(prev => !prev)}
          onOpenMessages={openMessages}
          unreadNotifs={unreadNotifs}
          unreadMsgs={unreadMsgs}
          adminUser={adminUser}
          onOpenProfile={() => setProfileModalOpen(true)}
          onLogout={handlePromptLogout}
          hotels={hotels}
          selectedHotelId={selectedHotelId}
          onSelectHotel={(hId) => {
            setSelectedHotelId(hId);
            authStorage.setSelectedHotelId(hId);
            const hotelObj = hotels.find(h => String(h.hotelId) === String(hId) || String(h.id) === String(hId));
            setSelectedHotelName(hotelObj ? hotelObj.name : 'ALL');
            invalidateAll();
          }}
          canCreateBooking={hasPermission(adminUser, 'bookings.create')}
          onToggleNav={() => {
            if (window.innerWidth < 768) {
              setMobileNavOpen(prev => !prev);
            } else {
              toggleSidebarCollapse();
            }
          }}
          onToggleMobileNav={() => setMobileNavOpen(prev => !prev)}
          isSidebarCollapsed={sidebarCollapsed}
        />

        {/* Dynamic Page Rendering */}
        <main className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden px-3 pb-40 pt-3 sm:px-5 sm:pt-5 md:p-6 lg:p-8 custom-scrollbar overscroll-contain">
          {currentModule === 'dashboard' && (
            <DashboardPage
              isLoading={isSummaryLoading}
              summary={currentSummary}
              hotelScopeName={hotelScopeName || (isSuperadmin ? (selectedHotelName !== 'ALL' ? selectedHotelName : 'All Hotels') : (adminUser?.hotelName || 'My Hotel'))}
              hotels={hotels}
              selectedHotelId={selectedHotelId}
              onSelectHotel={(hId) => {
                setSelectedHotelId(hId);
                authStorage.setSelectedHotelId(hId);
                const hotelObj = hotels.find(h => String(h.hotelId) === String(hId) || String(h.id) === String(hId));
                setSelectedHotelName(hotelObj ? hotelObj.name : 'ALL');
                invalidateAll();
              }}
              isSuperadmin={isSuperadmin}
              currentUser={adminUser}
              onSelectBooking={handleOpenBookingDetails}
              onSelectRoom={handleOpenRoomDrawer}
              onResolveAttention={handleResolveAttention}
              onToggleTask={(id) => toggleTaskMutation.mutate(id)}
              onAddTask={() => setNewTaskModalOpen(true)}
              onOpenHousekeeping={() => setCurrentModule('housekeeping')}
              onManageLeads={() => setCurrentModule('leads')}
              onOpenMessages={openMessages}
              onQuickAction={handleQuickAction}
            />
          )}

          {currentModule === 'front-desk' && (
            (isBookingsLoading || isRoomsLoading) ? (
              <TablePageSkeleton title="Front Desk Reception" count={8} />
            ) : (
              <FrontDeskPage
                bookings={currentBookings}
                rooms={currentRooms}
                onOpenCheckIn={(b) => { setSelectedBookingForCheckInOut(b); setCheckInOutModalOpen(true); }}
                onCheckOut={(b) => {
                  const now = new Date();
                  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                  updateBookingMutation.mutate({ id: b.id, data: { recordStay: { action: 'check-out', time } } });
                  showToast.success(`${b.guest} is checked out.`);
                  if (Number(b.balance) > 0) {
                    setSelectedBookingForCheckInOut({ ...b, status: 'CHECKED OUT', checkOutTime: time });
                    setCheckInOutModalOpen(true);
                  }
                }}
                onOpenNewBooking={() => { setPreselectedRoomForBooking(null); setNewBookingOpen(true); }}
                onSelectBooking={handleOpenBookingDetails}
                onSelectRoom={handleOpenRoomDrawer}
              />
            )
          )}

          {currentModule === 'reservations' && (
            isBookingsLoading ? (
              <TablePageSkeleton title="Reservation Management" count={8} />
            ) : (
              <BookingsPage
                bookings={currentBookings}
                hotels={currentHotels}
                onOpenNewBooking={() => { setPreselectedRoomForBooking(null); setNewBookingOpen(true); }}
                onOpenOtaBooking={hasPermission(adminUser, 'bookings.create') ? () => setOtaBookingOpen(true) : null}
                onSelectBooking={openReservation}
                onCancelBooking={(id) => cancelBookingMutation.mutate(id)}
              />
            )
          )}

          {currentModule === 'calendar' && (
            (isRoomsLoading || isBookingsLoading) ? (
              <TablePageSkeleton title="Reservation Calendar" count={8} />
            ) : (
              <CalendarPage
                rooms={currentRooms}
                bookings={currentBookings}
                hotels={currentHotels}
                selectedHotelName={selectedHotelName}
                onSelectHotelName={setSelectedHotelName}
                onSelectBooking={handleOpenBookingDetails}
                onSelectRoom={handleOpenRoomDrawer}
                onOpenNewBooking={(params) => {
                  if (params?.room) {
                    setPreselectedRoomForBooking(params.room);
                  } else {
                    setPreselectedRoomForBooking(null);
                  }
                  if (params?.date) {
                    const checkIn = params.date;
                    const nextDay = new Date(params.date);
                    nextDay.setDate(nextDay.getDate() + 1);
                    const checkOut = nextDay.toISOString().slice(0, 10);
                    setStayDates({ checkIn, checkOut });
                  }
                  setNewBookingOpen(true);
                }}
              />
            )
          )}

          {currentModule === 'hotels' && (
            <HotelsPage
              hotels={currentHotels}
              onOpenInventory={(hotel) => {
                setSelectedHotelName(hotel?.name || 'ALL');
                setCurrentModule('rooms');
              }}
              onBookHotel={(hotel) => {
                const hId = String(hotel?.hotelId || hotel?.id);
                setSelectedHotelId(hId);
                setSelectedHotelName(hotel?.name || 'ALL');
                authStorage.setSelectedHotelId(hId);
                const hotelRooms = currentRooms.filter(r => String(r.hotelId) === hId || (r.hotelName && r.hotelName.toLowerCase() === (hotel?.name || '').toLowerCase()));
                const targetRoom = hotelRooms.find(r => r.status === 'Available') || hotelRooms[0] || null;
                setPreselectedHotelForBooking(hotel);
                setPreselectedRoomForBooking(targetRoom);
                setNewBookingOpen(true);
              }}
            />
          )}

          {currentModule === 'rooms' && (
            isRoomsLoading ? (
              <RoomGridSkeleton />
            ) : (
              <RoomsPage
                rooms={currentRooms}
                hotels={currentHotels}
                selectedHotelName={selectedHotelName}
                onSelectHotelName={setSelectedHotelName}
                stayDates={stayDates}
                onUpdateStayDates={setStayDates}
                onSelectRoom={handleOpenRoomDrawer}
                onBookRoom={(room, dates) => {
                  setPreselectedRoomForBooking(room);
                  if (dates) {
                    setStayDates(prev => ({ ...prev, ...dates }));
                  }
                  setNewBookingOpen(true);
                }}
                onUpdateRoomStatus={(number, status) => updateHousekeepingMutation.mutate({ number, data: { status } })}
                canManageInventory={hasPermission(adminUser, 'rooms.edit')}
                canEditRates={hasPermission(adminUser, 'rates.edit')}
                inventorySaving={saveRoomControlMutation.isPending}
                onSaveRates={(room,rates)=>saveRoomControlMutation.mutateAsync({hotelId:room.hotelId,hotelName:room.hotelName,optionValueId:room.optionValueId,roomType:room.type,roomNumber:room.number,...rates})}
                onToggleSoldOut={(room) => {
                  const total = Math.max(0, Number(room.quantity) || 0);
                  const fullyBooked = Number(room.available) <= 0 && Number(room.blocked || 0) === 0;
                  saveRoomControlMutation.mutate({
                    hotelId: room.hotelId,
                    hotelName: room.hotelName,
                    optionValueId: room.optionValueId,
                    roomType: room.type,
                    roomNumber: room.number,
                    intent: fullyBooked ? 'open' : 'sold-out',
                    soldOut: !fullyBooked,
                    totalRooms: total,
                    availableRooms: fullyBooked ? total : 0,
                    blockedRooms: 0
                  });
                }}
                onSaveInventory={(room, values) => saveRoomControlMutation.mutateAsync({
                  hotelId: room.hotelId,
                  hotelName: room.hotelName,
                  optionValueId: room.optionValueId,
                  roomType: room.type,
                  roomNumber: room.number,
                  intent: 'inventory',
                  soldOut: Number(values.availableRooms) === 0 && Number(values.blockedRooms) === 0,
                  ...values
                })}
              />
            )
          )}

          {currentModule === 'guests' && (
            isGuestsLoading ? (
              <TablePageSkeleton title="Guest Profiles & Loyalty CRM" count={7} />
            ) : (
              <GuestsPage
                guests={guests}
                onSelectGuest={(g) => {}}
                onNewBookingForGuest={(g) => {
                  setPreselectedRoomForBooking(null);
                  setPreselectedGuestForBooking(g);
                  setNewBookingOpen(true);
                }}
              />
            )
          )}

          {currentModule === 'leads' && (
            isLeadsLoading ? (
              <TablePageSkeleton title="Leads & Enquiries CRM" count={6} />
            ) : (
              <LeadsCRMPage
                leadsFunnel={leadsData}
                staff={staff}
                initialSearch={leadSearchQuery}
                onOpenNewLead={() => setNewLeadModalOpen(true)}
                onUpdateLeadStatus={(id, status) => updateLeadMutation.mutate({ id, data: { status } })}
                onUpdateLead={(id, data) => updateLeadMutation.mutate({ id, data })}
                onConvertLeadToBooking={(lead) => {
                  setPreselectedRoomForBooking(null);
                  setPreselectedGuestForBooking({
                    name: lead.clientName,
                    phone: lead.phone,
                    email: lead.email,
                    vip: false
                  });
                  setNewBookingOpen(true);
                  updateLeadMutation.mutate({ id: lead.id, data: { status: 'Booking Converted' } });
                }}
                onCreateQuotationFromLead={(lead) => {
                  setQuotationToEdit({
                    clientName: lead.clientName,
                    clientEmail: lead.email,
                    clientPhone: lead.phone,
                    clientCompany: lead.clientName,
                    roomsCount: lead.roomsNeeded || 1,
                    notes: `Lead #${lead.id} via ${lead.source || 'Direct'} • Target: ${lead.targetDates || 'Upcoming'}`
                  });
                  setQuotationEditorOpen(true);
                }}
              />
            )
          )}

          {currentModule === 'quotations' && (
            isQuotationsLoading ? (
              <TablePageSkeleton title="Hotel Quotations & Proposals" count={6} />
            ) : (
              <QuotationsPage
                quotations={quotations}
                hotels={currentHotels}
                selectedHotelId={selectedHotelId}
                currentUser={adminUser}
                isSuperadmin={isSuperadmin}
                canCreateQuotation={hasPermission(adminUser, 'quotations.create')}
                canEditQuotation={hasPermission(adminUser, 'quotations.edit')}
                canShareQuotation={hasPermission(adminUser, 'quotations.share')}
                canDeleteQuotation={hasPermission(adminUser, 'quotations.delete')}
                canCreateBooking={hasPermission(adminUser, 'bookings.create')}
                onOpenCreate={() => {
                  setQuotationToEdit(null);
                  setQuotationEditorOpen(true);
                }}
                onOpenEdit={(q) => {
                  setQuotationToEdit(q);
                  setQuotationEditorOpen(true);
                }}
                onOpenShare={(q) => {
                  setQuotationToShare(q);
                  setQuotationShareOpen(true);
                }}
                onOpenPreview={(q) => {
                  setQuotationToPreview(q);
                  setQuotationPreviewOpen(true);
                }}
                onDeleteQuotation={(q) => {
                  setQuotationToDelete(q);
                  setQuotationDeleteConfirmOpen(true);
                }}
                onConvertToBooking={(q) => {
                  convertQuotationMutation.mutate(q.id);
                }}
              />
            )
          )}

          {currentModule === 'rates' && (
            isRatesLoading ? (
              <TablePageSkeleton title="Rate Management & Dynamic Yield Pricing" count={6} />
            ) : (
              <RatesPage
                ratesData={ratesData}
                rooms={currentRooms}
                canEditRates={hasPermission(adminUser, 'rates.edit')}
                onSaveRates={(room, rates) => saveRoomControlMutation.mutateAsync({
                  hotelId: room.hotelId,
                  hotelName: room.hotelName,
                  optionValueId: room.optionValueId,
                  roomType: room.type,
                  roomNumber: room.number,
                  ...rates
                })}
                onAddCoupon={(c) => api.createCoupon(c).then(() => queryClient.invalidateQueries({ queryKey: ['rates'] }))}
              />
            )
          )}

          {currentModule === 'billing' && (
            isInvoicesLoading ? (
              <TablePageSkeleton title="Billing, GST Invoices & Payments" count={7} />
            ) : (
              <BillingInvoicesPage
                invoices={invoices}
                hotels={currentHotels}
                selectedHotelId={selectedHotelId}
                onSelectInvoice={(inv) => { setSelectedInvoice(inv); setFolioModalOpen(true); }}
                onEditInvoice={(inv) => { setInvoiceToEdit(inv); setInvoiceEditorOpen(true); }}
                onCreateInvoice={() => { setInvoiceToEdit(null); setInvoiceEditorOpen(true); }}
                onPayInvoice={(inv) => { setSelectedInvoice(inv); setFolioModalOpen(true); }}
                onRefundInvoice={(inv, amount) => refundInvoiceMutation.mutate({ invoiceId: inv.id, amount })}
              />
            )
          )}

          {currentModule === 'housekeeping' && (
            isHousekeepingLoading ? (
              <TablePageSkeleton title="Housekeeping & Room Cleanliness" count={7} />
            ) : (
              <HousekeepingPage
                housekeeping={housekeepingData}
                rooms={housekeepingData.rooms?.length > 0 ? housekeepingData.rooms : currentRooms}
                bookings={currentBookings}
                hotels={currentHotels}
                selectedHotelName={selectedHotelName}
                onSelectHotelName={setSelectedHotelName}
                onSelectBooking={handleOpenBookingDetails}
                onSelectRoom={handleOpenRoomDrawer}
                onUpdateCleanliness={(number, cleanliness) => {
                  const ready = cleanliness === 'Cleaned' || cleanliness === 'Clean' || cleanliness === 'Inspected';
                  updateHousekeepingMutation.mutate({
                    number,
                    data: ready ? { cleanliness, status: 'Available' } : { cleanliness }
                  });
                }}
              />
            )
          )}

          {currentModule === 'maintenance' && (
            isMaintenanceLoading ? (
              <TablePageSkeleton title="Maintenance Desk & Work Orders" count={6} />
            ) : (
              <MaintenancePage
                tickets={maintenanceTickets}
                staff={staff}
                onOpenNewTicket={() => setNewTicketModalOpen(true)}
                onResolveTicket={(id) => resolveTicketMutation.mutate(id)}
                onTechnicianCreated={() => {
                  queryClient.invalidateQueries({ queryKey: ['staff'] });
                }}
              />
            )
          )}

          {currentModule === 'communications' && (
            isMessagesLoading ? (
              <TablePageSkeleton title="Guest Messaging Center" count={6} />
            ) : (
              <CommunicationsPage
                messages={messages}
                bookings={currentBookings}
                guests={hotelScopeName
                  ? guests.filter((g) => currentBookings.some((b) => b.guestId === g.id || b.guest === g.name || b.email === g.email))
                  : guests}
                onSendMessage={(msg) => sendMessageMutation.mutateAsync(msg)}
                focusToken={messageFocus}
                onMarkRead={(ids) => Promise.all(ids.map((id) => api.markMessageRead(id))).then(() => {
                  queryClient.invalidateQueries({ queryKey: ['messages'] });
                  queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
                })}
              />
            )
          )}

          {currentModule === 'reports' && (
            isSummaryLoading ? (
              <TablePageSkeleton title="Reports & KPI Analytics" count={7} />
            ) : (
              <ReportsPage
                stats={currentSummary.stats || {}}
                sources={currentSummary.bookingSources || []}
                hotels={currentHotels}
                isSuperadmin={isSuperadmin}
                currentUser={adminUser}
              />
            )
          )}

          {currentModule === 'marketing' && (
            isBookingsLoading || isRatesLoading ? (
              <TablePageSkeleton title="Marketing & Channel Performance" count={6} />
            ) : (
              <MarketingPage bookings={currentBookings} coupons={ratesData.coupons || []} />
            )
          )}
          {currentModule === 'staff' && (
            <StaffPage
              staff={staff}
              admins={users.length > 0 ? users : admins}
              isSuperadmin={isSuperadmin}
              currentUser={adminUser}
              hotels={currentHotels}
              selectedHotelId={selectedHotelId}
              onSelectHotelId={(hId) => {
                setSelectedHotelId(hId);
                authStorage.setSelectedHotelId(hId);
                const hotelObj = hotels.find(h => String(h.hotelId) === String(hId) || String(h.id) === String(hId));
                setSelectedHotelName(hotelObj ? hotelObj.name : 'ALL');
                invalidateAll();
              }}
              onOpenCreateAdmin={() => { setUserToEdit(null); setUserPermissionsModalOpen(true); }}
              onOpenCreateUser={() => { setUserToEdit(null); setUserPermissionsModalOpen(true); }}
              onEditUser={(u) => { setUserToEdit(u); setUserPermissionsModalOpen(true); }}
              onToggleAdminStatus={(admin, status) => updateUserMutation.mutate({ id: admin.id || admin._id, data: { status } })}
              onMemberCreated={() => {
                queryClient.invalidateQueries({ queryKey: ['staff'] });
                queryClient.invalidateQueries({ queryKey: ['users'] });
                queryClient.invalidateQueries({ queryKey: ['admins'] });
              }}
            />
          )}
          {currentModule === 'website' && hasPermission(adminUser,'hotel_settings.view') && <WebsiteManagerPage adminUser={adminUser}/>}
          {currentModule === 'documents' && <DocumentsPage />}
          {currentModule === 'audit-log' && isSuperadmin && (
            isAuditLoading ? (
              <TablePageSkeleton title="System Audit Logs" count={8} />
            ) : (
              <AuditLogPage logs={auditLogs} />
            )
          )}
          {currentModule === 'settings' && isSuperadmin && (
            <SettingsPage
              hotels={hotels.length ? hotels : (currentSummary.hotel?.hotels || [])}
              onSaveSettings={(payload) => saveSettingsMutation.mutateAsync(payload)}
            />
          )}
        </main>
        <MobileTabBar
          currentModule={currentModule}
          adminUser={adminUser}
          onSelectModule={(id) => {
            if (id === 'communications') openMessages();
            else setCurrentModule(id);
          }}
          onOpenMore={() => setMobileNavOpen(true)}
          unread={unreadMsgs}
        />
        {hasPermission(adminUser, 'bookings.create') && (
          <button
            type="button"
            onClick={() => { setPreselectedRoomForBooking(null); setNewBookingOpen(true); }}
            className="crm-fab fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#84cc16] text-slate-950 shadow-lg shadow-lime-700/30 active:scale-95 md:hidden"
            aria-label="New reservation"
          >
            <Plus className="h-6 w-6" strokeWidth={2.4} />
          </button>
        )}
      </div>

      {/* 3. Global Search Overlay (Cmd+K) */}
      <GlobalSearchOverlay
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectBooking={handleOpenBookingDetails}
        onSelectRoom={handleOpenRoomDrawer}
        onSelectInvoice={(inv) => { setSelectedInvoice(inv); setFolioModalOpen(true); }}
        onSelectQuotation={(qt) => {
          setQuotationToEdit(qt);
          setQuotationEditorOpen(true);
        }}
      />

      {/* 4. Notification Panel Overlay */}
      <NotificationPanel
        isOpen={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={currentSummary.notifications || []}
        onMarkAllRead={() => markNotifsReadMutation.mutate()}
        onSelectNotification={handleSelectNotification}
      />

      {/* 5. Room Drawer Slide-Over */}
      <RoomDrawer
        isOpen={roomDrawerOpen}
        onClose={() => setRoomDrawerOpen(false)}
        room={currentRooms.find(r=>r.number===selectedRoom?.number)||selectedRoom}
        canEditRates={hasPermission(adminUser, 'rates.edit')}
        onSaveRates={(room,rates)=>saveRoomControlMutation.mutateAsync({hotelId:room.hotelId,hotelName:room.hotelName,optionValueId:room.optionValueId,roomType:room.type,roomNumber:room.number,...rates})}
        stayDates={stayDates}
        onMarkClean={(number, cleanliness) => {
          updateHousekeepingMutation.mutate({ number, data: { cleanliness } });
        }}
        onAssignRoom={(room) => {
          setRoomDrawerOpen(false);
          setPreselectedRoomForBooking(room);
          setNewBookingOpen(true);
        }}
        onCreateTicket={(room) => {
          setRoomDrawerOpen(false);
          setNewTicketModalOpen(true);
        }}
        onCheckInGuest={(room) => {
          setRoomDrawerOpen(false);
          const b = (Array.isArray(bookings) ? bookings : []).find(bk => bk.roomNumber === room.number);
          if (b) {
            setSelectedBookingForCheckInOut(b);
            setCheckInOutModalOpen(true);
          }
        }}
        onViewBooking={(resId) => {
          setRoomDrawerOpen(false);
          const b = (Array.isArray(bookings) ? bookings : []).find(bk => bk.id === resId || bk.code === resId);
          if (b) {
            setSelectedBookingForCheckInOut(b);
            setCheckInOutModalOpen(true);
          }
        }}
      />

      {/* 6. New Booking Wizard Modal */}
      <OtaBookingModal
        isOpen={otaBookingOpen}
        onClose={() => setOtaBookingOpen(false)}
        onSubmit={(data) => createOtaBookingMutation.mutateAsync(data)}
        rooms={currentRooms}
        hotels={currentHotels}
        currentUser={adminUser}
        isSuperadmin={isSuperadmin}
      />

      <NewBookingModal
        isOpen={newBookingOpen}
        onClose={() => {
          setNewBookingOpen(false);
          setPreselectedRoomForBooking(null);
          setPreselectedGuestForBooking(null);
          setPreselectedHotelForBooking(null);
        }}
        onSubmit={(data) => createBookingMutation.mutateAsync(data)}
        rooms={apiRooms}
        hotels={currentHotels}
        staff={staff}
        onStaffCreated={() => queryClient.invalidateQueries({ queryKey: ['staff'] })}
        preselectedRoom={preselectedRoomForBooking}
        preselectedGuest={preselectedGuestForBooking}
        preselectedHotel={preselectedHotelForBooking}
        initialDates={stayDates}
        currentUser={adminUser}
        isSuperadmin={isSuperadmin}
      />

      {/* 7. Check-in & Check-out Desk Modal */}
      <ReservationDetailModal
        isOpen={reservationOpen}
        onClose={() => setReservationOpen(false)}
        booking={selectedReservation}
        hotels={currentHotels}
        onRecordStay={(id, recordStay) => updateBookingMutation.mutateAsync({ id, data: { recordStay } })}
      />

      <CheckInOutModal
        isOpen={checkInOutModalOpen}
        onClose={() => setCheckInOutModalOpen(false)}
        booking={selectedBookingForCheckInOut}
        onConfirmCheckIn={(b) => updateBookingMutation.mutateAsync({ id: b.id, data: { status: 'CHECKED IN' } })}
        onConfirmCheckOut={(b) => {
          const now = new Date();
          const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
          updateBookingMutation.mutate({ id: b.id, data: { recordStay: { action: 'check-out', time } } });
        }}
        onLogPayment={(invoiceId, amt, mode) => payInvoiceMutation.mutate({ invoiceId, amount: amt, paymentMethod: mode })}
      />

      {/* 8. Quick Folio / GST Invoice Modal */}
      <QuickFolioModal
        isOpen={folioModalOpen}
        onClose={() => setFolioModalOpen(false)}
        invoice={selectedInvoice}
        hotels={hotels}
        onEditInvoice={(inv) => {
          setFolioModalOpen(false);
          setInvoiceToEdit(inv);
          setInvoiceEditorOpen(true);
        }}
        onPayBalance={(inv) => payInvoiceMutation.mutate({ invoiceId: inv.id, amount: inv.balance, paymentMethod: 'Cash' })}
        onPaymentCompleted={() => {
          queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
          queryClient.invalidateQueries({ queryKey: ['invoices'] });
          queryClient.invalidateQueries({ queryKey: ['bookings'] });
          queryClient.invalidateQueries({ queryKey: ['auditLogs'] });
          queryClient.invalidateQueries({ queryKey: ['payments'] });
        }}
      />

      {/* 9. New Lead Modal */}
      <NewLeadModal
        isOpen={newLeadModalOpen}
        onClose={() => setNewLeadModalOpen(false)}
        staff={staff}
        hotels={currentHotels}
        isSuperadmin={isSuperadmin}
        currentUser={adminUser}
        selectedHotelId={selectedHotelId}
        onStaffCreated={() => queryClient.invalidateQueries({ queryKey: ['staff'] })}
        onSubmit={(lead) => createLeadMutation.mutate(lead)}
      />

      {/* 9.5. New Urgent PMS Task Modal */}
      <NewTaskModal
        isOpen={newTaskModalOpen}
        onClose={() => setNewTaskModalOpen(false)}
        onSubmit={(task) => createTaskMutation.mutateAsync(task)}
      />

      {/* 10. New Maintenance Ticket Modal */}
      <NewTicketModal
        isOpen={newTicketModalOpen}
        onClose={() => setNewTicketModalOpen(false)}
        rooms={currentRooms}
        hotels={currentHotels}
        staff={staff}
        preselectedRoom={preselectedRoomForBooking}
        onTechnicianCreated={() => {
          queryClient.invalidateQueries({ queryKey: ['staff'] });
        }}
        onSubmit={(ticket) => {
          createTicketMutation.mutate(ticket, {
            onSuccess: () => {
              showToast.success(`Maintenance ticket for ${ticket.room} dispatched!`);
            },
            onError: (err) => {
              showToast.error(err.message || 'Failed to dispatch maintenance ticket');
            }
          });
        }}
      />

      {/* 11. User Profile & Complete Details Modal */}
      <UserProfileModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        adminUser={adminUser}
        onProfileUpdated={(updatedAdmin) => {
          setAdminUser(updatedAdmin);
          queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
          queryClient.invalidateQueries({ queryKey: ['auditLogs'] });
        }}
      />

      <NewAdminModal
        isOpen={newAdminOpen}
        onClose={() => setNewAdminOpen(false)}
        hotels={hotels}
        onSubmit={(data) => createAdminMutation.mutateAsync(data)}
      />

      {/* 12. Hotel-Wise Editable GST Invoice Modal */}
      <InvoiceEditorModal
        isOpen={invoiceEditorOpen}
        onClose={() => setInvoiceEditorOpen(false)}
        invoice={invoiceToEdit}
        hotels={hotels}
        selectedHotelId={selectedHotelId !== 'ALL' ? selectedHotelId : (adminUser?.hotelId || 1)}
        onSave={(data) => {
          if (invoiceToEdit?.id) {
            updateInvoiceMutation.mutate({ id: invoiceToEdit.id, data });
          } else {
            createInvoiceMutation.mutate(data);
          }
        }}
        isSaving={createInvoiceMutation.isPending || updateInvoiceMutation.isPending}
      />

      {/* 13. Granular Roles & Permissions Modal */}
      <UserPermissionsModal
        isOpen={userPermissionsModalOpen}
        onClose={() => setUserPermissionsModalOpen(false)}
        user={userToEdit}
        currentUser={adminUser}
        hotels={hotels}
        onSave={(data) => {
          const userId = userToEdit?.id || userToEdit?._id;
          if (userId) {
            updateUserMutation.mutate({ id: userId, data });
          } else {
            createUserMutation.mutate(data);
          }
        }}
        isSaving={createUserMutation.isPending || updateUserMutation.isPending}
      />

      {/* 13.5 Hotel-Wise Customizable Quotation Editor Modal */}
      <QuotationEditorModal
        isOpen={quotationEditorOpen}
        onClose={() => {
          setQuotationEditorOpen(false);
          setQuotationToEdit(null);
        }}
        quotation={quotationToEdit}
        hotels={hotels}
        selectedHotelId={selectedHotelId !== 'ALL' ? selectedHotelId : (adminUser?.hotelId || 1)}
        currentUser={adminUser}
        onSave={(data) => {
          if (quotationToEdit?.id) {
            updateQuotationMutation.mutate({ id: quotationToEdit.id, data });
          } else {
            createQuotationMutation.mutate(data);
          }
        }}
        isSaving={createQuotationMutation.isPending || updateQuotationMutation.isPending}
      />

      {/* 13.6 Quotation Multi-Channel Share Modal */}
      <QuotationShareModal
        isOpen={quotationShareOpen}
        onClose={() => {
          setQuotationShareOpen(false);
          setQuotationToShare(null);
        }}
        quotation={quotationToShare}
        onOpenPreview={(q) => {
          setQuotationShareOpen(false);
          setQuotationToPreview(q);
          setQuotationPreviewOpen(true);
        }}
      />

      {/* 13.7 Full Screen / Modal Proposal Preview */}
      {quotationPreviewOpen && quotationToPreview && (
        <PublicQuotationView
          quotation={quotationToPreview}
          hotelInfo={hotels.find(h => Number(h.hotelId || h.id) === Number(quotationToPreview.hotelId)) || null}
          isModal={true}
          onClose={() => {
            setQuotationPreviewOpen(false);
            setQuotationToPreview(null);
          }}
        />
      )}

      {/* 13.8 Quotation Delete Confirmation Dialog */}
      <ConfirmationModal
        isOpen={quotationDeleteConfirmOpen}
        onClose={() => {
          setQuotationDeleteConfirmOpen(false);
          setQuotationToDelete(null);
        }}
        onConfirm={() => {
          if (quotationToDelete?.id) {
            deleteQuotationMutation.mutate(quotationToDelete.id);
          }
        }}
        isLoading={deleteQuotationMutation.isPending}
        title={`Delete Quotation #${quotationToDelete?.id}?`}
        message={`Are you sure you want to delete this quotation for "${quotationToDelete?.clientName || 'Guest'}"? This action cannot be undone.`}
        confirmText="Delete Quotation"
        cancelText="Keep Quotation"
        type="delete"
        variant="danger"
      />

      {/* 14. Sign Out Confirmation Dialog */}
      <ConfirmationModal
        isOpen={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={handleConfirmLogout}
        isLoading={isLoggingOut}
        title="Sign Out of BookStayo?"
        message="Are you sure you want to log out? Your active session will be ended and you will need to sign in again to access the dashboard."
        confirmText="Yes, Log Out"
        cancelText="Stay Signed In"
        type="logout"
        variant="warning"
      />

      {/* Global Toast Notification System */}
      <ToastContainer />
    </div>
  );
}
