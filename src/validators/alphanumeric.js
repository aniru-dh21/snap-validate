const { BaseValidator } = require('../core/BaseValidator');

const alphanumeric = (value) => {
  return new BaseValidator(value)
    .required('Value is required')
    .pattern(/^[a-zA-Z0-9]+$/, 'Only letters and numbers are allowed');
};

module.exports = { alphanumeric };
