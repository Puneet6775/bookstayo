import mongoose from 'mongoose';

// 1. Hotel Setting Model — Hotel / Tenant Level Configuration
const HotelSchema = new mongoose.Schema({
  hotelId: { type: Number, index: true },
  tenantId: { type: String, default: "" },
  name: { type: String, default: "Grand Horizon Hotel & Suites" },
  address: { type: String, default: "42 Marina Boulevard, Goa / Mumbai, India" },
  phone: { type: String, default: "+91 98765 43210" },
  email: { type: String, default: "reservations@grandhorizon.com" },
  website: { type: String, default: "https://grandhorizon.com" },
  gstin: { type: String, default: "27AAACB1234F1Z5" },
  pan: { type: String, default: "AAACB1234F" },
  bankDetails: {
    bankName: { type: String, default: "HDFC Bank Ltd." },
    accountNumber: { type: String, default: "50200084729104" },
    accountName: { type: String, default: "Grand Horizon Hospitality Pvt Ltd" },
    ifsc: { type: String, default: "HDFC0001234" },
    upiId: { type: String, default: "grandhorizon@hdfcbank" }
  },
  invoicePrefix: { type: String, default: "INV-" },
  invoiceTerms: { type: String, default: "1. Computer-generated tax invoice. No physical signature required.\n2. Checkout time is 11:00 AM. Late departure subject to room availability." },
  invoiceNotes: { type: String, default: "Thank you for staying with us! We look forward to hosting you again." },
  taxRate: { type: Number, default: 12 },
  currency: { type: String, default: "₹" },
  totalRooms: { type: Number, default: 50 },
  checkInTime: { type: String, default: "14:00" },
  checkOutTime: { type: String, default: "11:00" },
  logoUrl: { type: String, default: "" },
  sourceData: { type: mongoose.Schema.Types.Mixed, default: undefined },
  site: {
    slug: { type: String, default: '' }, published: { type: Boolean, default: false },
    featured: { type: Boolean, default: false }, destination: { type: String, default: '' },
    startingPrice: {type:Number,default:null},
    propertyType: { type: String, default: 'Hotel' }, description: { type: String, default: '' },
    cover: { type: String, default: '' }, gallery: [String], videos: [String], amenities: [String],
    galleryCategories: {type:[{_id:false,name:String,images:[String]}],default:undefined},
    policies: { type: String, default: '' }, allowPayAtProperty: { type: Boolean, default: true }
  },
  smtp: {
    service: { type: String, default: "gmail" },
    host: { type: String, default: "smtp.gmail.com" },
    port: { type: Number, default: 465 },
    secure: { type: Boolean, default: true },
    user: { type: String, default: "" },
    pass: { type: String, default: "" },
    from: { type: String, default: "" }
  }
}, { timestamps: true });

HotelSchema.index({'site.slug':1},{unique:true,partialFilterExpression:{'site.slug':{$gt:''}}});

// 2. Room Model
const RoomSchema = new mongoose.Schema({
  number: { type: String, required: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: "" },
  tenantId: { type: String, default: "" },
  type: { type: String, required: true },
  quantity: { type: Number, default: 1 },
  optionValueId: { type: Number, default: null },
  images: [String],
  retired: { type: Boolean, default: false },
  dirtyUnits: { type: Number, default: 0 },
  sourceData: { type: mongoose.Schema.Types.Mixed, default: undefined },
  category: { type: String, default: "Deluxe" },
  floor: { type: String, default: "1st Floor" },
  view: { type: String, default: "Pool View" },
  size: { type: String, default: "32 sqm" },
  basePrice: { type: Number, required: true },
  status: { type: String, default: "Available" }, // Available, Occupied, Reserved, Dirty, Maintenance, Blocked
  cleanliness: { type: String, default: "Clean" }, // Dirty, Cleaning, Cleaned. Older Clean and Inspected values mean Cleaned.
  amenities: [{ type: String }],
  maxOcc: { type: Number, default: 2 },
  assignedAttendant: { type: String, default: "Sunita M." },
  currentOccupant: {
    guestId: String,
    name: String,
    phone: String,
    email: String,
    resId: String,
    code: String,
    checkIn: String,
    checkOut: String,
    vip: Boolean,
    paid: Number,
    balance: Number
  },
  nextStay: {
    guest: String,
    resId: String,
    code: String,
    checkIn: String,
    checkOut: String
  },
  history: [{
    guest: String,
    dates: String,
    amount: Number
  }]
}, { timestamps: true });

