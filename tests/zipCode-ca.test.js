const { validators } = require('../src/index');

describe('Canadian postal code validation', () => {
  test.each([
    'D1A 1A1',
    'F1A 1A1',
    'I1A 1A1',
    'O1A 1A1',
    'Q1A 1A1',
    'U1A 1A1',
    'W1A 1A1',
    'Z1A 1A1',
    'K1D 1A1',
    'K1F 1A1',
    'K1I 1A1',
    'K1O 1A1',
    'K1Q 1A1',
    'K1U 1A1',
    'K1A 1D1',
    'K1A 1F1',
    'K1A 1I1',
    'K1A 1O1',
    'K1A 1Q1',
    'K1A 1U1'
  ])('rejects %s', (code) => {
    const result = validators.zipCode(code, 'ca').validate();
    expect(result.isValid).toBe(false);
    expect(result.errors).toContain('Invalid zip code format');
  });

  test.each([
    'K1A 0B1',
    'K1A0B1',
    'K1A-0B1',
    'M5V 3L9',
    'K1W 1Z1',
    'K1Z 1W1',
    'h0h 0h0',
    'k1a 0b1'
  ])('accepts %s', (code) => {
    const result = validators.zipCode(code, 'ca').validate();
    expect(result.isValid).toBe(true);
  });
});
