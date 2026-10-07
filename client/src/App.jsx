import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, authStorage } from './api/client';
import { AuthPage } from './pages/AuthPage';

// Layout components
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';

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
import { HotelsPage } from './pages/HotelsPage';

// Overlays & Drawers
import { GlobalSearchOverlay } from './components/overlays/GlobalSearchOverlay';
import { NotificationPanel } from './components/overlays/NotificationPanel';
import { RoomDrawer } from './components/overlays/RoomDrawer';
import { NewBookingModal } from './components/overlays/NewBookingModal';
import { CheckInOutModal } from './components/overlays/CheckInOutModal';
import { QuickFolioModal } from './components/overlays/QuickFolioModal';
import { NewLeadModal } from './components/overlays/NewLeadModal';
import { NewTicketModal } from './components/overlays/NewTicketModal';
import { UserProfileModal } from './components/overlays/UserProfileModal';
import { NewAdminModal } from './components/overlays/NewAdminModal';
import { InvoiceEditorModal } from './components/overlays/InvoiceEditorModal';
import { UserPermissionsModal } from './components/overlays/UserPermissionsModal';
import { NewTaskModal } from './components/overlays/NewTaskModal';
import { hasPermission } from './utils/permissions';
import { TablePageSkeleton, RoomGridSkeleton } from './components/common/Skeleton';
import { ConfirmationModal } from './components/common/ConfirmationModal';
import { ToastContainer, showToast } from './components/common/Toast';

