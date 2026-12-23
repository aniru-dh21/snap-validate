const { BaseValidator } = require('../core/BaseValidator');
const { safeRegexTestSync, isText } = require('../utils/safeRegex');

const MAX_MONTHS_AHEAD = 20 * 12;

// A date-only string is a calendar date, not UTC midnight: `new Date('YYYY-MM-DD')`
// would land on the previous day in western time zones and read the wrong month.
const parseNow = (now) => {
  if (typeof now === 'string') {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(now);
    if (dateOnly) {
      const year = Number(dateOnly[1]);
      const month = Number(dateOnly[2]);
      const day = Number(dateOnly[3]);
      const date = new Date(year, month - 1, day);
      // Reject dates that rolled over, e.g. '2026-13-01' or '2026-02-30'
      if (
        month < 1 ||
        month > 12 ||
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
      ) {
        return new Date(NaN);
      }
      return date;
    }
  }
  return new Date(now);
};

const cardExpiry = (value, { now } = {}) => {
  return new BaseValidator(value)
    .required('Expiry date is required')
    .custom((val) => {
      // required() already reports a missing value
      if (val === null || val === undefined || val === '') {
        return true;
      }

      if (!isText(val)) return 'Invalid expiry date';
      const text = String(val).replace(/\s/g, '');

      // MM/YY, MM/YYYY or MMYY
      if (!safeRegexTestSync(/^\d\d(\/\d\d|\/\d{4}|\d\d)$/, text)) {
        return 'Invalid expiry date';
      }

      const month = Number(text.slice(0, 2));

      if (month < 1 || month > 12) {
        return 'Invalid expiry date';
      }

      // A card works until the end of its expiry month, so compare whole months
      const yearText = text.slice(2).replace('/', '');
      const year = Number(yearText.length === 2 ? `20${yearText}` : yearText);
      const today = now === undefined ? new Date() : parseNow(now);
      const monthsLeft =
        (year - today.getFullYear()) * 12 + month - 1 - today.getMonth();

      if (monthsLeft < 0) {
        return 'Card has expired';
      }

      // Written so that an invalid `now` (NaN) is refused too
      return monthsLeft <= MAX_MONTHS_AHEAD || 'Invalid expiry date';
    });
};

module.exports = { cardExpiry };
