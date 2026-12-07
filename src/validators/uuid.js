const { BaseValidator } = require('../core/BaseValidator');

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const uuid = (value) => {
  return new BaseValidator(value)
    .required('UUID is required')
    .pattern(uuidRegex, 'Invalid UUID format');
};

module.exports = { uuid };
