const { BaseValidator } = require('../core/BaseValidator');
const { safeRegexTestSync, isText } = require('../utils/safeRegex');

const phoneRegex = {
  us: /^(\+1|1)?[0-9]{10}$/,
  international: /^[+][1-9][0-9]{7,14}$/,
  simple: /^[0-9]{10,15}$/
};

// What a country format may be handed: digits, a leading plus, and the
// separators people type. A letter is refused rather than dropped, because
// dropping one turns "020 7946 O958" into a different, valid-looking number.
const allowedCharacters = /^[0-9+\-.()\s]+$/;

// Countries where the number has a shape of its own. `national` is what the
// country dials at home, trunk prefix included where it has one; after the
// country code the same number carries no trunk prefix, which is what
// `international` checks.
const countryPhones = {
  ca: { code: '1', national: /^1?[0-9]{10}$/, international: /^[0-9]{10}$/ },
  uk: {
    code: '44',
    // 01, 02 and 03 are geographic and UK-wide numbers; 071 to 075 and 077 to
    // 079 are mobile, and 07624 is the Isle of Man mobile range. 070
    // (personal numbers) and the rest of 076 (pagers) are out.
    national: /^0([123][0-9]{8,9}|7([1-57-9][0-9]{8}|624[0-9]{6}))$/,
    international: /^([123][0-9]{8,9}|7([1-57-9][0-9]{8}|624[0-9]{6}))$/
  },
  de: {
    code: '49',
    // 015, 016 and 017 are mobile, with ten or eleven digits without the
    // trunk 0. Geographic numbers start 02 to 09 and run to thirteen digits
    // with the 0, and older ones are shorter, so the minimum stays loose
    // rather than turning away a number that exists. 0700 (personal), 0800
    // (freephone) and 0900 (premium) are out.
    national: /^(01[5-7][0-9]{8,9}|0(?!700|800|900)[2-9][0-9]{4,11})$/,
    international: /^(1[5-7][0-9]{8,9}|(?!700|800|900)[2-9][0-9]{4,11})$/
  },
  in: {
    code: '91',
    // A mobile is ten digits and is also written with the leading 0, the way
    // it is dialled from a landline. A landline is the trunk 0, its area code
    // and the subscriber number, eleven digits together. 1800 and 1860 are
    // service ranges and start with a 1 after the 0.
    national: /^(0?[6-9][0-9]{9}|0(?!18|19)[1-57-8][0-9]{9})$/,
    international: /^([6-9][0-9]{9}|(?!18|19)[1-57-8][0-9]{9})$/
  },
  au: {
    code: '61',
    national: /^0[2-478][0-9]{8}$/,
    international: /^[2-478][0-9]{8}$/
  },
  fr: {
    code: '33',
    // 01 to 05 are geographic and 06 and 07 mobile; 08 (special) and 09
    // (platforms) are out.
    national: /^0[1-7][0-9]{8}$/,
    international: /^[1-7][0-9]{8}$/
  }
};

// A trunk 0 in brackets straight after the country code - "+44 (0)20 7946
// 0958", the way it is printed in a signature - is the one place the 0 is
// forgiven. Only exactly there: "+44 020 ..." is still refused.
const withoutBracketedTrunk = (rest) => rest.replace(/^\s*\(\s*0\s*\)\s*/, '');

// The country code is also written in brackets - "(+44) 20 7946 0958" - and
// that is the same number as "+44 20 7946 0958". Take the brackets off the
// code before anything else reads the number.
const withoutBracketedCode = (text) =>
  text.replace(/^\(\s*\+\s*([0-9]+)\s*\)/, '+$1');

// A plus introduces the country code at the front of the number and belongs
// nowhere else. The digit-only patterns would drop a "+" further in and turn
// "020+7946 0958" into a valid London number, so it is refused here instead.
const hasStrayPlus = (text) => text.indexOf('+', 1) !== -1;

const digitsOnly = (text) => text.replace(/[^0-9]/g, '');

// A number is dialled at home (national format) or with its country code,
// written as +91 or as 0091. Everything else - spaces, dashes, dots,
// brackets - is dropped before the patterns run.
const matchesCountry = (text, rule) => {
  const trimmed = withoutBracketedCode(text.trim());

  if (hasStrayPlus(trimmed)) {
    return false;
  }

  const international = trimmed.startsWith('+')
    ? trimmed.slice(1)
    : trimmed.startsWith('00')
      ? trimmed.slice(2)
      : null;

  if (international === null) {
    return safeRegexTestSync(rule.national, digitsOnly(trimmed));
  }
  if (!international.trimStart().startsWith(rule.code)) {
    return false;
  }
  const rest = withoutBracketedTrunk(
    international.trimStart().slice(rule.code.length)
  );
  return safeRegexTestSync(rule.international, digitsOnly(rest));
};

const phone = (value, format = 'us') => {
  // Accept 'US' as well as 'us'. An unknown format is reported as an error
  // instead of quietly falling back to the 'simple' format.
  const key = String(format).toLowerCase();
  const regex = Object.prototype.hasOwnProperty.call(phoneRegex, key)
    ? phoneRegex[key]
    : null;
  const country = Object.prototype.hasOwnProperty.call(countryPhones, key)
    ? countryPhones[key]
    : null;

  return new BaseValidator(value)
    .required('Phone number is required')
    .custom((val) => {
      // required() already reports a missing value; don't add a second
      // 'Invalid phone number format' error for the same empty field.
      if (val === null || val === undefined || val === '') {
        return true;
      }

      if (!regex && !country) {
        return `Unsupported phone format: ${format}`;
      }

      if (!isText(val)) return 'Invalid phone number format';
      const text = String(val);

      if (country) {
        if (!allowedCharacters.test(text)) {
          return 'Invalid phone number format';
        }
        return matchesCountry(text, country) || 'Invalid phone number format';
      }

      const cleaned = text.replace(/[^+0-9]/g, '');

      if (!safeRegexTestSync(regex, cleaned)) {
        return 'Invalid phone number format';
      }
      return true;
    });
};

module.exports = { phone };