// 3. Booking Model — Tenant & Hotel Isolated
const BookingSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  code: { type: String, unique: true, sparse: true },
  guest: { type: String, required: true },
  websiteRequestKey: { type: String, unique: true, sparse: true },
  holdExpiresAt: { type: Date, default: null },
  guestId: { type: String },
  email: { type: String },
  phone: { type: String },
  nationality: { type: String, default: "" },
  idProof: { type: String, default: "" },
  vip: { type: Boolean, default: false },
  roomNumber: { type: String, required: true },
  roomType: { type: String, required: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: '' },
  tenantId: { type: String, default: '' },
  checkIn: { type: String, required: true },
  checkOut: { type: String, required: true },
  checkInTime: { type: String, default: "14:00" },
  checkOutTime: { type: String, default: "11:00" },
  nights: { type: Number, default: 1 },
  quantity: { type: Number, default: 1 },
  optionValueId: { type: Number, default: null },
  otaRef: { type: String, default: '' },
  adults: { type: Number, default: 2 },
  children: { type: Number, default: 0 },
  origin: { type: String, default: 'local' },
  source: { type: String, default: "Direct" }, // Direct, Booking.com, Agoda, Expedia, Walk-in, WhatsApp, Corporate, BookStayo, MakeMyTrip, Goibibo
  status: { type: String, default: "EXPECTED" }, // CHECKED IN, EXPECTED, CHECKED OUT, NO SHOW, CANCELLED
  paymentStatus: { type: String, default: "PAID" }, // PAID, PENDING, PARTIAL, FAILED
  amount: { type: Number, required: true },
  paidAmount: { type: Number, default: 0 },
  balance: { type: Number, default: 0 },
  createdDate: { type: String, default: () => new Date().toISOString().split('T')[0] },
  specialRequests: { type: String, default: "" },
  assignedStaff: { type: String, default: "Front Desk Staff" },
  emailSent: { type: Boolean, default: false },
  emailSentAt: { type: Date },
  refundStatus: { type: String, default: '' },
  changeRequest: { type: String, default: '' },
  stayLog: [{
    action: String,
    time: String,
    at: String,
    by: String
  }]
}, { timestamps: true });

// 4. Guest Model
const GuestSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: "" },
  tenantId: { type: String, default: "" },
  name: { type: String, required: true },
  email: { type: String },
  phone: { type: String },
  vip: { type: Boolean, default: false },
  tier: { type: String, default: "REGULAR" }, // VIP GUEST, RETURNING, CORPORATE, REGULAR
  totalStays: { type: Number, default: 0 },
  totalSpent: { type: Number, default: 0 },
  loyaltyPoints: { type: Number },
  nationality: { type: String, default: "" },
  idDoc: { type: String, default: "" },
  address: { type: String, default: "" },
  preferences: { type: String, default: "" },
  notes: { type: String, default: "" },
  lastStay: { type: String, default: "Active" }
}, { timestamps: true });