export default function App() {
  const queryClient = useQueryClient();
  const [currentModule, setCurrentModule] = useState('dashboard');

  // ─── Admin Authentication State ───────────────────────────────────────────
  const [adminUser, setAdminUser] = useState(() => {
    const token = authStorage.getToken();
    const admin = authStorage.getAdmin();
    return (token && admin) ? admin : null;
  });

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
  const [preselectedRoomForBooking, setPreselectedRoomForBooking] = useState(null);
  const [preselectedGuestForBooking, setPreselectedGuestForBooking] = useState(null);
  const [preselectedHotelForBooking, setPreselectedHotelForBooking] = useState(null);
  const [checkInOutModalOpen, setCheckInOutModalOpen] = useState(false);
  const [selectedBookingForCheckInOut, setSelectedBookingForCheckInOut] = useState(null);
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
  const [selectedHotelId, setSelectedHotelId] = useState(() => authStorage.getSelectedHotelId() || 'ALL');
  const [selectedHotelName, setSelectedHotelName] = useState('ALL');
  const [stayDates, setStayDates] = useState(() => {
    const today = new Date().toISOString().split('T')[0];
    const checkout = new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0];
    return { checkIn: today, checkOut: checkout, nights: 2 };
  });

  const isSuperadmin = String(adminUser?.role || '').toLowerCase().replace(/\s+/g, '') === 'superadmin' || Boolean(adminUser?.isOwner);
  const activeHotelFilter = isSuperadmin
    ? (selectedHotelId !== 'ALL' ? selectedHotelId : undefined)
    : (adminUser?.hotelId ? String(adminUser.hotelId) : undefined);

  // ─── React Query — Primary Dashboard Summary (Optimized with enabled) ─────
  const { data: summary, isLoading: isSummaryLoading, error } = useQuery({
    queryKey: ['dashboardSummary', activeHotelFilter],
    queryFn: () => api.getDashboardSummary(activeHotelFilter ? { hotelId: activeHotelFilter } : {}),
    enabled: !!adminUser,
    refetchInterval: 30000, // auto-refresh every 30s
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
    enabled: !!adminUser && (currentModule === 'rooms' || currentModule === 'calendar' || currentModule === 'frontdesk' || currentModule === 'housekeeping'),
    staleTime: 20000
  });

  // Bookings — dedicated query with filter support (lazy loaded for relevant views)
  const { data: bookings = [], isLoading: isBookingsLoading } = useQuery({
    queryKey: ['bookings', activeHotelFilter],
    queryFn: () => api.getBookings(activeHotelFilter ? { hotelId: activeHotelFilter } : {}),
    enabled: !!adminUser && (currentModule === 'bookings' || currentModule === 'calendar' || currentModule === 'frontdesk' || currentModule === 'housekeeping'),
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
    enabled: !!adminUser && (currentModule === 'billing' || currentModule === 'frontdesk'),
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
    enabled: !!adminUser && currentModule === 'rates',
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


  // ─── Mutations ────────────────────────────────────────────────────────────

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
    queryClient.invalidateQueries({ queryKey: ['bookings'] });
    queryClient.invalidateQueries({ queryKey: ['rooms'] });
    queryClient.invalidateQueries({ queryKey: ['hotels'] });
    queryClient.invalidateQueries({ queryKey: ['invoices'] });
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
    }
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
      queryClient.invalidateQueries({ queryKey: ['leads'] });
    }
  });

  // Lead status update — WIRED to real API
  const updateLeadMutation = useMutation({
    mutationFn: ({ id, data }) => api.updateLead(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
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
    mutationFn: api.updateSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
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

    // Check for Booking ID pattern (e.g. BK-10488, BK-10501, BK-10842)
    const bkMatch = (title + ' ' + desc).match(/\b(BK-\d+)\b/i);
    const orderIdMatch = (title + ' ' + desc).match(/\border\s*#?(\d+)\b/i);

    // Check for Room pattern (e.g. Room 305, Room 402, Room 112, Room 201)
    const roomMatch = (title + ' ' + desc).match(/Room\s+([A-Za-z0-9-]+)/i);

    if (bkMatch || orderIdMatch) {
      const targetBkId = bkMatch ? bkMatch[1].toUpperCase() : null;
      const targetOrderId = orderIdMatch ? orderIdMatch[1] : null;

      const allBk = bookings.length > 0 ? bookings : (currentSummary.todaysBookings || []);
      const found = allBk.find(b =>
        (targetBkId && b.id?.toUpperCase() === targetBkId) ||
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
      setCurrentModule('communications');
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
      status: 'Available',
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
  const allBookings = bookings.length > 0 ? bookings : (currentSummary.todaysBookings || []);
  const currentBookings = (hotelScopeId || hotelScopeName)
    ? allBookings.filter(isHotelMatch)
    : allBookings;
  const unreadNotifs = (currentSummary.notifications || []).filter(n => n.unread).length || 0;
  const unreadMsgs = (currentSummary.guestMessages || []).filter(m => m.unread).length || 0;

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
    'reports': 'Reports & Yield Analytics',
    'marketing': 'Marketing & UTM Tracking',
    'staff': 'Staff Management & Permissions',
    'documents': 'Document Archive & Guest IDs',
    'audit-log': 'System Audit Log',
    'settings': 'Hotel Settings',
    'hotels': 'Hotels'
  };

  // If not logged in as Admin, show the authentication portal
  if (!adminUser) {
    return <AuthPage onLoginSuccess={(admin) => setAdminUser(admin)} />;
  }

  return (
    <div className="flex h-screen h-dvh max-h-screen w-full max-w-full overflow-hidden bg-[#f8fafc] text-slate-800 font-sans">
      {/* 1. Left Navigation Sidebar */}
      <Sidebar
        currentModule={currentModule}
        onSelectModule={setCurrentModule}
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
          breadcrumbs={`Operations / ${moduleTitles[currentModule] || 'Overview'}`}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenNewBooking={() => { setPreselectedRoomForBooking(null); setNewBookingOpen(true); }}
          onOpenNotifications={() => setNotificationsOpen(prev => !prev)}
          onOpenMessages={() => setCurrentModule('communications')}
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
        <main className="flex-1 p-3 sm:p-5 md:p-6 lg:p-8 overflow-y-auto overflow-x-hidden min-h-0 min-w-0 custom-scrollbar overscroll-contain">
          {currentModule === 'dashboard' && (
            <DashboardPage
              isLoading={isSummaryLoading}
              summary={currentSummary}
              onSelectBooking={handleOpenBookingDetails}
              onSelectRoom={handleOpenRoomDrawer}
              onResolveAttention={handleResolveAttention}
              onToggleTask={(id) => toggleTaskMutation.mutate(id)}
              onAddTask={() => setNewTaskModalOpen(true)}
              onOpenHousekeeping={() => setCurrentModule('housekeeping')}
              onManageLeads={() => setCurrentModule('leads')}
              onOpenMessages={() => setCurrentModule('communications')}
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
                onSelectBooking={handleOpenBookingDetails}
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
              onOpenHotel={(hotel) => {
                const hId = String(hotel?.hotelId || hotel?.id || 'ALL');
                setSelectedHotelId(hId);
                setSelectedHotelName(hotel?.name || 'ALL');
                authStorage.setSelectedHotelId(hId);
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
                onOpenNewLead={() => setNewLeadModalOpen(true)}
                onUpdateLeadStatus={(id, status) => updateLeadMutation.mutate({ id, data: { status } })}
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
              />
            )
          )}

          {currentModule === 'rates' && (
            isRatesLoading ? (
              <TablePageSkeleton title="Rate Management & Dynamic Yield Pricing" count={6} />
            ) : (
              <RatesPage
                ratesData={ratesData}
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
                  const status = cleanliness === 'Clean' || cleanliness === 'Inspected' ? 'Available' : cleanliness === 'Dirty' ? 'Dirty' : 'Dirty';
                  updateHousekeepingMutation.mutate({ number, data: { cleanliness, status } });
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
              />
            )
          )}

          {currentModule === 'marketing' && <MarketingPage />}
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
              onToggleAdminStatus={(admin, status) => updateUserMutation.mutate({ id: admin.id, data: { status } })}
              onMemberCreated={() => {
                queryClient.invalidateQueries({ queryKey: ['staff'] });
                queryClient.invalidateQueries({ queryKey: ['users'] });
                queryClient.invalidateQueries({ queryKey: ['admins'] });
              }}
            />
          )}
          {currentModule === 'documents' && <DocumentsPage />}
          {currentModule === 'audit-log' && isSuperadmin && (
            isAuditLoading ? (
              <TablePageSkeleton title="System Audit Logs" count={8} />
            ) : (
              <AuditLogPage logs={auditLogs} />
            )
          )}
          {currentModule === 'settings' && isSuperadmin && (
            isSummaryLoading ? (
              <TablePageSkeleton title="Hotel Master Settings" count={5} />
            ) : (
              <SettingsPage
                hotel={currentSummary.hotel || {}}
                onSaveSettings={(data) => saveSettingsMutation.mutate(data)}
              />
            )
          )}
        </main>
      </div>

      {/* 3. Global Search Overlay (Cmd+K) */}
      <GlobalSearchOverlay
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectBooking={handleOpenBookingDetails}
        onSelectRoom={handleOpenRoomDrawer}
        onSelectInvoice={(inv) => { setSelectedInvoice(inv); setFolioModalOpen(true); }}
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
        room={selectedRoom}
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
          const allBookings = bookings.length > 0 ? bookings : (summary?.todaysBookings || []);
          const b = allBookings.find(bk => bk.roomNumber === room.number);
          if (b) {
            setSelectedBookingForCheckInOut(b);
            setCheckInOutModalOpen(true);
          }
        }}
        onViewBooking={(resId) => {
          setRoomDrawerOpen(false);
          const allBookings = bookings.length > 0 ? bookings : (summary?.todaysBookings || []);
          const b = allBookings.find(bk => bk.id === resId);
          if (b) {
            setSelectedBookingForCheckInOut(b);
            setCheckInOutModalOpen(true);
          }
        }}
      />

      {/* 6. New Booking Wizard Modal */}
      <NewBookingModal
        isOpen={newBookingOpen}
        onClose={() => {
          setNewBookingOpen(false);
          setPreselectedRoomForBooking(null);
          setPreselectedGuestForBooking(null);
          setPreselectedHotelForBooking(null);
        }}
        onSubmit={(data) => createBookingMutation.mutateAsync(data)}
        rooms={currentRooms}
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
      <CheckInOutModal
        isOpen={checkInOutModalOpen}
        onClose={() => setCheckInOutModalOpen(false)}
        booking={selectedBookingForCheckInOut}
        onConfirmCheckIn={(b) => updateBookingMutation.mutateAsync({ id: b.id, data: { status: 'CHECKED IN' } })}
        onConfirmCheckOut={(b) => updateBookingMutation.mutateAsync({ id: b.id, data: { status: 'CHECKED OUT' } })}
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
