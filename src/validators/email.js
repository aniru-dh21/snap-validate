const { BaseValidator } = require('../core/BaseValidator');
const { MAX_INPUT_LENGTH } = require('../utils/safeRegex');

const email = (value) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return new BaseValidator(value)
    .transform((v) => (typeof v === 'string' ? v.trim().toLowerCase() : v))
    .required('Email is required')
    .pattern(emailRegex, 'Invalid email format')
    .custom(
      (v) =>
        typeof v !== 'string' ||
        // pattern() has already reported too-long or badly formed values.
        // Check the length first so the regex never runs on huge input.
        v.length > MAX_INPUT_LENGTH ||
        !emailRegex.test(v) ||
        (!v.includes('..') &&
          !v.startsWith('.') &&
          !v.includes('.@') &&
          !v.includes('@.')),
      'Invalid email format'
    );
};

module.exports = { email };