// 5. Lead / Enquiry Model
const LeadSchema = new mongoose.Schema({
  enquiryType: { type: String, enum: ['Inquiry', 'Partner Registration'], default: 'Inquiry' },
  partnerDetails: {
    partnerType: String,
    companyName: String,
    city: String,
    address: String,
    website: String,
    message: String,
  },
  id: { type: String, required: true, unique: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: "" },
  tenantId: { type: String, default: "" },
  clientName: { type: String, required: true },
  contact: { type: String, required: true },
  roomsNeeded: { type: Number, default: 10 },
  targetDates: { type: String, default: "Oct 2026" },
  estBudget: { type: Number, default: 150000 },
  status: { type: String, default: "New Enquiry" }, // New Enquiry, Contacted, Proposal Quoted, Booking Converted
  salesperson: { type: String, default: "Anjali Gupta" },
  followUpDate: { type: String, default: "" },
  followUpTime: { type: String, default: "" },
  followUpAt: { type: String, default: "" },
  remarks: { type: String, default: "" },
  source: { type: String, default: "Website Form" },
  history: [{
    action: { type: String, required: true },
    changedBy: { type: String, default: "System" },
    previousValue: { type: String, default: "" },
    newValue: { type: String, default: "" },
    changedAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

// 6. Invoice Model — Fully Editable & Hotel/Tenant Isolated
const InvoiceSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  code: { type: String, unique: true, sparse: true },
  shareToken: { type: String, unique: true, sparse: true },
  bookingId: { type: String, required: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: "" },
  tenantId: { type: String, default: "" },
  guestName: { type: String, required: true },
  guestEmail: { type: String, default: "" },
  guestPhone: { type: String, default: "" },
  guestAddress: { type: String, default: "" },
  guestIdDoc: { type: String, default: "" },
  roomNumber: { type: String, default: "" },
  roomType: { type: String, default: "" },
  checkIn: { type: String, default: "" },
  checkOut: { type: String, default: "" },
  date: { type: String, default: () => new Date().toISOString().split('T')[0] },
  dueDate: { type: String, default: "" },
  items: [{
    desc: { type: String, required: true },
    sac: { type: String, default: "996311" },
    qty: { type: Number, default: 1 },
    rate: { type: Number, default: 0 },
    amount: { type: Number, required: true }
  }],
  subtotal: { type: Number, default: 0 },
  taxRate: { type: Number, default: 12 },
  tax: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  total: { type: Number, required: true },
  paidAmount: { type: Number, default: 0 },
  balance: { type: Number, default: 0 },
  paymentMethod: { type: String, default: "Credit Card" },
  status: { type: String, default: "Unpaid" }, // Paid, Unpaid, Partial, Void
  notes: { type: String, default: "" },
  terms: { type: String, default: "" },
  gstin: { type: String, default: "" },
  bankDetails: {
    bankName: { type: String, default: "" },
    accountNumber: { type: String, default: "" },
    accountName: { type: String, default: "" },
    ifsc: { type: String, default: "" },
    upiId: { type: String, default: "" }
  },
  emailSent: { type: Boolean, default: false },
  emailSentAt: { type: Date }
}, { timestamps: true });

// 7. PMS Task Model
const TaskSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: "" },
  tenantId: { type: String, default: "", index: true },
  title: { type: String, required: true },
  priority: { type: String, default: "MED" }, // HIGH, MED, LOW
  due: { type: String, default: "Due today" },
  completed: { type: Boolean, default: false }
}, { timestamps: true });

// 8. Maintenance Ticket Model
const MaintenanceTicketSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: "" },
  tenantId: { type: String, default: "", index: true },
  room: { type: String, required: true },
  issue: { type: String, required: true },
  priority: { type: String, default: "HIGH" }, // HIGH, MED, LOW
  assignedTo: { type: String, default: "Karan Singh (HVAC)" },
  status: { type: String, default: "OPEN" }, // OPEN, IN PROGRESS, RESOLVED
  created: { type: String, default: "Just now" },
  notes: { type: String, default: "" }
}, { timestamps: true });

// 9. Notification Model
const NotificationSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: "" },
  tenantId: { type: String, default: "", index: true },
  category: { type: String, default: "Bookings" }, // Bookings, Payments, HK, System
  title: { type: String, required: true },
  desc: { type: String, required: true },
  time: { type: String, default: "Just now" },
  unread: { type: Boolean, default: true },
  icon: { type: String, default: "calendar" },
  leadId: { type: String, default: "" },
  followUpAt: { type: String, default: "" },
  leadUrl: { type: String, default: "" },
  targetUser: { type: String, default: "" }
}, { timestamps: true });

// 10. Rate Rule & Coupon Models
const RateRuleSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  hotelId: { type: Number, index: true },
  tenantId: { type: String, default: "", index: true },
  name: { type: String, required: true },
  roomType: { type: String, default: "All Rooms" },
  adjustment: { type: String, default: "0%" },
  days: { type: String, default: "Mon - Thu" },
  status: { type: String, default: "Active" }
}, { timestamps: true });

// Per room type: sold-out switch, manual inventory, weekday/weekend rates.
const RoomControlSchema = new mongoose.Schema({
  hotelId: { type: Number, required: true, index: true },
  hotelName: { type: String, default: '' },
  optionValueId: { type: Number, default: null },
  roomType: { type: String, default: '' },
  roomNumber: { type: String, default: '' },
  soldOut: { type: Boolean, default: false },
  totalRooms: { type: Number, default: null },
  availableRooms: { type: Number, default: null },
  blockedRooms: { type: Number, default: null },
  weekdayRate: { type: Number, default: null },
  weekendRate: { type: Number, default: null },
  discountPercent: { type: Number, default: 0, min: 0, max: 99.99 },
  inventorySetAt: { type: Date, default: null }
}, { timestamps: true });

RoomControlSchema.index({ hotelId: 1, optionValueId: 1, roomType: 1 }, { unique: true });

const CouponSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true },
  hotelId: { type: Number, index: true },
  tenantId: { type: String, default: "", index: true },
  discount: { type: String, required: true },
  minNights: { type: Number, default: 2 },
  maxUses: { type: Number, default: 100 },
  used: { type: Number, default: 0 },
  expiry: { type: String, default: "2026-12-31" }
}, { timestamps: true });

// 11. Staff Model
const StaffSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: "" },
  tenantId: { type: String, default: "", index: true },
  name: { type: String, required: true },
  role: { type: String, required: true },
  department: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String },
  status: { type: String, default: "Active" }
}, { timestamps: true });

// 12. Audit Log Model
const AuditLogSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: "" },
  tenantId: { type: String, default: "", index: true },
  user: { type: String, required: true },
  action: { type: String, required: true },
  target: { type: String, required: true },
  time: { type: String, default: "Just now" },
  ip: { type: String, default: "192.168.1.14" }
}, { timestamps: true });

// 13. Guest Message Model
const GuestMessageSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: "" },
  tenantId: { type: String, default: "", index: true },
  guest: { type: String, required: true },
  room: { type: String, default: "Room" },
  channel: { type: String, default: "WhatsApp" },
  text: { type: String, required: true },
  time: { type: String, default: "Just now" },
  unread: { type: Boolean, default: true },
  phone: { type: String, default: "" },
  email: { type: String, default: "" },
  avatar: { type: String }
}, { timestamps: true });

// 14. Admin / User Model
// Superadmin: 1 platform/group owner (no hotel has owner, single owner across all hotels).
// Admin: Hotel-specific administrator (restricted to their assigned hotelId/tenantId).
// Employee: Hotel staff user (front desk, housekeeping, accounts, etc.) with configurable granular permissions.
const AdminSchema = new mongoose.Schema({
  name: { type: String, required: true, default: "Administrator" },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: {
    type: String,
    default: "Employee",
    enum: ["Superadmin", "Admin", "Employee"]
  },
  isOwner: { type: Boolean, default: false }, // Only true for the single Superadmin OWNER / Hotel Group
  hotelId: { type: Number, default: null, index: true }, // null for Superadmin, specific number for hotel users
  hotelName: { type: String, default: "" },
  tenantId: { type: String, default: "" },
  designation: { type: String, default: "Staff Member" }, // e.g. "Hotel General Manager", "Front Desk Lead", "Billing Officer"
  permissions: [{ type: String }], // Array of permission strings e.g. ["dashboard.view", "bookings.view", ...]
  status: { type: String, default: "Active", enum: ["Active", "Inactive"] },
  createdBy: { type: String, default: "" },
  avatar: { type: String, default: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80" },
  phone: { type: String, default: "" },
  department: { type: String, default: "Hotel Operations" },
  shift: { type: String, default: "General Day Shift (08:00 AM - 05:00 PM)" },
  bio: { type: String, default: "" },
  location: { type: String, default: "" },
  emergencyContact: { type: String, default: "" },
  resetPasswordCode: { type: String },
  resetPasswordExpires: { type: Date },
  lastLogin: { type: Date }
}, { timestamps: true });

const BookingOverlaySchema = new mongoose.Schema({
  orderId: { type: Number, required: true, unique: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: '' },
  tenantId: { type: String, default: '', index: true },
  roomNumber: { type: String, default: 'Unassigned' },
  status: { type: String },
  assignedStaff: { type: String, default: '' },
  specialRequests: { type: String, default: '' },
  notes: { type: String, default: '' }
}, { timestamps: true });

const EmailLogSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: '' },
  tenantId: { type: String, default: '', index: true },
  bookingId: { type: String },
  invoiceId: { type: String },
  recipient: { type: String, required: true },
  subject: { type: String, required: true },
  status: { type: String, default: 'SENT' }, // SENT, FAILED
  messageId: { type: String },
  previewUrl: { type: String },
  error: { type: String }
}, { timestamps: true });

const SmsLogSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: '' },
  tenantId: { type: String, default: '', index: true },
  bookingId: { type: String, default: '' },
  invoiceId: { type: String, default: '' },
  kind: { type: String, required: true },
  recipient: { type: String, required: true },
  templateId: { type: String, default: '' },
  body: { type: String, default: '' },
  status: { type: String, default: 'TEST' },
  messageId: { type: String, default: '' },
  error: { type: String, default: '' }
}, { timestamps: true });

