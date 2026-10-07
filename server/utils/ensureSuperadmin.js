import bcrypt from 'bcryptjs';
import { Admin, Hotel, Payment, Invoice, Task, Staff } from '../models/index.js';
import { isSuperadminRole } from '../middleware/auth.js';
import { ROLE_PRESETS } from '../config/permissions.js';
import { getMappedHotels } from '../services/bookstayoData.js';

export async function ensureSuperadmin() {
  try {
    const salt = await bcrypt.genSalt(10);
    const defaultPassword = await bcrypt.hash('admin123', salt);
    const staffPassword = await bcrypt.hash('staff123', salt);

    // 1. Ensure Exactly ONE Superadmin (Owner / Hotel Group)
    const allUsers = await Admin.find();
    let superadmin = allUsers.find(u => isSuperadminRole(u.role)) ||
      allUsers.find(u => ['admin@bookstayo.com', 'admin@stayflow.com', 'owner@stayflow.com'].includes(String(u.email || '').toLowerCase()));

    if (superadmin) {
      superadmin.role = 'Superadmin';
      superadmin.isOwner = true;
      superadmin.hotelId = null;
      superadmin.hotelName = 'All Properties (Hotel Group)';
      superadmin.tenantId = 'GROUP-OWNER';
      superadmin.designation = 'Platform Owner & Group Chairman';
      superadmin.permissions = ROLE_PRESETS.Superadmin;
      superadmin.status = 'Active';
      superadmin.password = defaultPassword;
      await superadmin.save();
      console.log(`👑 Single Superadmin Owner verified: ${superadmin.email} / admin123`);
    } else {
      superadmin = await Admin.create({
        name: 'Group Owner (Superadmin)',
        email: 'owner@stayflow.com',
        password: defaultPassword,
        role: 'Superadmin',
        isOwner: true,
        hotelId: null,
        hotelName: 'All Properties (Hotel Group)',
        tenantId: 'GROUP-OWNER',
        designation: 'Platform Owner & Group Chairman',
        permissions: ROLE_PRESETS.Superadmin,
        status: 'Active',
        department: 'Executive Management',
        location: 'Group Headquarters'
      });
      console.log(`✅ Single Superadmin Owner created: owner@stayflow.com / admin123`);
    }

    // Ensure NO OTHER user has Superadmin (Rule: Only 1 SuperAdmin / Owner exists across entire platform)
    for (const user of allUsers) {
      if (String(user._id) !== String(superadmin._id) && isSuperadminRole(user.role)) {
        user.role = 'Admin';
        user.isOwner = false;
        user.permissions = ROLE_PRESETS.Admin;
        await user.save();
        console.log(`🔄 Demoted duplicate superadmin to Hotel Admin: ${user.email}`);
      }
    }

    // 2. Fetch mapped hotels from BookStayo to seed Hotel Admin & Employee demos if missing
    let hotels = [];
    try {
      hotels = await getMappedHotels();
    } catch (e) {
      console.warn('Could not fetch mapped hotels for seed:', e.message);
    }

    const hotel1 = hotels.find(h => Number(h.hotelId) === 1) || { hotelId: 1, name: 'Sansa by the Woods' };
    const hotel2 = hotels.find(h => Number(h.hotelId) === 2) || { hotelId: 2, name: 'Bliss & Co Manor' };

    // Seed Hotel 1 Admin
    const existingH1Admin = await Admin.findOne({ email: 'admin.sansa@stayflow.com' });
    if (!existingH1Admin) {
      await Admin.create({
        name: 'Sansa Hotel Admin',
        email: 'admin.sansa@stayflow.com',
        password: defaultPassword,
        role: 'Admin',
        isOwner: false,
        hotelId: hotel1.hotelId,
        hotelName: hotel1.name,
        tenantId: `HTL-001`,
        designation: 'General Manager',
        permissions: ROLE_PRESETS.Admin,
        status: 'Active',
        department: 'Operations',
        location: 'Mussoorie'
      });
      console.log(`✅ Hotel Admin seeded: admin.sansa@stayflow.com / admin123 (Hotel: ${hotel1.name})`);
    }

    // Seed Hotel 1 Employee (Front Desk Staff)
    const existingH1Staff = await Admin.findOne({ email: 'staff.sansa@stayflow.com' });
    if (!existingH1Staff) {
      await Admin.create({
        name: 'Priya Sharma (Front Desk)',
        email: 'staff.sansa@stayflow.com',
        password: staffPassword,
        role: 'Employee',
        isOwner: false,
        hotelId: hotel1.hotelId,
        hotelName: hotel1.name,
        tenantId: `HTL-001`,
        designation: 'Front Desk Lead',
        permissions: ROLE_PRESETS.FrontDesk,
        status: 'Active',
        department: 'Front Desk',
        location: 'Mussoorie'
      });
      console.log(`✅ Hotel Employee seeded: staff.sansa@stayflow.com / staff123 (Hotel: ${hotel1.name})`);
    }

    // Seed Hotel 2 Admin
    const existingH2Admin = await Admin.findOne({ email: 'admin.bliss@stayflow.com' });
    if (!existingH2Admin) {
      await Admin.create({
        name: 'Bliss Manor Admin',
        email: 'admin.bliss@stayflow.com',
        password: defaultPassword,
        role: 'Admin',
        isOwner: false,
        hotelId: hotel2.hotelId,
        hotelName: hotel2.name,
        tenantId: `HTL-002`,
        designation: 'Resort General Manager',
        permissions: ROLE_PRESETS.Admin,
        status: 'Active',
        department: 'Operations',
        location: 'Mussoorie'
      });
      console.log(`✅ Hotel Admin seeded: admin.bliss@stayflow.com / admin123 (Hotel: ${hotel2.name})`);
    }

    // Seed Hotel 2 Employee (Front Desk Staff)
    const existingH2Staff = await Admin.findOne({ email: 'staff.bliss@stayflow.com' });
    if (!existingH2Staff) {
      await Admin.create({
        name: 'Rahul Verma (Front Desk)',
        email: 'staff.bliss@stayflow.com',
        password: staffPassword,
        role: 'Employee',
        isOwner: false,
        hotelId: hotel2.hotelId,
        hotelName: hotel2.name,
        tenantId: `HTL-002`,
        designation: 'Front Desk Lead',
        permissions: ROLE_PRESETS.FrontDesk,
        status: 'Active',
        department: 'Front Desk',
        location: 'Mussoorie'
      });
      console.log(`✅ Hotel Employee seeded: staff.bliss@stayflow.com / staff123 (Hotel: ${hotel2.name})`);
    }

    // 3. Backfill tenantId on any existing records missing tenantId
    await Admin.updateMany(
      { hotelId: 1, $or: [{ tenantId: { $exists: false } }, { tenantId: '' }, { tenantId: null }] },
      { $set: { tenantId: 'HTL-001', hotelName: hotel1.name } }
    );
    await Admin.updateMany(
      { hotelId: 2, $or: [{ tenantId: { $exists: false } }, { tenantId: '' }, { tenantId: null }] },
      { $set: { tenantId: 'HTL-002', hotelName: hotel2.name } }
    );
    await Payment.updateMany(
      { hotelId: 1, $or: [{ tenantId: { $exists: false } }, { tenantId: '' }, { tenantId: null }] },
      { $set: { tenantId: 'HTL-001', hotelName: hotel1.name } }
    );
    await Payment.updateMany(
      { hotelId: 2, $or: [{ tenantId: { $exists: false } }, { tenantId: '' }, { tenantId: null }] },
      { $set: { tenantId: 'HTL-002', hotelName: hotel2.name } }
    );
    await Invoice.updateMany(
      { hotelId: 1, $or: [{ tenantId: { $exists: false } }, { tenantId: '' }, { tenantId: null }] },
      { $set: { tenantId: 'HTL-001', hotelName: hotel1.name } }
    );
    await Invoice.updateMany(
      { hotelId: 2, $or: [{ tenantId: { $exists: false } }, { tenantId: '' }, { tenantId: null }] },
      { $set: { tenantId: 'HTL-002', hotelName: hotel2.name } }
    );
    await Staff.updateMany(
      { hotelId: 1, $or: [{ tenantId: { $exists: false } }, { tenantId: '' }, { tenantId: null }] },
      { $set: { tenantId: 'HTL-001', hotelName: hotel1.name } }
    );
    await Staff.updateMany(
      { hotelId: 2, $or: [{ tenantId: { $exists: false } }, { tenantId: '' }, { tenantId: null }] },
      { $set: { tenantId: 'HTL-002', hotelName: hotel2.name } }
    );
    await Task.updateMany(
      { hotelId: 1, $or: [{ tenantId: { $exists: false } }, { tenantId: '' }, { tenantId: null }] },
      { $set: { tenantId: 'HTL-001', hotelName: hotel1.name } }
    );
    await Task.updateMany(
      { hotelId: 2, $or: [{ tenantId: { $exists: false } }, { tenantId: '' }, { tenantId: null }] },
      { $set: { tenantId: 'HTL-002', hotelName: hotel2.name } }
    );

    // 4. Initialize Hotel settings in MongoDB if not present
    for (const h of [hotel1, hotel2]) {
      const existingSetting = await Hotel.findOne({ hotelId: Number(h.hotelId) });
      if (!existingSetting) {
        await Hotel.create({
          hotelId: Number(h.hotelId),
          tenantId: `HTL-${String(h.hotelId).padStart(3, '0')}`,
          name: h.name,
          address: h.address || 'Mall Road, Mussoorie, Uttarakhand 248179',
          phone: '+91 98765 43210',
          email: `reservations@${h.name.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
          website: 'https://bookstayo.com',
          gstin: `05AAACB${1000 + Number(h.hotelId)}F1Z5`,
          pan: `AAACB${1000 + Number(h.hotelId)}F`,
          invoicePrefix: `INV-H${h.hotelId}-`,
          taxRate: 12,
          currency: '₹',
          bankDetails: {
            bankName: 'HDFC Bank Ltd',
            accountNumber: `5020008472910${h.hotelId}`,
            accountName: `${h.name} Hospitality Pvt Ltd`,
            ifsc: 'HDFC0001234',
            upiId: `${h.name.toLowerCase().replace(/[^a-z0-9]/g, '')}@hdfcbank`
          },
          invoiceTerms: `1. Official GST Tax Invoice issued under Rule 46 of CGST Act, 2017.\n2. Check-in: 02:00 PM | Check-out: 11:00 AM.\n3. All disputes subject to local jurisdiction.`,
          invoiceNotes: `We hope you enjoyed your stay at ${h.name}!`
        });
        console.log(`🏨 Seeded default hotel settings for Hotel #${h.hotelId}: ${h.name}`);
      }
    }

  } catch (err) {
    console.error('Error in ensureSuperadmin:', err);
  }
}
