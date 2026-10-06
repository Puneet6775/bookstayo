import jwt from 'jsonwebtoken';
import { ENV } from '../config/env.js';
import { Admin } from '../models/index.js';
import { hasPermission, ROLE_PRESETS } from '../config/permissions.js';

export function isSuperadminRole(role) {
  const value = String(role || '').toLowerCase().replace(/\s+/g, '');
  return value === 'superadmin';
}

export function publicAdmin(admin) {
  if (!admin) return null;
  const doc = typeof admin.toObject === 'function' ? admin.toObject() : admin;
  const isOwner = isSuperadminRole(doc.role);
  return {
    id: doc._id,
    name: doc.name,
    email: doc.email,
    role: doc.role,
    isOwner,
    hotelId: doc.hotelId ?? null,
    hotelName: doc.hotelName || '',
    tenantId: doc.tenantId || (doc.hotelId ? `HTL-${String(doc.hotelId).padStart(3, '0')}` : ''),
    designation: doc.designation || (isOwner ? 'Platform Owner / Hotel Group' : doc.role === 'Admin' ? 'Hotel Administrator' : 'Staff Member'),
    permissions: Array.isArray(doc.permissions) && doc.permissions.length > 0
      ? doc.permissions
      : (isOwner ? ROLE_PRESETS.Superadmin : doc.role === 'Admin' ? ROLE_PRESETS.Admin : ROLE_PRESETS.Staff),
    status: doc.status || 'Active',
    avatar: doc.avatar,
    phone: doc.phone || '',
    department: doc.department || '',
    shift: doc.shift || '',
    bio: doc.bio || '',
    location: doc.location || '',
    emergencyContact: doc.emergencyContact || '',
    lastLogin: doc.lastLogin,
    createdBy: doc.createdBy || ''
  };
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized: No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, ENV.JWT_SECRET);
    const admin = await Admin.findById(decoded.id);
    if (!admin) {
      return res.status(401).json({ error: 'Session expired or invalid user' });
    }
    if (admin.status && admin.status !== 'Active') {
      return res.status(403).json({ error: 'This account has been deactivated' });
    }

    req.admin = admin;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

export function requireSuperadmin(req, res, next) {
  if (!isSuperadminRole(req.admin?.role)) {
    return res.status(403).json({ error: 'Superadmin (Owner) privileges required' });
  }
  next();
}

/**
 * Middleware: Verify user has specific permission
 */
export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.admin) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (isSuperadminRole(req.admin.role)) {
      return next();
    }
    if (hasPermission(req.admin, permission)) {
      return next();
    }
    return res.status(403).json({
      error: `Access denied: Missing permission '${permission}'`,
      requiredPermission: permission
    });
  };
}

/**
 * Helper to determine tenant/hotel scope for a request.
 * - If Superadmin: can specify hotelId via query param / header, or null for ALL hotels.
 * - If Hotel Admin / Employee: strictly locked to req.admin.hotelId!
 */
export function resolveHotelScope(req) {
  if (!req.admin) return null;
  if (isSuperadminRole(req.admin.role)) {
    const requested = req.query.hotelId || req.headers['x-hotel-id'];
    if (requested && requested !== 'ALL' && requested !== 'null') {
      return Number(requested);
    }
    return null; // Global / all hotels
  }
  return req.admin.hotelId != null ? Number(req.admin.hotelId) : null;
}