// 16. Razorpay Payment & Transaction Model
const PaymentSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: '' },
  tenantId: { type: String, default: '', index: true },
  razorpayOrderId: { type: String, index: true },
  razorpayPaymentId: { type: String, index: true },
  razorpaySignature: { type: String },
  bookingId: { type: String, index: true },
  invoiceId: { type: String, index: true },
  guestName: { type: String, default: 'Valued Guest' },
  guestEmail: { type: String, default: '' },
  guestPhone: { type: String, default: '' },
  amount: { type: Number, required: true }, // in INR (Rupees)
  amountInPaise: { type: Number, default: 0 },
  currency: { type: String, default: 'INR' },
  status: {
    type: String,
    default: 'created',
    enum: ['created', 'authorized', 'captured', 'failed', 'refunded']
  },
  method: { type: String, default: 'razorpay' }, // upi, card, netbanking, wallet, cash
  receipt: { type: String },
  notes: { type: mongoose.Schema.Types.Mixed, default: {} },
  errorDescription: { type: String },
  verifiedAt: { type: Date }
}, { timestamps: true });

// 17. Quotation / Proposal Model — 100% Customizable & Hotel/Tenant Isolated
const QuotationSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  hotelId: { type: Number, index: true },
  hotelName: { type: String, default: "" },
  tenantId: { type: String, default: "", index: true },
  title: { type: String, default: "Hotel Accommodation Quotation" },
  leadId: { type: String, default: "" },
  bookingId: { type: String, default: "" },
  clientName: { type: String, required: true },
  clientEmail: { type: String, default: "" },
  clientPhone: { type: String, default: "" },
  clientCompany: { type: String, default: "" },
  clientAddress: { type: String, default: "" },
  clientGstin: { type: String, default: "" },
  checkIn: { type: String, default: "" },
  checkOut: { type: String, default: "" },
  nights: { type: Number, default: 1 },
  adults: { type: Number, default: 2 },
  children: { type: Number, default: 0 },
  roomsCount: { type: Number, default: 1 },
  roomType: { type: String, default: "Deluxe Room" },
  mealPlan: { type: String, default: "CP - Continental Plan (Breakfast Included)" },
  date: { type: String, default: () => new Date().toISOString().split('T')[0] },
  validUntil: { type: String, default: "" },
  status: {
    type: String,
    default: "Sent",
    enum: ["Draft", "Sent", "Accepted", "Negotiating", "Rejected", "Expired", "Converted"]
  },
  items: [{
    desc: { type: String, required: true },
    sac: { type: String, default: "996311" },
    qty: { type: Number, default: 1 },
    rate: { type: Number, default: 0 },
    amount: { type: Number, required: true }
  }],
  subtotal: { type: Number, default: 0 },
  taxRate: { type: Number, default: 12 },
  tax: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  total: { type: Number, required: true },
  advanceRequired: { type: Number, default: 0 },
  currency: { type: String, default: "₹" },
  inclusions: {
    type: String,
    default: "• Welcome drink on arrival\n• Complimentary high-speed Wi-Fi\n• Access to swimming pool & fitness center\n• Complimentary buffet breakfast"
  },
  exclusions: {
    type: String,
    default: "• Airport transfers (available upon request at additional charge)\n• Mini-bar and laundry services\n• Extra bed / mattress charges"
  },
  terms: {
    type: String,
    default: "1. Rates are subject to availability at the time of confirmed reservation.\n2. 50% advance payment required to guarantee booking.\n3. Free cancellation up to 48 hours prior to check-in.\n4. Check-in: 02:00 PM | Check-out: 11:00 AM."
  },
  notes: {
    type: String,
    default: "Thank you for considering our hotel! We look forward to hosting you for a memorable stay."
  },
  hotelContact: {
    phone: { type: String, default: "" },
    email: { type: String, default: "" },
    address: { type: String, default: "" },
    website: { type: String, default: "" },
    gstin: { type: String, default: "" },
    pan: { type: String, default: "" }
  },
  bankDetails: {
    bankName: { type: String, default: "" },
    accountNumber: { type: String, default: "" },
    accountName: { type: String, default: "" },
    ifsc: { type: String, default: "" },
    upiId: { type: String, default: "" }
  },
  preparedBy: { type: String, default: "" },
  preparedById: { type: String, default: "" },
  shareToken: { type: String, index: true },
  emailSent: { type: Boolean, default: false },
  emailSentAt: { type: Date }
}, { timestamps: true });

