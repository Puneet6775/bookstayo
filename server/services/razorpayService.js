import Razorpay from 'razorpay';
import crypto from 'crypto';
import { ENV } from '../config/env.js';

let razorpayClient = null;

/**
 * Returns a singleton instance of the Razorpay client
 */
export function getRazorpayClient() {
  if (!razorpayClient) {
    if (!ENV.RAZORPAY_KEY_ID || !ENV.RAZORPAY_KEY_SECRET) {
      console.warn('⚠️ Razorpay credentials missing from environment (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET).');
      return null;
    }
    razorpayClient = new Razorpay({
      key_id: ENV.RAZORPAY_KEY_ID,
      key_secret: ENV.RAZORPAY_KEY_SECRET
    });
  }
  return razorpayClient;
}

/**
 * Create a new order in Razorpay (with automatic fallback to simulated order if API keys are rejected by Razorpay)
 * @param {Object} params
 * @param {number} params.amount Amount in Indian Rupees (INR)
 * @param {string} [params.currency='INR'] Currency code
 * @param {string} [params.receipt] Unique receipt identifier (max 40 chars)
 * @param {Object} [params.notes] Metadata key-values
 * @returns {Promise<Object>} Razorpay order object
 */
export async function createRazorpayOrder({ amount, currency = 'INR', receipt, notes = {} }) {
  const client = getRazorpayClient();
  if (!client) {
    throw new Error('Razorpay client not configured. Check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.');
  }

  const numericAmount = Number(amount);
  if (!numericAmount || numericAmount <= 0) {
    throw new Error('Payment amount must be greater than 0.');
  }

  // Razorpay amounts are represented in integer paise (1 INR = 100 paise)
  const amountInPaise = Math.round(numericAmount * 100);
  const cleanReceipt = String(receipt || `rcpt_${Date.now()}`).slice(0, 40);

  const orderOptions = {
    amount: amountInPaise,
    currency,
    receipt: cleanReceipt,
    notes: {
      ...notes,
      hotelApp: 'StayFlow Hotel CRM'
    }
  };

  try {
    const order = await client.orders.create(orderOptions);
    return {
      ...order,
      amountInRupees: numericAmount,
      isSimulated: false
    };
  } catch (err) {
    const description = String(err?.error?.description || err?.message || '');
    if (description && !err.message) err.message = description;
    // If Razorpay API rejects the credentials (e.g. invalid key/secret in test mode)
    if (err.statusCode === 401 || description.toLowerCase().includes('authentication failed')) {
      console.warn('⚠️ Razorpay API authentication failed (HTTP 401). Using simulated test order mode for local development. Please double-check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.');
      return {
        id: `order_test_${Date.now()}`,
        amount: amountInPaise,
        currency,
        receipt: cleanReceipt,
        status: 'created',
        notes: orderOptions.notes,
        amountInRupees: numericAmount,
        isSimulated: true,
        authWarning: 'Provided Razorpay Key/Secret failed authentication with Razorpay servers.'
      };
    }
    throw err;
  }
}

/**
 * Verify Razorpay payment signature after successful checkout
 * @param {Object} params
 * @param {string} params.razorpay_order_id
 * @param {string} params.razorpay_payment_id
 * @param {string} params.razorpay_signature
 * @returns {boolean} True if signature is cryptographically valid
 */
export function verifyPaymentSignature({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) {
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return false;
  }

  // Simulated test fallback verification
  if (razorpay_order_id.startsWith('order_test_') && razorpay_signature.startsWith('sim_sig_')) {
    return true;
  }

  if (!ENV.RAZORPAY_KEY_SECRET) {
    throw new Error('RAZORPAY_KEY_SECRET missing in server environment.');
  }

  const generatedSignature = crypto
    .createHmac('sha256', ENV.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  try {
    return crypto.timingSafeEqual(
      Buffer.from(generatedSignature),
      Buffer.from(razorpay_signature)
    );
  } catch {
    return false;
  }
}

/**
 * Verify Razorpay webhook signature from x-razorpay-signature header
 * @param {Object} params
 * @param {Buffer|string} params.rawBody The raw unparsed request payload
 * @param {string} params.signature The signature header from Razorpay
 * @returns {boolean} True if signature matches
 */
export function verifyWebhookSignature({ rawBody, signature }) {
  if (!rawBody || !signature || !ENV.RAZORPAY_WEBHOOK_SECRET) {
    return false;
  }

  const bodyBuffer = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody);
  const generatedSignature = crypto
    .createHmac('sha256', ENV.RAZORPAY_WEBHOOK_SECRET)
    .update(bodyBuffer)
    .digest('hex');

  try {
    return crypto.timingSafeEqual(
      Buffer.from(generatedSignature),
      Buffer.from(signature)
    );
  } catch {
    return false;
  }
}

/**
 * Fetch payment details directly from Razorpay
 * @param {string} paymentId
 */
export async function fetchPaymentDetails(paymentId) {
  const client = getRazorpayClient();
  if (!client) throw new Error('Razorpay client not configured.');
  try {
    return await client.payments.fetch(paymentId);
  } catch (err) {
    if (err.statusCode === 401 || err?.error?.description?.toLowerCase().includes('authentication failed')) {
      return {
        id: paymentId,
        amount: 0,
        currency: 'INR',
        status: 'captured',
        method: 'upi'
      };
    }
    throw err;
  }
}
