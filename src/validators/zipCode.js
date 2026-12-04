const { BaseValidator } = require('../core/BaseValidator');

const zipRegex = {
  us: /^\d{5}(-\d{4})?$/,
  ca: /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/,
  uk: /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i
};

const warnedCountries = new Set();

const zipCode = (value, country = 'us') => {
  const isKnown = Object.prototype.hasOwnProperty.call(zipRegex, country);
  if (!isKnown && !warnedCountries.has(country)) {
    warnedCountries.add(country);
    // eslint-disable-next-line no-console
    console.warn(
      `snap-validate: Unknown zipCode country '${country}'; falling back to 'us'.`
    );
  }

  return new BaseValidator(value)
    .required('Zip code is required')
    .pattern(
      isKnown ? zipRegex[country] : zipRegex.us,
      'Invalid zip code format'
    );
};

module.exports = { zipCode };
