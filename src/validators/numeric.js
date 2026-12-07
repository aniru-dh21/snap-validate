const { BaseValidator } = require('../core/BaseValidator');

const numeric = (value) => {
  return new BaseValidator(value)
    .required('Number is required')
    .pattern(/^\d+$/, 'Only numbers are allowed');
};

module.exports = { numeric };
