import bcrypt from 'bcryptjs';
import { Admin, Hotel, Payment, Invoice, Task, Staff } from '../models/index.js';
import { isSuperadminRole } from '../middleware/auth.js';
import { ROLE_PRESETS } from '../config/permissions.js';
import { getMappedHotels } from '../services/bookstayoData.js';

export async function ensureSuperadmin() {
  try {
    const ownerEmail = 'owner@bookstayo.com';
    const salt = await bcrypt.genSalt(10);
    const ownerPassword = await bcrypt.hash('Admin123', salt);

    // 1. Ensure Exactly ONE Superadmin (Owner / Hotel Group)
    const allUsers = await Admin.find();
    let superadmin = allUsers.find(u => String(u.email || '').toLowerCase() === ownerEmail) ||
      allUsers.find(u => isSuperadminRole(u.role)) ||
      allUsers.find(u => ['admin@bookstayo.com', 'admin@stayflow.com', 'owner@stayflow.com'].includes(String(u.email || '').toLowerCase()));

    if (superadmin) {
      superadmin.name = 'BookStayo Owner';
      superadmin.email = ownerEmail;
      superadmin.role = 'Superadmin';
      superadmin.isOwner = true;
      superadmin.hotelId = null;
      superadmin.hotelName = 'All Properties (Hotel Group)';
      superadmin.tenantId = 'GROUP-OWNER';
      superadmin.designation = 'Platform Owner & Group Chairman';
      superadmin.permissions = ROLE_PRESETS.Superadmin;
      superadmin.status = 'Active';
      superadmin.password = ownerPassword;
      await superadmin.save();
      console.log(`👑 Single Superadmin Owner verified: ${superadmin.email}`);
    } else {
      superadmin = await Admin.create({
        name: 'BookStayo Owner',
        email: ownerEmail,
        password: ownerPassword,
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
      console.log(`✅ Single Superadmin Owner created: ${ownerEmail}`);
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
