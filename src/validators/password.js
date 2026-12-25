const { BaseValidator } = require('../core/BaseValidator');
const { isText } = require('../utils/safeRegex');

const password = (value, options = {}) => {
  const {
    minLength = 8,
    maxLength,
    requireUppercase = true,
    requireLowercase = true,
    requireNumbers = true,
    requireSpecialChars = false
  } = options;

  // A bad maxLength is a programming mistake, not a bad password, so throw
  // instead of failing every value (same approach as between()).
  if (maxLength !== undefined) {
    if (typeof maxLength !== 'number' || Number.isNaN(maxLength)) {
      const shown =
        typeof maxLength === 'string' ? `'${maxLength}'` : String(maxLength);
      throw new TypeError(
        `password(): maxLength must be a number, got ${shown}`
      );
    }
    if (typeof minLength === 'number' && maxLength < minLength) {
      throw new TypeError(
        `password(): maxLength (${maxLength}) is smaller than minLength (${minLength})`
      );
    }
  }

  const validator = new BaseValidator(value)
    .required('Password is required')
    // Arrays, objects and booleans are not passwords. Let required() report
    // null and undefined so they still get only "Password is required".
    .custom((value) => value == null || isText(value), 'Invalid password')
    .min(minLength, `Password must be at least ${minLength} characters`);

  // No maximum by default, so existing code is unchanged.
  if (maxLength !== undefined) {
    validator.max(
      maxLength,
      `Password must be at most ${maxLength} characters`
    );
  }

  if (requireUppercase) {
    validator.pattern(
      /[A-Z]/,
      'Password must contain at least one uppercase letter'
    );
  }
  if (requireLowercase) {
    validator.pattern(
      /[a-z]/,
      'Password must contain at least one lowercase letter'
    );
  }
  if (requireNumbers) {
    validator.pattern(/\d/, 'Password must contain at least one number');
  }
  if (requireSpecialChars) {
    // Any character that is not a letter, digit or whitespace counts as
    // special, so `-`, `_`, `=`, `+`, brackets, slashes and friends are not
    // rejected (see #53). A space on its own still does not count.
    validator.pattern(
      /[^A-Za-z0-9\s]/,
      'Password must contain at least one special character'
    );
  }

  return validator;
};

module.exports = { password };
