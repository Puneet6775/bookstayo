import React, { useState } from 'react';
import { Building2, Lock, Mail, KeyRound, ArrowRight, ShieldCheck, CheckCircle2, AlertCircle, Eye, EyeOff, RefreshCw, Crown, User } from 'lucide-react';
import { api } from '../api/client';

export function AuthPage({ onLoginSuccess }) {
  // Modes: 'login', 'forgot', 'reset'
  const [mode, setMode] = useState('login');

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // UI status
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const clearAlerts = () => {
    setErrorMsg('');
    setSuccessMsg('');
  };

  // 1. Handle Login
  const handleLogin = async (e) => {
    e.preventDefault();
    clearAlerts();
    setIsLoading(true);

    try {
      const res = await api.login(email.trim(), password);
      if (res.success && res.admin) {
        onLoginSuccess(res.admin, res.token);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Handle Forgot Password
  const handleForgotPassword = async (e) => {
    e.preventDefault();
    clearAlerts();
    setIsLoading(true);

    try {
      const res = await api.forgotPassword(email.trim());
      if (res.success) {
        setSuccessMsg(`Reset code generated: ${res.resetCode} (valid for 15 minutes)`);
        setResetCode(res.resetCode || '');
        setTimeout(() => {
          setMode('reset');
        }, 1500);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not process forgot password request.');
    } finally {
      setIsLoading(false);
    }
  };

  // 3. Handle Reset Password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    clearAlerts();

    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter.');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    setIsLoading(true);

    try {
      const res = await api.resetPassword({
        email: email.trim(),
        resetCode: resetCode.trim(),
        newPassword
      });

      if (res.success && res.admin) {
        setSuccessMsg('Password reset successfully! Logging you in...');
        setTimeout(() => {
          onLoginSuccess(res.admin, res.token);
        }, 1000);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to reset password. Check your reset code.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-center items-center p-4 relative overflow-hidden font-sans">
      {/* Dynamic Background Glows */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-lime-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Main Container */}
      <div className="w-full max-w-md z-10 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center mb-1">
            <img
              src="/white_bookstayo_logo.svg"
              alt="BookStayo Logo"
              className="h-12 w-auto max-w-[240px] object-contain drop-shadow-md"
            />
          </div>
          <p className="text-xs text-slate-400 font-medium">
            BookStayo Hospitality • Superadmin & Admin PMS Portal
          </p>
        </div>

        {/* Card */}
        <div className="bg-slate-800/80 backdrop-blur-xl border border-slate-700/80 p-8 rounded-3xl shadow-2xl shadow-black/40 space-y-6">
          {/* Header tabs / Mode title */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-700/60">
            <div>
              <h2 className="text-base font-extrabold text-white">
                {mode === 'login' && 'Admin Sign In'}
                {mode === 'forgot' && 'Reset Admin Password'}
                {mode === 'reset' && 'Create New Password'}
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {mode === 'login' && 'Enter your verified administrator credentials'}
                {mode === 'forgot' && 'Provide your registered hotel admin email'}
                {mode === 'reset' && 'Enter the 6-digit code and set a new password'}
              </p>
            </div>
            <div className="p-2 rounded-xl bg-slate-700/50 text-[#84cc16]">
              {mode === 'login' && <Lock className="w-4 h-4" />}
              {mode === 'forgot' && <Mail className="w-4 h-4" />}
              {mode === 'reset' && <KeyRound className="w-4 h-4" />}
            </div>
          </div>

          {/* Feedback Banners */}
          {errorMsg && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-start gap-2.5 text-xs text-rose-400 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-start gap-2.5 text-xs text-emerald-400 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* 1. LOGIN FORM */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Admin Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@bookstayo.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-900/80 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#84cc16] focus:ring-2 focus:ring-[#84cc16]/20 transition-all font-medium"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-xs font-bold text-slate-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => { clearAlerts(); setMode('forgot'); }}
                    className="text-[11px] font-bold text-[#84cc16] hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-900/80 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#84cc16] focus:ring-2 focus:ring-[#84cc16]/20 transition-all font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(p => !p)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-2.5 px-4 bg-[#84cc16] hover:bg-lime-500 text-slate-950 font-extrabold text-xs rounded-xl shadow-lg shadow-lime-500/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Authenticating...
                    </>
                  ) : (
                    <>
                      Sign In to Hotel CRM
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>

              {/* One-Click Role-Specific Demo Logins */}
              <div className="pt-4 border-t border-slate-700/60 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold uppercase tracking-wider">
                  <span>Quick Demo Logins (Click to Fill):</span>
                  <span className="text-[10px] text-lime-400 font-semibold">1-Click Auto-Fill</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
                  {/* 1. Superadmin Owner */}
                  <button
                    type="button"
                    onClick={() => {
                      setEmail('owner@stayflow.com');
                      setPassword('admin123');
                    }}
                    className="p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-700/80 border border-amber-500/40 hover:border-amber-400 transition-all group cursor-pointer"
                    title="Click to fill Superadmin credentials"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                      <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>👑 Superadmin Owner</span>
                    </div>
                    <p className="text-[10px] text-slate-300 font-mono mt-0.5 truncate">owner@stayflow.com</p>
                    <p className="text-[9px] text-slate-400">Pass: <span className="font-bold text-amber-300">admin123</span> • All Hotels</p>
                  </button>

                  {/* 2. Sansa Hotel Admin (Supreme for Sansa) */}
                  <button
                    type="button"
                    onClick={() => {
                      setEmail('admin.sansa@stayflow.com');
                      setPassword('admin123');
                    }}
                    className="p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-700/80 border border-emerald-500/40 hover:border-emerald-400 transition-all group cursor-pointer"
                    title="Click to fill Sansa Hotel Admin credentials"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-black text-emerald-300">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>🛡️ Hotel Admin (Sansa)</span>
                    </div>
                    <p className="text-[10px] text-slate-300 font-mono mt-0.5 truncate">admin.sansa@stayflow.com</p>
                    <p className="text-[9px] text-slate-400">Pass: <span className="font-bold text-emerald-300">admin123</span> • Supreme for Sansa</p>
                  </button>

                  {/* 3. Sansa Front Desk Staff */}
                  <button
                    type="button"
                    onClick={() => {
                      setEmail('staff.sansa@stayflow.com');
                      setPassword('staff123');
                    }}
                    className="p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-700/80 border border-blue-500/40 hover:border-blue-400 transition-all group cursor-pointer"
                    title="Click to fill Sansa Staff credentials"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-black text-blue-300">
                      <User className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span>👤 Hotel Staff (Front Desk)</span>
                    </div>
                    <p className="text-[10px] text-slate-300 font-mono mt-0.5 truncate">staff.sansa@stayflow.com</p>
                    <p className="text-[9px] text-slate-400">Pass: <span className="font-bold text-blue-300">staff123</span> • Sansa Front Desk</p>
                  </button>

                  {/* 4. Bliss Hotel Admin (Supreme for Bliss) */}
                  <button
                    type="button"
                    onClick={() => {
                      setEmail('admin.bliss@stayflow.com');
                      setPassword('admin123');
                    }}
                    className="p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-700/80 border border-purple-500/40 hover:border-purple-400 transition-all group cursor-pointer"
                    title="Click to fill Bliss Hotel Admin credentials"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-black text-purple-300">
                      <ShieldCheck className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                      <span>🛡️ Hotel Admin (Bliss)</span>
                    </div>
                    <p className="text-[10px] text-slate-300 font-mono mt-0.5 truncate">admin.bliss@stayflow.com</p>
                    <p className="text-[9px] text-slate-400">Pass: <span className="font-bold text-purple-300">admin123</span> • Supreme for Bliss</p>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* 2. FORGOT PASSWORD FORM */}
          {mode === 'forgot' && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Admin Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@bookstayo.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-900/80 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#84cc16] focus:ring-2 focus:ring-[#84cc16]/20 transition-all font-medium"
                  />
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-2.5 px-4 bg-[#84cc16] hover:bg-lime-500 text-slate-950 font-extrabold text-xs rounded-xl shadow-lg shadow-lime-500/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Generating Code...
                    </>
                  ) : (
                    <>
                      Generate Reset Code
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => { clearAlerts(); setMode('login'); }}
                  className="w-full py-2 text-center text-xs font-bold text-slate-400 hover:text-white transition-colors"
                >
                  ← Back to Sign In
                </button>
              </div>
            </form>
          )}

          {/* 3. RESET PASSWORD FORM */}
          {mode === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Admin Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-900/80 border border-slate-700 rounded-xl text-xs text-white font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  6-Digit Reset Code
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="e.g. 198620"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-900/80 border border-slate-700 rounded-xl text-xs font-mono font-bold tracking-widest text-lime-400 placeholder-slate-500 focus:outline-none focus:border-[#84cc16]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full px-3.5 py-2.5 bg-slate-900/80 border border-slate-700 rounded-xl text-xs text-white font-medium focus:outline-none focus:border-[#84cc16]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-type new password"
                  className="w-full px-3.5 py-2.5 bg-slate-900/80 border border-slate-700 rounded-xl text-xs text-white font-medium focus:outline-none focus:border-[#84cc16]"
                />
              </div>

              <div className="pt-2 space-y-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-2.5 px-4 bg-[#84cc16] hover:bg-lime-500 text-slate-950 font-extrabold text-xs rounded-xl shadow-lg shadow-lime-500/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Updating Password...
                    </>
                  ) : (
                    <>
                      Set New Password & Sign In
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => { clearAlerts(); setMode('login'); }}
                  className="w-full py-2 text-center text-xs font-bold text-slate-400 hover:text-white transition-colors"
                >
                  ← Back to Sign In
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Security badge */}
        <div className="flex items-center justify-center gap-2 text-slate-500 text-xs">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>Secured with JWT, bcrypt hashing & MongoDB Atlas</span>
        </div>
      </div>
    </div>
  );
}
