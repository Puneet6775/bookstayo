import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { connectDB } from '../config/db.js';
import { initialData } from './seedData.js';
import bcrypt from 'bcryptjs';
import {
  Hotel,
  Room,
  Booking,
  Guest,
  Lead,
  Invoice,
  Task,
  MaintenanceTicket,
  Notification,
  RateRule,
  Coupon,
  Staff,
  AuditLog,
  GuestMessage,
  Admin
} from '../models/index.js';


dotenv.config();

export const seedDatabase = async () => {
  try {
    console.log('🌱 Starting MongoDB Data Seeding...');

    // Clear existing data safely
    await Hotel.deleteMany({});
    await Room.deleteMany({});
    await Booking.deleteMany({});
    await Guest.deleteMany({});
    await Lead.deleteMany({});
    await Invoice.deleteMany({});
    await Task.deleteMany({});
    await MaintenanceTicket.deleteMany({});
    await Notification.deleteMany({});
    await RateRule.deleteMany({});
    await Coupon.deleteMany({});
    await Staff.deleteMany({});
    await AuditLog.deleteMany({});
    await GuestMessage.deleteMany({});

    // 1. Hotel Settings
    await Hotel.create(initialData.hotel);

    // 2. Rooms
    await Room.insertMany(initialData.rooms);

    // 3. Bookings
    await Booking.insertMany(initialData.bookings);

    // 4. Guests
    await Guest.insertMany(initialData.guests);

    // 5. Leads
    await Lead.insertMany(initialData.leadsFunnel.items);

    // 6. Invoices
    await Invoice.insertMany(initialData.invoices);

    // 7. Tasks
    await Task.insertMany(initialData.tasks);

    // 8. Maintenance Tickets
    await MaintenanceTicket.insertMany(initialData.maintenanceTickets);

    // 9. Notifications
    await Notification.insertMany(initialData.notifications);

    // 10. Rate Rules & Coupons
    await RateRule.insertMany(initialData.rateRules);
    await Coupon.insertMany(initialData.coupons);

    // 11. Staff
    await Staff.insertMany(initialData.staffList);

    // 12. Audit Logs
    await AuditLog.insertMany(initialData.auditLogs);

    // 13. Messages
    await GuestMessage.insertMany(initialData.guestMessages);

    // 14. Default Admin User
    await Admin.deleteMany({});
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('admin123', salt);
    await Admin.create({
      name: 'BookStayo Superadmin',
      email: 'admin@bookstayo.com',
      password: hashedPassword,
      role: 'Superadmin',
      status: 'Active',
      department: 'Platform',
      lastLogin: new Date()
    });

    console.log('✅ MongoDB Seeding Completed Successfully! Superadmin created: admin@bookstayo.com / admin123');
    return true;

  } catch (err) {
    console.error('❌ Error during seeding:', err);
    return false;
  }
};

// If run directly via `node seeder.js`
if (process.argv[1]?.includes('seeder.js')) {
  (async () => {
    await connectDB();
    await seedDatabase();
    process.exit(0);
  })();
}
