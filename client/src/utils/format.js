/**
 * Utility functions for formatting numbers, percentages, and decimals.
 * Ensures that all decimal values show strictly 1 decimal place (e.g. "0.1", not "0.1111").
 */

/**
 * Formats any number or numeric string to exactly 1 decimal place (e.g. 0.1, 4.6, 78.4).
 * Strips extra precision like 0.1111 -> "0.1".
 */
export function formatDecimal(val, decimals = 1) {
  if (val === undefined || val === null || val === '') return '0.0';
  const num = typeof val === 'number' ? val : parseFloat(val);
  if (isNaN(num)) return '0.0';
  return num.toFixed(decimals);
}

/**
 * Formats a percentage value to strictly 1 decimal place with a '%' suffix (e.g. "78.4%", "+7.8%", "-1.2%").
 * Handles numbers (78.4 -> "78.4%") and strings ("+7.8444%" -> "+7.8%").
 */
export function formatPercentage(val, decimals = 1) {
  if (val === undefined || val === null || val === '') return '0.0%';
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.endsWith('%')) {
      const hasPlus = trimmed.startsWith('+');
      const hasMinus = trimmed.startsWith('-');
      const sign = hasPlus ? '+' : hasMinus ? '-' : '';
      const num = parseFloat(trimmed.replace(/[+%\s-]/g, ''));
      if (!isNaN(num)) {
        return `${sign}${num.toFixed(decimals)}%`;
      }
    }
  }
  const num = typeof val === 'number' ? val : parseFloat(val);
  if (isNaN(num)) return '0.0%';
  return `${num.toFixed(decimals)}%`;
}

/**
 * Converts a numeric amount to Indian currency words format (e.g. 14500 -> "Rupees Fourteen Thousand Five Hundred Only").
 */
export function numberToWords(amount) {
  const n = Math.round(Math.abs(Number(amount) || 0));
  if (n === 0) return 'Rupees Zero Only';

  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function toWords(num) {
    if (num < 20) return ones[num];
    if (num < 100) return tens[Math.floor(num / 10)] + (num % 10 ? ' ' + ones[num % 10] : '');
    if (num < 1000) return ones[Math.floor(num / 100)] + ' Hundred' + (num % 100 ? ' and ' + toWords(num % 100) : '');
    if (num < 100000) return toWords(Math.floor(num / 1000)) + ' Thousand' + (num % 1000 ? ' ' + toWords(num % 1000) : '');
    if (num < 10000000) return toWords(Math.floor(num / 100000)) + ' Lakh' + (num % 100000 ? ' ' + toWords(num % 100000) : '');
    return toWords(Math.floor(num / 10000000)) + ' Crore' + (num % 10000000 ? ' ' + toWords(num % 10000000) : '');
  }

  return `Rupees ${toWords(n)} Only`;
}

/**
 * Formats a number to Indian Rupee currency string (e.g. 1500 -> "₹1,500").
 */
export function formatCurrency(amount) {
  if (amount === undefined || amount === null || isNaN(amount)) return '₹0';
  return `₹${Math.round(Number(amount)).toLocaleString('en-IN')}`;
}
