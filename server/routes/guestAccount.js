import { Router } from 'express';
import { bookingsForGuest, cancelGuestBooking, changePassword, getProfile, guestFromToken, loginAccount, registerAccount, requestGuestChange, requestLoginOtp, resendCode, saveProfile, verifyAccount } from '../services/guestAccount.js';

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
  try { res.json(await requestLoginOtp(req.body)); } catch (error) { next(error); }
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

router.get('/profile', async (req, res, next) => {
  try {
    const guest = guestFromToken(req.headers.authorization);
    res.set('Cache-Control', 'no-store').json({ profile: await getProfile(guest.id) });
  } catch (error) { next(error); }
});

router.put('/profile', async (req, res, next) => {
  try {
    const guest = guestFromToken(req.headers.authorization);
    res.json(await saveProfile(guest.id, req.body));
  } catch (error) { next(error); }
});

router.post('/password', async (req, res, next) => {
  try {
    const guest = guestFromToken(req.headers.authorization);
    res.json(await changePassword(guest.id, req.body));
  } catch (error) { next(error); }
});

router.post('/bookings/:id/cancel', async (req, res, next) => {
  try {
    const guest = guestFromToken(req.headers.authorization);
    res.json({ booking: await cancelGuestBooking(guest.id, req.params.id) });
  } catch (error) { next(error); }
});

router.post('/bookings/:id/change', async (req, res, next) => {
  try {
    const guest = guestFromToken(req.headers.authorization);
    res.json({ booking: await requestGuestChange(guest.id, req.params.id, req.body.note) });
  } catch (error) { next(error); }
});

export default router;
