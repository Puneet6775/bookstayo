import { Router } from 'express';
import { bookingsForGuest, guestFromToken, loginAccount, registerAccount, requestPhoneOtp, resendCode, verifyAccount } from '../services/guestAccount.js';

const router = Router();

router.post('/register', async (req, res, next) => {
  try { res.status(201).json(await registerAccount(req.body)); } catch (error) { next(error); }
});

router.post('/resend', async (req, res, next) => {
  try { res.json(await resendCode(req.body)); } catch (error) { next(error); }
});

router.post('/verify', async (req, res, next) => {
  try { res.json(await verifyAccount(req.body)); } catch (error) { next(error); }
});

router.post('/otp', async (req, res, next) => {
  try { res.json(await requestPhoneOtp(req.body)); } catch (error) { next(error); }
});

router.post('/login', async (req, res, next) => {
  try {
    res.json(await loginAccount(req.body));
  } catch (error) {
    if (error.code === 'unverified') return res.status(403).json({ error: error.message, code: error.code, userId: error.userId });
    next(error);
  }
});

router.get('/bookings', async (req, res, next) => {
  try {
    const guest = guestFromToken(req.headers.authorization);
    res.set('Cache-Control', 'no-store').json({ bookings: await bookingsForGuest(guest.id) });
  } catch (error) { next(error); }
});

export default router;
