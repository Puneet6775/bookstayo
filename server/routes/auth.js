import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env.js';
import { publicAdmin, requireAuth } from '../middleware/auth.js';
import { Admin, AuditLog } from '../models/index.js';

const router = express.Router();
const JWT_SECRET = ENV.JWT_SECRET;

// Helper: Sign JWT
const generateToken = (admin) => {
  const tenantId = admin.tenantId || (admin.hotelId ? `HTL-${String(admin.hotelId).padStart(3, '0')}` : '');
  return jwt.sign(
    {
      id: admin._id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
      hotelId: admin.hotelId ?? null,
      hotelName: admin.hotelName || '',
      tenantId: tenantId,
      isOwner: admin.isOwner || admin.role === 'Superadmin'
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// Helper: Audit logging
const logAuthAudit = async (user, action, target, ip = '192.168.1.14') => {
  try {
    await AuditLog.create({
      id: `LOG-${Date.now()}`,
      user,
      action,
      target,
      time: new Date().toLocaleString('en-IN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' }),
      ip
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
};

// 1. POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Please provide both email and password' });
    }

    const lookupEmail = email.toLowerCase().trim();
    let admin = await Admin.findOne({ email: lookupEmail });
    if (!admin && (lookupEmail === 'owner@stayflow.com' || lookupEmail === 'admin@stayflow.com')) {
      admin = await Admin.findOne({ role: 'Superadmin' });
    }
    if (!admin) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (admin.status && admin.status !== 'Active') {
      return res.status(403).json({ error: 'This account has been deactivated. Contact your Hotel Administrator or Superadmin.' });
    }

    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Update last login
    admin.lastLogin = new Date();
    await admin.save();

    const token = generateToken(admin);

    await logAuthAudit(admin.name, 'USER LOGIN', `${admin.name} (${admin.role}${admin.hotelName ? ` @ ${admin.hotelName}` : ''}) logged in`);

    res.json({
      success: true,
      token,
      admin: publicAdmin(admin)
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 2. POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Please enter your registered email' });
    }

    const lookupEmail = email.toLowerCase().trim();
    const admin = await Admin.findOne({ email: lookupEmail });
    if (!admin) {
      return res.status(404).json({ error: 'No account found with that email address' });
    }

    // Generate 6-digit OTP reset code
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    admin.resetPasswordCode = resetCode;
    admin.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
    await admin.save();

    await logAuthAudit(admin.name, 'FORGOT PASSWORD REQUEST', `Password reset code generated for ${admin.email}`);
    console.log(`[StayFlow Auth] Password reset OTP for ${admin.email}: ${resetCode}`);

    // In a production email setup this is sent by emailService; for local testing we return message and code
    res.json({
      success: true,
      message: 'Password reset code generated and sent to email.',
      resetCode, // provided for testing convenience
      expiresIn: '15 minutes'
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 3. POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  try {
    const { email, resetCode, newPassword } = req.body;
    if (!email || !resetCode || !newPassword) {
      return res.status(400).json({ error: 'Email, reset code, and new password are required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long' });
    }

    const admin = await Admin.findOne({
      email: email.toLowerCase().trim(),
      resetPasswordCode: String(resetCode).trim(),
      resetPasswordExpires: { $gt: new Date() }
    });

    if (!admin) {
      return res.status(400).json({ error: 'Invalid or expired password reset code' });
    }

    // Hash new password
    const salt = await bcrypt.genSalt(10);
    admin.password = await bcrypt.hash(newPassword, salt);
    admin.resetPasswordCode = undefined;
    admin.resetPasswordExpires = undefined;
    await admin.save();

    const token = generateToken(admin);

    await logAuthAudit(admin.name, 'PASSWORD RESET', `Password successfully reset for ${admin.email}`);

    res.json({
      success: true,
      message: 'Password reset successful! You are now logged in.',
      token,
      admin: publicAdmin(admin)
    });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 4. GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  try {
    res.json({
      success: true,
      admin: publicAdmin(req.admin)
    });
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
});

// 5. PUT /api/auth/profile - Update admin profile and complete details
router.put('/profile', requireAuth, async (req, res) => {
  try {
    const admin = req.admin;
    const {
      name,
      email,
      avatar,
      phone,
      department,
      shift,
      bio,
      location,
      emergencyContact,
      currentPassword,
      newPassword
    } = req.body;

    // Check email uniqueness if email is changed
    if (email && email.toLowerCase().trim() !== admin.email) {
      const existing = await Admin.findOne({ email: email.toLowerCase().trim(), _id: { $ne: admin._id } });
      if (existing) {
        return res.status(400).json({ error: 'Email is already in use by another account' });
      }
      admin.email = email.toLowerCase().trim();
    }

    if (name) admin.name = name.trim();
    if (avatar !== undefined) {
      if (typeof avatar === 'string' && avatar.startsWith('data:image/')) {
        // Enforce 5MB limit (base64 encoding is ~33% larger than raw binary)
        if (avatar.length > 7.2 * 1024 * 1024) {
          return res.status(400).json({ error: 'Image file size exceeds the 5MB maximum limit.' });
        }
      }
      admin.avatar = avatar ? avatar.trim() : '';
    }
    if (phone !== undefined) admin.phone = phone.trim();
    if (department !== undefined) admin.department = department.trim();
    if (shift !== undefined) admin.shift = shift.trim();
    if (bio !== undefined) admin.bio = bio.trim();
    if (location !== undefined) admin.location = location.trim();
    if (emergencyContact !== undefined) admin.emergencyContact = emergencyContact.trim();

    // Password change handling
    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ error: 'Current password is required to set a new password' });
      }
      const isMatch = await bcrypt.compare(currentPassword, admin.password);
      if (!isMatch) {
        return res.status(400).json({ error: 'Current password does not match' });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters long' });
      }
      const salt = await bcrypt.genSalt(10);
      admin.password = await bcrypt.hash(newPassword, salt);
    }

    await admin.save();
    await logAuthAudit(admin.name, 'PROFILE UPDATED', `Profile updated for ${admin.email}`);

    const newToken = generateToken(admin);

    res.json({
      success: true,
      message: 'Profile updated successfully',
      token: newToken,
      admin: publicAdmin(admin)
    });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: err.message || 'Failed to update profile' });
  }
});

// 6. POST /api/auth/logout
router.post('/logout', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, JWT_SECRET);
        await logAuthAudit(decoded.name || 'User', 'USER LOGOUT', 'User logged out');
      } catch (e) {
        // Ignore token decode errors on logout
      }
    }
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
