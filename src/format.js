'use strict';

/** Format a number as Indian rupees, e.g. 150000 -> ₹1,50,000 */
function fmtINR(n) {
  return `₹${Number(n).toLocaleString('en-IN')}`;
}

module.exports = { fmtINR };
