import './config/env.js';
import express from 'express';
import cors from 'cors';
import { createServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { ENV } from './config/env.js';
import { connectDB } from './config/db.js';
import { ensureSuperadmin } from './utils/ensureSuperadmin.js';
import apiRouter from './routes/api.js';
import authRouter from './routes/auth.js';
import { dispatchDueLeadFollowUps } from './services/leadFollowUpNotifications.js';
import { authenticateSocket, joinLeadFollowUpRoom } from './services/leadFollowUpSocket.js';

const app = express();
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

// Root & Health check endpoints
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    app: 'StayFlow Hotel CRM API Server',
    backend: 'https://server.crm.bookstayo.com',
    frontend: 'https://crm.bookstayo.com',
    health: '/api/health',
    timestamp: new Date().toISOString()
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: ENV.MONGODB_URI ? 'configured' : 'missing',
    bookstayo: ENV.BOOKSTAYO_API_KEY ? 'configured' : 'missing',
    razorpay: ENV.RAZORPAY_KEY_ID ? 'configured' : 'missing',
    features: { roomControls: true },
    app: 'StayFlow Hotel CRM API',
    timestamp: new Date().toISOString()
  });
});

// Mount REST API Router
app.use('/api/auth', authRouter);
app.use('/api', apiRouter);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error("Internal Server Error:", err);
  res.status(500).json({ error: "Internal Server Error", message: err.message });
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
