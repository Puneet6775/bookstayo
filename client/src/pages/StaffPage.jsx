import React, { useState } from 'react';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import {
  Plus,
  Mail,
  Phone,
  Building2,
  UserPlus,
  Filter,
  Briefcase,
  Crown,
  ShieldCheck,
  User,
  Key,
  Edit,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { AddTeamMemberModal } from '../components/overlays/AddTeamMemberModal';
import { ConfirmationModal } from '../components/common/ConfirmationModal';

export function StaffPage({
  staff = [],
  admins = [],
  isSuperadmin = false,
  currentUser = null,
  hotels = [],
  selectedHotelId = 'ALL',
  onSelectHotelId,
  onOpenCreateAdmin,
  onOpenCreateUser,
  onEditUser,
  onToggleAdminStatus,
  onMemberCreated
}) {
  const isHotelAdmin = currentUser?.role === 'Admin';
  const [activeDepartment, setActiveDepartment] = useState('ALL');
  const [hotelFilter, setHotelFilter] = useState(() => selectedHotelId || 'ALL');
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [memberToToggle, setMemberToToggle] = useState(null);

  // Sync hotelFilter with global selectedHotelId
  React.useEffect(() => {
    if (selectedHotelId) {
      setHotelFilter(selectedHotelId);
    }
  }, [selectedHotelId]);

  const handleHotelChange = (newHId) => {
    setHotelFilter(newHId);
    if (onSelectHotelId) {
      onSelectHotelId(newHId);
    }
  };

  // Map users/admins
  const crmAdmins = admins.map((admin) => ({
    id: admin.id || admin._id,
    name: admin.name,
    role: admin.role,
    isOwner: Boolean(admin.isOwner || String(admin.role).toLowerCase() === 'superadmin'),
    hotelId: admin.hotelId,
    tenantId: admin.tenantId,
    hotelName: admin.hotelName,
    designation: admin.designation || (admin.role === 'Admin' ? 'Hotel Administrator' : 'Platform Owner'),
    department: admin.hotelName || admin.department || 'Management',
    email: admin.email,
    phone: admin.phone || '—',
    status: admin.status || 'Active',
    permissions: Array.isArray(admin.permissions) ? admin.permissions : [],
    isCrmAdmin: true,
    rawUser: admin
  }));

  const operationalStaff = staff.map((s) => ({
    id: s.id || s._id,
    name: s.name,
    role: s.role || 'Employee',
    isOwner: false,
    hotelId: s.hotelId,
    tenantId: s.tenantId,
    hotelName: s.hotelName,
    designation: s.role || 'Operations Staff',
    department: s.department || 'Operations',
    email: s.email,
    phone: s.phone || '—',
    status: s.status || 'Active',
    permissions: Array.isArray(s.permissions) ? s.permissions : [],
    isCrmAdmin: false,
    rawUser: s
  }));

  // Deduplicate by email/id
  const seen = new Set();
  const allStaffMembers = [...crmAdmins, ...operationalStaff].filter((item) => {
    const key = (item.email || item.name || '').toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Effective hotel scope
  const effectiveHotelId = isSuperadmin
    ? hotelFilter
    : (currentUser?.hotelId != null ? String(currentUser.hotelId) : 'ALL');

  // Strict Hotel-Wise Filtering
  const hotelScopedMembers = allStaffMembers.filter(s => {
    if (!isSuperadmin) {
      // Hotel Admin or Employee: MUST only see staff belonging to their assigned hotel!
      if (s.isOwner) return false;
      const myHotelId = currentUser?.hotelId != null ? String(currentUser.hotelId) : null;
      const myTenantId = currentUser?.tenantId || (myHotelId ? `HTL-${myHotelId.padStart(3, '0')}` : null);
      if (myHotelId != null) {
        return String(s.hotelId) === myHotelId || (myTenantId && s.tenantId === myTenantId);
      }
      return false;
    } else {
      // Superadmin: filter if a specific hotel is chosen
      if (effectiveHotelId !== 'ALL') {
        if (s.isOwner) return false;
        return String(s.hotelId) === String(effectiveHotelId);
      }
      return true;
    }
  });

  const departmentTabs = [
    { id: 'ALL', label: 'All Users & Staff', count: hotelScopedMembers.length },
    { id: 'Admin', label: 'Hotel Admins', count: hotelScopedMembers.filter(s => s.role === 'Admin' || s.isOwner).length },
    { id: 'Front Desk', label: 'Front Desk', count: hotelScopedMembers.filter(s => s.department?.includes('Front Desk') || s.designation?.toLowerCase().includes('desk') || s.role?.toLowerCase().includes('desk')).length },
    { id: 'Sales', label: 'Sales & Revenue', count: hotelScopedMembers.filter(s => s.department === 'Sales' || s.designation?.toLowerCase().includes('sales')).length },
    { id: 'Housekeeping', label: 'Housekeeping', count: hotelScopedMembers.filter(s => s.department === 'Housekeeping' || s.designation?.toLowerCase().includes('housekeeping')).length },
    { id: 'Maintenance', label: 'Maintenance', count: hotelScopedMembers.filter(s => s.department === 'Maintenance' || s.designation?.toLowerCase().includes('technician')).length }
  ];

  const filteredMembers = hotelScopedMembers.filter(s => {
    // Department / Category filter
    if (activeDepartment === 'ALL') return true;
    if (activeDepartment === 'Admin') return s.role === 'Admin' || s.isOwner;
    if (activeDepartment === 'Sales') return s.department === 'Sales' || s.designation?.toLowerCase().includes('sales');
    if (activeDepartment === 'Front Desk') return s.department?.includes('Front Desk') || s.designation?.toLowerCase().includes('desk');
    if (activeDepartment === 'Maintenance') return s.department === 'Maintenance' || s.designation?.toLowerCase().includes('technician');
    if (activeDepartment === 'Housekeeping') return s.department === 'Housekeeping' || s.designation?.toLowerCase().includes('housekeeping');
    return true;
  });

  const handleOpenAdd = () => {
    if (onOpenCreateUser) {
      onOpenCreateUser();
    } else if (onOpenCreateAdmin) {
      onOpenCreateAdmin();
    } else {
      setShowAddMemberModal(true);
    }
  };

  return (
    <div className="space-y-6 pb-12 text-left">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Hotel Users, Roles & Permissions</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-lime-100 text-lime-800 border border-lime-300">
              Hotel-Wise RBAC
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            {isSuperadmin
              ? '👑 Platform Superadmin (Group Owner) manages all properties, Hotel Admins, and overall role matrices'
              : `🛡️ Hotel Administrator is supreme for ${currentUser?.hotelName || 'this property'} and can manage all staff and operations`}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            icon={UserPlus}
            size="sm"
            onClick={() => setShowAddMemberModal(true)}
            className="text-xs font-bold"
          >
            + Team Member
          </Button>

          <Button
            variant="primary"
            icon={Plus}
            size="sm"
            onClick={handleOpenAdd}
            className="font-bold shadow-xs shadow-lime-200 text-xs"
          >
            + Add Hotel User & Role
          </Button>
        </div>
      </div>

      {/* 2. Hotel Admin Supreme Banner (when logged in as Hotel Admin) */}
      {!isSuperadmin && (
        <div className="p-4 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200/80 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-2xs">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-800 text-base font-bold shrink-0">
              🛡️
            </div>
            <div>
              <p className="font-extrabold text-emerald-950 text-sm flex items-center gap-2">
                <span>Supreme Control: {currentUser?.hotelName || 'Assigned Hotel'}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-200/70 text-emerald-900 font-bold">
                  Tenant #{currentUser?.hotelId || '001'}
                </span>
              </p>
              <p className="text-[11px] text-emerald-700 font-medium">
                As the Hotel Administrator, you belong to this hotel and have supreme authority to manage all staff, front desk employees, room inventories, bookings, and billing for this property.
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-emerald-700 text-white font-extrabold text-[10px] uppercase tracking-wider shrink-0 shadow-xs self-start sm:self-auto">
            🛡️ Supreme Hotel Admin
          </span>
        </div>
      )}

      {/* 3. Filter Bar (Department Tabs & Hotel Selector for Superadmin) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
          {departmentTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveDepartment(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                activeDepartment === tab.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span>{tab.label}</span>
              <span className={`ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] ${
                activeDepartment === tab.id ? 'bg-slate-800 text-lime-400' : 'bg-slate-100 text-slate-500'
              }`}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {isSuperadmin && hotels.length > 0 && (
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs self-start sm:self-auto shrink-0 shadow-2xs">
            <Building2 className="w-3.5 h-3.5 text-lime-700" />
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Property:</span>
            <select
              value={hotelFilter}
              onChange={(e) => handleHotelChange(e.target.value)}
              className="bg-transparent text-xs font-extrabold text-slate-900 outline-none cursor-pointer pr-1"
            >
              <option value="ALL">🏢 All Hotels (Group View)</option>
              {hotels.map(h => (
                <option key={h.hotelId || h.id} value={String(h.hotelId || h.id)}>
                  🏨 {h.name} (#{h.hotelId || h.id})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Staff & User Cards Grid */}

      {/* Staff & User Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredMembers.map((s) => {
          const isOwner = s.isOwner;
          const isAdmin = s.role === 'Admin';
          const permCount = s.permissions?.length || 0;

          return (
            <div
              key={s.id}
              className={`p-5 bg-white rounded-2xl border transition-all space-y-3 relative group ${
                isOwner
                  ? 'border-amber-300/80 shadow-sm bg-gradient-to-b from-amber-50/20 to-white'
                  : 'border-slate-200/80 shadow-2xs hover:shadow-card'
              }`}
            >
              {/* Card Top: Avatar, Name, Role Badge */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-extrabold text-xs shrink-0 shadow-xs text-white ${
                    isOwner
                      ? 'bg-gradient-to-br from-amber-500 to-amber-700'
                      : isAdmin
                      ? 'bg-gradient-to-br from-slate-800 to-slate-950'
                      : 'bg-gradient-to-br from-lime-600 to-emerald-700'
                  }`}>
                    {isOwner ? (
                      <Crown className="w-5 h-5 text-amber-200" />
                    ) : (
                      String(s.name || 'U').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-extrabold text-slate-900 text-sm truncate flex items-center gap-1.5">
                      <span>{s.name}</span>
                      {isOwner && (
                        <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" title="Single Superadmin Owner" />
                      )}
                    </h4>
                    <p className="text-xs text-slate-500 font-semibold truncate">
                      {s.designation || (isOwner ? 'Platform Owner / Hotel Group' : isAdmin ? 'Hotel Administrator' : 'Staff Member')}
                    </p>
                  </div>
                </div>

                {/* Role Pill with Specific Symbols */}
                {isOwner ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300 shrink-0 flex items-center gap-1">
                    <Crown className="w-3 h-3 text-amber-600" />
                    👑 Superadmin Owner
                  </span>
                ) : isAdmin ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300 shrink-0 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-emerald-700" />
                    🛡️ Supreme Hotel Admin
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-900 border border-blue-200 shrink-0 flex items-center gap-1">
                    <User className="w-3 h-3 text-blue-600" />
                    👤 Hotel Staff
                  </span>
                )}
              </div>

              {/* Hotel Tenant & Particulars Box */}
              <div className="p-3 bg-slate-50 rounded-xl space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-400">Assigned Hotel:</span>
                  <span className="font-bold text-slate-900 truncate flex items-center gap-1">
                    <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                    {isOwner ? (
                      <span className="text-amber-800 font-black">All Properties (Owner)</span>
                    ) : (
                      <span>{s.hotelName || `Hotel #${s.hotelId || '1'}`}</span>
                    )}
                  </span>
                </div>

                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-400">Email (Login):</span>
                  <span className="truncate max-w-[165px] font-medium text-slate-800 font-mono text-[11px]">
                    {s.email}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Phone:</span>
                  <span className="font-semibold text-slate-800">{s.phone}</span>
                </div>

                {/* Permissions Meter */}
                <div className="flex justify-between items-center pt-1 border-t border-slate-200/60">
                  <span className="text-slate-400 flex items-center gap-1 text-[11px]">
                    <Key className="w-3 h-3 text-lime-700" />
                    Permissions:
                  </span>
                  <span className="font-extrabold text-[11px] text-slate-800">
                    {isOwner ? (
                      <span className="text-emerald-700 font-black">Full System Access (*)</span>
                    ) : (
                      <span>{permCount > 0 ? `${permCount} Allowed` : 'Default View'}</span>
                    )}
                  </span>
                </div>
              </div>

              {/* Action Buttons: Edit Permissions & Status */}
              <div className="flex items-center gap-2 pt-1">
                {onEditUser && !isOwner && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs font-bold"
                    icon={Edit}
                    onClick={() => onEditUser(s.rawUser || s)}
                  >
                    Edit Roles & Access
                  </Button>
                )}

                {((isSuperadmin && !isOwner && s.isCrmAdmin) || (!isSuperadmin && isHotelAdmin && !isOwner)) && onToggleAdminStatus && (
                  <button
                    type="button"
                    onClick={() => {
                      if (s.status !== 'Inactive') {
                        setMemberToToggle({ member: s, nextStatus: 'Inactive' });
                      } else {
                        onToggleAdminStatus(s, 'Active');
                      }
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      s.status === 'Inactive'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200'
                    }`}
                  >
                    {s.status === 'Inactive' ? 'Activate' : 'Deactivate'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Confirmation Dialog for Deactivation */}
      <ConfirmationModal
        isOpen={Boolean(memberToToggle)}
        onClose={() => setMemberToToggle(null)}
        onConfirm={() => {
          if (memberToToggle && onToggleAdminStatus) {
            onToggleAdminStatus(memberToToggle.member, memberToToggle.nextStatus);
          }
          setMemberToToggle(null);
        }}
        title="Deactivate Staff Member?"
        message={`Are you sure you want to deactivate ${memberToToggle?.member?.name || 'this member'} (${memberToToggle?.member?.email || ''})? They will immediately lose access to the system until reactivated.`}
        confirmText="Yes, Deactivate"
        cancelText="Cancel"
        variant="danger"
        type="delete"
      />

      <AddTeamMemberModal
        isOpen={showAddMemberModal}
        onClose={() => setShowAddMemberModal(false)}
        onMemberCreated={onMemberCreated}
        initialDepartment="Sales"
        currentUser={currentUser}
        hotels={hotels}
        selectedHotelId={effectiveHotelId}
      />
    </div>
  );
}

