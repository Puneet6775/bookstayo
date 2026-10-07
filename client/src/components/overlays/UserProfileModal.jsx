import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Select } from '../common/Select';
import { ConfirmationModal } from '../common/ConfirmationModal';
import {
  User,
  Mail,
  Phone,
  Briefcase,
  MapPin,
  Clock,
  Shield,
  Key,
  Camera,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Save,
  Check,
  Building2,
  HeartHandshake,
  Crown,
  ShieldCheck,
  Upload,
  Trash2,
  ImageIcon
} from 'lucide-react';
import { api } from '../../api/client';

const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80';

export function UserProfileModal({ isOpen, onClose, adminUser, onProfileUpdated }) {
  const [activeTab, setActiveTab] = useState('personal'); // 'personal' | 'operations' | 'avatar' | 'security'
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // File Upload State
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFileInfo, setUploadedFileInfo] = useState(null);
  const [confirmRemovePhoto, setConfirmRemovePhoto] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    role: '',
    department: '',
    shift: '',
    bio: '',
    location: '',
    emergencyContact: '',
    avatar: '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  // Sync state whenever modal opens or adminUser changes
  useEffect(() => {
    if (adminUser) {
      setFormData({
        name: adminUser.name || 'Administrator',
        email: adminUser.email || '',
        phone: adminUser.phone || '',
        role: adminUser.role || 'Admin',
        department: adminUser.department || 'Management & Operations',
        shift: adminUser.shift || 'General Day Shift (08:00 AM - 05:00 PM)',
        bio: adminUser.bio || '',
        location: adminUser.location || '',
        emergencyContact: adminUser.emergencyContact || '',
        avatar: adminUser.avatar || DEFAULT_AVATAR,
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
      setErrorMessage('');
      setSuccessMessage('');
      setUploadedFileInfo(null);
    }
  }, [adminUser, isOpen]);

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errorMessage) setErrorMessage('');
  };

  // Process and validate uploaded profile image (Max 5MB, JPG/PNG/WEBP)
  const processImageFile = (file) => {
    if (!file) return;

    // Validate mime type and extension
    const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    const isImageExtension = /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!validTypes.includes(file.type.toLowerCase()) && !isImageExtension) {
      setErrorMessage('Invalid file format. Please upload a JPG, PNG, or WEBP image.');
      return;
    }

    // Validate size (strictly <= 5MB)
    const MAX_SIZE = 5 * 1024 * 1024; // 5 MB in bytes
    if (file.size > MAX_SIZE) {
      const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
      setErrorMessage(`File size (${sizeMB} MB) exceeds the 5 MB limit. Please select an image smaller than 5 MB.`);
      return;
    }

    setErrorMessage('');
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      handleChange('avatar', dataUrl);
      const sizeStr = file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
        : `${Math.round(file.size / 1024)} KB`;
      setUploadedFileInfo({
        name: file.name,
        size: sizeStr
      });
      setSuccessMessage(`Photo "${file.name}" (${sizeStr}) uploaded! Click "Save Profile Changes" below to store in MongoDB Atlas.`);
    };
    reader.onerror = () => {
      setErrorMessage('Failed to read image file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) processImageFile(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processImageFile(file);
  };

  const handleRemoveAvatar = () => {
    handleChange('avatar', '');
    setUploadedFileInfo(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setSuccessMessage('Photo removed. Click "Save Profile Changes" to update your profile in MongoDB.');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    // Validation
    if (!formData.name.trim()) {
      setErrorMessage('Full name is required.');
      setActiveTab('personal');
      return;
    }
    if (!formData.email.trim()) {
      setErrorMessage('Email address is required.');
      setActiveTab('personal');
      return;
    }

    if (formData.newPassword) {
      if (!formData.currentPassword) {
        setErrorMessage('Current password is required to change your password.');
        setActiveTab('security');
        return;
      }
      if (formData.newPassword.length < 6) {
        setErrorMessage('New password must be at least 6 characters long.');
        setActiveTab('security');
        return;
      }
      if (formData.newPassword !== formData.confirmPassword) {
        setErrorMessage('New password and confirm password do not match.');
        setActiveTab('security');
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const payload = {
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        role: formData.role,
        department: formData.department,
        shift: formData.shift,
        bio: formData.bio,
        location: formData.location,
        emergencyContact: formData.emergencyContact,
        avatar: formData.avatar
      };

      if (formData.newPassword) {
        payload.currentPassword = formData.currentPassword;
        payload.newPassword = formData.newPassword;
      }

      const res = await api.updateProfile(payload);

      if (res.success && res.admin) {
        setSuccessMessage('Profile details updated successfully in MongoDB Atlas!');
        if (onProfileUpdated) {
          onProfileUpdated(res.admin);
        }
        // Clear passwords
        setFormData(prev => ({
          ...prev,
          currentPassword: '',
          newPassword: '',
          confirmPassword: ''
        }));
        setTimeout(() => {
          setSuccessMessage('');
        }, 3000);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update profile. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="User Profile & Complete Details"
      subtitle="Manage your administrator credentials, contact information, operational shift, and security"
      maxWidth="max-w-2xl"
    >
      <div className="space-y-6">
        {/* 1. Profile Hero Banner */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-lime-950 p-5 text-white shadow-lg">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 w-32 h-32 bg-lime-500/10 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 flex flex-col sm:flex-row items-center gap-4">
            {/* Avatar with click to switch avatar tab */}
            <div className="relative group">
              <img
                src={formData.avatar || DEFAULT_AVATAR}
                alt={formData.name}
                className="w-20 h-20 rounded-2xl object-cover ring-4 ring-white/10 shadow-xl"
              />
              <button
                type="button"
                onClick={() => setActiveTab('avatar')}
                className="absolute inset-0 bg-black/50 rounded-2xl flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white text-[10px] font-bold gap-1 cursor-pointer"
                title="Change Avatar"
              >
                <Camera className="w-5 h-5" />
                <span>Upload Photo</span>
              </button>
              <span
                className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 border-2 border-slate-900 rounded-full"
                title="Active Session"
              />
            </div>

            {/* Admin Bio & Quick Details */}
            <div className="flex-1 text-center sm:text-left space-y-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h3 className="text-lg font-black tracking-tight">{formData.name || adminUser?.name || 'Administrator'}</h3>
                {String(adminUser?.role || '').toLowerCase().replace(/\s+/g, '') === 'superadmin' || adminUser?.isOwner ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-400/20 text-amber-300 border border-amber-400/40 flex items-center gap-1 shadow-2xs">
                    <Crown className="w-3.5 h-3.5 text-amber-400" />
                    👑 Superadmin Owner
                  </span>
                ) : adminUser?.role === 'Admin' ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-400/20 text-emerald-300 border border-emerald-400/40 flex items-center gap-1 shadow-2xs">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    🛡️ Supreme Hotel Admin
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-blue-400/20 text-blue-300 border border-blue-400/40 flex items-center gap-1 shadow-2xs">
                    <User className="w-3.5 h-3.5 text-blue-400" />
                    👤 Hotel Staff
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 flex items-center justify-center sm:justify-start gap-2">
                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{formData.email || adminUser?.email || ''}</span>
                {(formData.phone || adminUser?.phone) && (
                  <>
                    <span className="text-slate-500">•</span>
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{formData.phone || adminUser?.phone}</span>
                  </>
                )}
              </p>
              {(formData.department || adminUser?.department) && (
                <p className="text-[11px] text-slate-400 flex items-center justify-center sm:justify-start gap-1.5 pt-0.5">
                  <Building2 className="w-3.5 h-3.5 text-lime-400 shrink-0" />
                  <span className="font-medium text-slate-300">{formData.department || adminUser?.department}</span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Alerts */}
        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-700 text-xs font-medium animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
            <div className="flex-1">{errorMessage}</div>
          </div>
        )}

        {successMessage && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-emerald-800 text-xs font-semibold animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
            <div className="flex-1">{successMessage}</div>
          </div>
        )}

        {/* 2. Navigation Tabs */}
        <div className="flex border-b border-slate-100 overflow-x-auto gap-2 pb-1">
          <button
            type="button"
            onClick={() => setActiveTab('personal')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl transition-colors shrink-0 cursor-pointer ${
              activeTab === 'personal'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Personal Details</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('operations')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl transition-colors shrink-0 cursor-pointer ${
              activeTab === 'operations'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Role & Shift</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('avatar')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl transition-colors shrink-0 cursor-pointer ${
              activeTab === 'avatar'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Photo / Avatar</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl transition-colors shrink-0 cursor-pointer ${
              activeTab === 'security'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>Security & Password</span>
          </button>
        </div>

        {/* 3. Form Content */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* TAB 1: PERSONAL DETAILS */}
          {activeTab === 'personal' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Full Legal Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={e => handleChange('name', e.target.value)}
                    placeholder="e.g. John Doe / Administrator"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={e => handleChange('email', e.target.value)}
                    placeholder="admin@hotel.com"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={e => handleChange('phone', e.target.value)}
                    placeholder="e.g. +91 98765 00000"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Property Location / Base
                  </label>
                  <input
                    type="text"
                    value={formData.location}
                    onChange={e => handleChange('location', e.target.value)}
                    placeholder="e.g. Central Operations / Resort HQ"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <HeartHandshake className="w-3.5 h-3.5 text-rose-500" />
                  <span>Emergency Contact & Relation</span>
                </label>
                <input
                  type="text"
                  value={formData.emergencyContact}
                  onChange={e => handleChange('emergencyContact', e.target.value)}
                  placeholder="e.g. +91 98000 00000 (Contact person / Relation)"
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Professional Executive Bio
                </label>
                <textarea
                  rows={3}
                  value={formData.bio}
                  onChange={e => handleChange('bio', e.target.value)}
                  placeholder="Summary of responsibilities, certifications, and operational expertise..."
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
                />
              </div>
            </div>
          )}

          {/* TAB 2: ROLE & OPERATIONS */}
          {activeTab === 'operations' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Designation / Title
                  </label>
                  <input
                    type="text"
                    value={formData.role}
                    onChange={e => handleChange('role', e.target.value)}
                    placeholder="e.g. Superadmin / Operations Manager"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={formData.department}
                    onChange={e => handleChange('department', e.target.value)}
                    placeholder="e.g. Hotel Operations & Management"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                  <span>Work Shift & Duty Hours</span>
                </label>
                <Select
                  value={formData.shift}
                  onChange={val => handleChange('shift', val)}
                  options={[
                    { value: "General Day Shift (08:00 AM - 05:00 PM)", label: "General Day Shift (08:00 AM - 05:00 PM)" },
                    { value: "Morning Shift (07:00 AM - 04:00 PM)", label: "Morning Shift (07:00 AM - 04:00 PM)" },
                    { value: "Evening Shift (02:00 PM - 11:00 PM)", label: "Evening Shift (02:00 PM - 11:00 PM)" },
                    { value: "Night Audit Shift (11:00 PM - 08:00 AM)", label: "Night Audit Shift (11:00 PM - 08:00 AM)" },
                    { value: "Executive All-Day On-Call", label: "Executive All-Day On-Call" }
                  ]}
                />
              </div>

              {/* Clearance Badge Card */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start gap-3">
                <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl shrink-0">
                  <Shield className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                    <span>Full Administrator Privileges</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                      Tier 1 Master
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    This account possesses full authorization to access all 16 BookStayo PMS modules, execute rate yield overrides, process GST folios, dispatch housekeeping tasks, and review system audit logs.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PROFILE IMAGE UPLOAD (MONGODB ATLAS) */}
          {activeTab === 'avatar' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              {/* Preview & Status Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-50 to-lime-50/40 border border-slate-200/80 shadow-2xs">
                <div className="flex flex-col sm:flex-row items-center gap-5">
                  {/* Photo Preview */}
                  <div className="relative group shrink-0">
                    {formData.avatar ? (
                      <img
                        src={formData.avatar}
                        alt="Profile Preview"
                        className="w-28 h-28 rounded-2xl object-cover ring-4 ring-white shadow-md border border-slate-200"
                      />
                    ) : (
                      <div className="w-28 h-28 rounded-2xl bg-slate-200/80 border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400">
                        <ImageIcon className="w-8 h-8 mb-1" />
                        <span className="text-[10px] font-bold">No Photo</span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="absolute inset-0 bg-black/45 rounded-2xl flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white text-xs font-bold gap-1 cursor-pointer"
                    >
                      <Camera className="w-5 h-5" />
                      <span>Change</span>
                    </button>
                  </div>

                  {/* Upload Controls & Metadata */}
                  <div className="flex-1 text-center sm:text-left space-y-2">
                    <div>
                      <h4 className="text-sm font-black text-slate-900">Upload Profile Photo</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Upload your personal image (Max <strong>5 MB</strong>, <strong>JPG</strong>, <strong>PNG</strong>, or <strong>WEBP</strong>). Stored directly into MongoDB Atlas.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/jpg,image/webp"
                        onChange={handleFileSelect}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3.5 py-2 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-xl flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Choose Image File</span>
                      </button>

                      {formData.avatar && (
                        <button
                          type="button"
                          onClick={() => setConfirmRemovePhoto(true)}
                          className="px-3 py-2 text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove Photo</span>
                        </button>
                      )}
                    </div>

                    {uploadedFileInfo && (
                      <div className="text-[11px] font-semibold text-emerald-700 flex items-center justify-center sm:justify-start gap-1.5 pt-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Selected: {uploadedFileInfo.name} ({uploadedFileInfo.size})</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Drag and Drop Zone */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`p-6 border-2 border-dashed rounded-2xl text-center cursor-pointer transition-all ${
                  isDragging
                    ? 'border-lime-500 bg-lime-50/80 scale-[1.01]'
                    : 'border-slate-200 hover:border-lime-400 bg-slate-50/60 hover:bg-slate-50'
                }`}
              >
                <div className="w-12 h-12 mx-auto rounded-full bg-lime-100 flex items-center justify-center text-lime-700 mb-2">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="text-xs font-bold text-slate-800">
                  Drag and drop your profile photo here, or click to browse
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Supports <strong>JPG, JPEG, PNG, WEBP</strong> • Maximum size <strong>5 MB</strong>
                </div>
                <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3" />
                  Saves directly into user's profile in MongoDB Atlas
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SECURITY & PASSWORD */}
          {activeTab === 'security' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-800 text-xs flex items-start gap-2.5">
                <Key className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <p className="font-bold">Password Change Security Policy</p>
                  <p className="text-[11px] text-amber-700 mt-0.5">
                    Leave password fields blank unless you wish to change your current login password. Changing passwords will refresh your active session token.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  value={formData.currentPassword}
                  onChange={e => handleChange('currentPassword', e.target.value)}
                  placeholder="Enter current password to verify"
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    New Password
                  </label>
                  <input
                    type="password"
                    value={formData.newPassword}
                    onChange={e => handleChange('newPassword', e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    value={formData.confirmPassword}
                    onChange={e => handleChange('confirmPassword', e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500/20 font-medium"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Modal Footer Actions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 px-6 py-2.5 text-xs font-black text-slate-900 bg-lime-400 hover:bg-lime-500 active:bg-lime-600 rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
                  <span>Saving to MongoDB...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Profile Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Confirmation Dialog for Avatar Photo Removal */}
      <ConfirmationModal
        isOpen={confirmRemovePhoto}
        onClose={() => setConfirmRemovePhoto(false)}
        onConfirm={() => {
          handleRemoveAvatar();
          setConfirmRemovePhoto(false);
        }}
        title="Remove Profile Photo?"
        message="Are you sure you want to remove your custom profile photo? Your initials will be displayed instead."
        confirmText="Yes, Remove Photo"
        cancelText="Keep Photo"
        variant="danger"
        type="delete"
      />
    </Modal>
  );
}