export const Hotel = mongoose.model('Hotel', HotelSchema);
export const Room = mongoose.model('Room', RoomSchema);
export const Booking = mongoose.model('Booking', BookingSchema);
export const Guest = mongoose.model('Guest', GuestSchema);
const IdProofSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  kind: { type: String, required: true },
  fileName: { type: String, default: '' },
  mime: { type: String, default: '' },
  size: { type: Number, default: 0 },
  data: { type: Buffer, required: true },
  accountId: { type: String, default: '', index: true },
  guestId: { type: String, default: '', index: true },
  bookingId: { type: String, default: '' },
  uploadedBy: { type: String, default: 'guest' }
}, { timestamps: true });
export const IdProof = mongoose.model('IdProof', IdProofSchema);
export const Lead = mongoose.model('Lead', LeadSchema);
export const Invoice = mongoose.model('Invoice', InvoiceSchema);
export const Task = mongoose.model('Task', TaskSchema);
export const MaintenanceTicket = mongoose.model('MaintenanceTicket', MaintenanceTicketSchema);
export const Notification = mongoose.model('Notification', NotificationSchema);
export const RateRule = mongoose.model('RateRule', RateRuleSchema);
export const RoomControl = mongoose.model('RoomControl', RoomControlSchema);
export const Coupon = mongoose.model('Coupon', CouponSchema);
export const Staff = mongoose.model('Staff', StaffSchema);
export const AuditLog = mongoose.model('AuditLog', AuditLogSchema);
export const GuestMessage = mongoose.model('GuestMessage', GuestMessageSchema);
export const Admin = mongoose.model('Admin', AdminSchema);
export const BookingOverlay = mongoose.model('BookingOverlay', BookingOverlaySchema);
export const EmailLog = mongoose.model('EmailLog', EmailLogSchema);
export const SmsLog = mongoose.model('SmsLog', SmsLogSchema);
export const Payment = mongoose.model('Payment', PaymentSchema);
export const Quotation = mongoose.model('Quotation', QuotationSchema);


// Website and CRM share the existing Hotel, Room and Booking collections.
const WebsiteAccountSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, lowercase: true, trim: true },
  phone: { type: String },
  passwordHash: { type: String, required: true },
  verified: { type: Boolean, default: false },
  verifyChannel: { type: String, default: '' },
  emailVerified: { type: Boolean, default: false },
  phoneVerified: { type: Boolean, default: false },
  verifyCodeHash: { type: String, default: '' },
  verifyExpires: { type: Date, default: null },
  gender: { type: String, default: '' },
  birthday: { type: String, default: '' },
  nationality: { type: String, default: '' },
  maritalStatus: { type: String, default: '' },
  address: { type: String, default: '' },
  documents: [{ kind: String, number: String, nameOnDocument: String }],
  travellers: [{ name: String, gender: String, birthday: String, relationship: String, documentKind: String, documentNumber: String }],
  wishlist: [String]
}, { timestamps: true });
WebsiteAccountSchema.index({ email: 1 }, { unique: true, sparse: true });
WebsiteAccountSchema.index({ phone: 1 }, { unique: true, sparse: true });
export const WebsiteAccount = mongoose.model('WebsiteAccount', WebsiteAccountSchema);

export const WebsiteSettings = mongoose.model('WebsiteSettings', new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  draft: mongoose.Schema.Types.Mixed, published: mongoose.Schema.Types.Mixed, publishedAt: Date
}, { timestamps: true }));
export const TravelPackage = mongoose.model('TravelPackage', new mongoose.Schema({
  slug: { type: String, required: true, unique: true }, title: { type: String, required: true },
  destination: String, duration: String, price: Number, image: String,
  description: String, itinerary: [String], inclusions: [String],
  published: { type: Boolean, default: false }
}, { timestamps: true }));
export const InventoryLock = mongoose.model('InventoryLock', new mongoose.Schema({
  _id: String, owner: String, until: Date
}));

// Read-only source evidence remains private to the platform owner.
export const ImportedContent = mongoose.model('ImportedContent', new mongoose.Schema({
  sourceUrl: { type: String, required: true, unique: true },
  kind: String, slug: String, title: String, text: String,
  media: [{ originalUrl: String, localPath: String, alt: String }],
  sourceData: mongoose.Schema.Types.Mixed, capturedAt: Date,
  reviewNotes: { type: String, default: '' }
}, { timestamps: true }));
export const MigrationBatch = mongoose.model('MigrationBatch', new mongoose.Schema({
  batchId: { type: String, required: true, unique: true }, source: String,
  capturedAt: Date, importedAt: Date, summary: mongoose.Schema.Types.Mixed
}, { timestamps: true }));
