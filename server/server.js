import './config/env.js';
import express from 'express';
import cors from 'cors';
import { createServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { ENV } from './config/env.js';
import { connectDB } from './config/db.js';
import { ensureSuperadmin } from './utils/ensureSuperadmin.js';
import { ensureBookingCodes } from './services/bookingCode.js';
import { ensureInvoiceCodes, removeUnpaidInvoices } from './services/invoiceCode.js';
import websiteRouter from './routes/website.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import apiRouter from './routes/api.js';
import authRouter from './routes/auth.js';
import { dispatchDueLeadFollowUps } from './services/leadFollowUpNotifications.js';
import { authenticateSocket, joinLeadFollowUpRoom } from './services/leadFollowUpSocket.js';

const app = express();
// Trust only a local reverse proxy when identifying anonymous booking requests.
app.set('trust proxy','loopback');
const server = createServer(app);
const PORT = ENV.PORT;
export const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (
      origin === 'https://crm.bookstayo.com' ||
      origin.endsWith('.bookstayo.com') ||
      origin.startsWith('http://localhost')
    ) {
      return callback(null, true);
    }
    return callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-hotel-id', 'x-tenant-id']
}));
app.use(express.json({
  limit: '10mb',
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: ENV.MONGODB_URI ? 'configured' : 'missing',
    catalogue: 'local', legacyWebsite: 'disconnected',
    razorpay: ENV.RAZORPAY_KEY_ID ? 'configured' : 'missing',
    features: { roomControls: true },
    app: 'StayFlow Hotel CRM API',
    timestamp: new Date().toISOString()
  });
});

// Mount REST API Router
app.use('/api/auth', authRouter);
app.use('/api', websiteRouter);
app.use('/api', apiRouter);
app.use('/api', (req,res)=>res.status(404).json({error:'API endpoint not found'}));
// One production build serves the public website and /crm from the same Node application.
const webRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../client/dist');
if(existsSync(path.join(webRoot,'index.html'))) {
  app.use(express.static(webRoot));
  app.get('*',(req,res)=>res.sendFile(path.join(webRoot,'index.html')));
} else app.get('/',(req,res)=>res.json({website:'http://localhost:5173',crm:'http://localhost:5173/crm'}));

// Global Error Handler
app.use((err, req, res, next) => {
  console.error("Internal Server Error:", err);
  const detail = err.message || err.error?.description || err.error?.reason || 'Request could not be completed.';
  res.status(err.statusCode || (err.code===11000?409:500)).json({error:err.statusCode?detail:err.code===11000?"This record already exists.":"Internal Server Error"});
});

io.use(async (socket, next) => {
  const admin = await authenticateSocket(socket);
  if (!admin) return next(new Error('Authentication required'));
  socket.data.admin = admin;
  next();
});

io.on('connection', (socket) => {
  const hotelId = socket.data.admin?.hotelId ?? null;
  joinLeadFollowUpRoom(socket, hotelId);
  socket.on('lead:follow-up-room-join', (payload) => {
    if (payload?.hotelId != null) joinLeadFollowUpRoom(socket, payload.hotelId);
  });
});

// Start Server after connecting to MongoDB Atlas
const startServer = async () => {
  await connectDB();
  await ensureSuperadmin();
  const shortBookingIds = await ensureBookingCodes();
  if (shortBookingIds) console.log(`Assigned short booking ids to ${shortBookingIds} reservations.`);
  const removedInvoices = await removeUnpaidInvoices();
  if (removedInvoices) console.log(`Removed ${removedInvoices} unpaid invoices.`);
  const shortInvoiceIds = await ensureInvoiceCodes();
  if (shortInvoiceIds) console.log(`Assigned short invoice numbers to ${shortInvoiceIds} invoices.`);
  dispatchDueLeadFollowUps(io).catch((error) => console.error('Lead follow-up scheduler error:', error.message));
  setInterval(() => {
    dispatchDueLeadFollowUps(io).catch((error) => console.error('Lead follow-up scheduler error:', error.message));
  }, 5000);
  server.listen(PORT, () => {
    console.log(`🚀 StayFlow Hotel CRM Server running on http://localhost:${PORT}`);
    console.log(`📡 MongoDB Atlas REST API mounted at http://localhost:${PORT}/api`);
  });
};

startServer();
// Active server instance reloaded
