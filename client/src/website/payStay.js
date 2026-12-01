import { publicAPI } from './api';

function loadRazorpay() {
  return new Promise((resolve) => {
    if (window.Razorpay) { resolve(true); return; }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function payForStay(order) {
  const ready = await loadRazorpay();
  if (order.simulated || String(order.orderId || '').startsWith('order_test_')) {
    throw new Error('Razorpay rejected the payment keys, so this stay was not booked.');
  }
  if (!ready) throw new Error('Razorpay checkout could not be loaded. The room has not been charged.');
  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency || 'INR',
      name: order.property || 'BookStayo',
      description: `${order.roomType || 'Stay'} · ${order.checkin} to ${order.checkout}`,
      order_id: order.orderId,
      prefill: { name: order.guestName || '', email: order.guestEmail || '', contact: order.guestPhone || '' },
      theme: { color: '#1f3d2b' },
      handler: async (response) => {
        try { resolve(await publicAPI('/payments/confirm', response)); }
        catch (error) { reject(error); }
      },
      modal: { ondismiss: () => reject(Object.assign(new Error('Payment was closed before it finished. The room has been released.'), { dismissed: true })) }
    });
    checkout.on('payment.failed', (failure) => reject(new Error(failure?.error?.description || 'Payment failed')));
    checkout.open();
  });
}
