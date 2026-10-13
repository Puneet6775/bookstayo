import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env.js';
import { Admin } from '../models/index.js';

export async function authenticateSocket(socket) {
  const token = socket.handshake.auth?.token;
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, ENV.JWT_SECRET);
    if (!decoded?.id) return null;
    let admin = null;
    if (mongoose.Types.ObjectId.isValid(decoded.id)) {
      admin = await Admin.findById(decoded.id);
    }
    if (!admin && decoded.email) {
      admin = await Admin.findOne({ email: decoded.email.toLowerCase() });
    }
    if (!admin || admin.status !== 'Active') return null;
    return admin;
  } catch {
    return null;
  }
}

export function joinLeadFollowUpRoom(socket, hotelId) {
  const roomId = hotelId != null && hotelId !== 'ALL' ? `hotel:${hotelId}` : 'hotel:all';
  socket.join(roomId);
  return roomId;
}

export function registerSocketRooms(socket, admin) {
  if (!admin) return [];
  const joinedRooms = [];

  // 1. Hotel-scoped room & global broadcast room
  if (admin.hotelId != null && admin.hotelId !== 'ALL') {
    const hotelRoom = `hotel:${admin.hotelId}`;
    socket.join(hotelRoom);
    joinedRooms.push(hotelRoom);
  }
  socket.join('hotel:all');
  joinedRooms.push('hotel:all');

  // 2. Specific assigned user rooms (by ID, full name, email)
  const userId = admin.id || admin._id?.toString();
  if (userId) {
    const idRoom = `user:${userId}`;
    socket.join(idRoom);
    joinedRooms.push(idRoom);
  }

  if (admin.name && typeof admin.name === 'string') {
    const nameRoom = `user:${admin.name.trim().toLowerCase()}`;
    socket.join(nameRoom);
    joinedRooms.push(nameRoom);
  }

  if (admin.email && typeof admin.email === 'string') {
    const emailRoom = `user:${admin.email.trim().toLowerCase()}`;
    socket.join(emailRoom);
    joinedRooms.push(emailRoom);
  }

  // 3. Admin & Role rooms
  const role = String(admin.role || '').toLowerCase();
  socket.join(`role:${role}`);
  joinedRooms.push(`role:${role}`);

  if (role === 'superadmin' || role === 'admin' || admin.isOwner) {
    socket.join('admins');
    joinedRooms.push('admins');
  }

  return joinedRooms;
}
