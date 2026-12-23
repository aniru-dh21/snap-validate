const { BaseValidator } = require('../core/BaseValidator');
const { safeRegexTestSync, isText } = require('../utils/safeRegex');

const zipRegex = {
  us: /^\d{5}(-\d{4})?$/,
  uk: /^[A-PR-UWYZ](?:\d(?:\d|[A-HJKPSTUW])?|[A-HK-Y]\d(?:\d|[ABEHMNPRVWXY])?) ?\d[ABD-HJLNP-UW-Z]{2}$/i,
  ca: /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][ -]?\d[ABCEGHJ-NPRSTV-Z]\d$/i,
  de: /^\d{5}$/,
  in: /^[1-9]\d{5}$/,
  au: /^\d{4}$/,
  fr: /^\d{5}$/,
  nl: /^[1-9]\d{3} ?[A-Z]{2}$/i,
  ch: /^[1-9]\d{3}$/,
  br: /^\d{5}-?\d{3}$/
};

const zipCode = (value, country = 'us') => {
  // Accept 'IN' as well as 'in'. An unknown code is reported as an error
  // instead of quietly checking the value as a US ZIP code.
  const key = String(country).toLowerCase();
  const regex = Object.prototype.hasOwnProperty.call(zipRegex, key)
    ? zipRegex[key]
    : null;

  return new BaseValidator(value)
    .required('Zip code is required')
    .custom((val) => {
      // required() already reports a missing value
      if (val === null || val === undefined || val === '') {
        return true;
      }
      if (!regex) {
        return `Unsupported country code: ${country}`;
      }
      return (
        (isText(val) && safeRegexTestSync(regex, String(val))) ||
        'Invalid zip code format'
      );
    });
};

module.exports = { zipCode };
