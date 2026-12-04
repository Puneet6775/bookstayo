import test from 'node:test';
import assert from 'node:assert/strict';
import { invoiceCodePrefix, invoiceIsSettled, isShortInvoiceCode, publicInvoiceNumber } from './invoiceCode.js';
import { deriveInvoices } from './bookstayoMappers.js';

test('an invoice number is short and dated in India', () => {
  assert.equal(invoiceCodePrefix('2026-12-04'), 'IN120426');
  assert.equal(isShortInvoiceCode('IN12042601'), true);
  assert.equal(isShortInvoiceCode('INV-cad329b4-449a-4ecf-b0b4-52d9e0dfbc7c'), false);
});

test('an invoice exists only after a payment is recorded', () => {
  assert.equal(invoiceIsSettled({ status: 'Unpaid', paidAmount: 0 }), false);
  assert.equal(invoiceIsSettled({ status: 'Unpaid', paidAmount: 1000 }), false);
  assert.equal(invoiceIsSettled({ status: 'Paid', paidAmount: 11760 }), true);
  assert.equal(invoiceIsSettled({ status: 'Partial', paidAmount: 1000 }), true);
  const rows = deriveInvoices([
    { id: 'BS12032601', paymentStatus: 'PENDING', amount: 11760, guest: 'Unpaid stay' },
    { id: 'WEB-paid', code: 'BS12042601', paymentStatus: 'PAID', amount: 11760, paidAmount: 11760, balance: 0, guest: 'Paid stay' }
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].bookingCode, 'BS12042601');
  assert.equal(rows[0].status, 'Paid');
});

test('a long invoice id is not the number a guest sees', () => {
  assert.equal(publicInvoiceNumber({ id: 'INV-cad329b4-449a-4ecf-b0b4-52d9e0dfbc7c', code: 'IN12042601' }), 'IN12042601');
  assert.equal(publicInvoiceNumber({ id: 'INV-cad329b4-449a-4ecf-b0b4-52d9e0dfbc7c' }), '');
  assert.equal(publicInvoiceNumber({ id: 'INV-1' }), 'INV-1');
});
