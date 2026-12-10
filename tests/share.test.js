const {
  parseShareHash,
  buildShareHash,
  MAX_SHARED_VALUE
} = require('../site/share.js');

// Shaped like the real PRESETS in site/main.js (only the parts share.js reads).
const presets = {
  email: {},
  phone: {
    options: [
      {
        type: 'select',
        name: 'format',
        choices: [
          ['us', 'US'],
          ['international', 'International'],
          ['simple', 'Digits only']
        ]
      }
    ]
  },
  postcode: {
    options: [
      {
        type: 'select',
        name: 'country',
        choices: [
          ['uk', 'United Kingdom'],
          ['fr', 'France']
        ]
      }
    ]
  },
  password: {
    shareValue: false,
    options: [
      { type: 'number', name: 'minLength', min: 4, max: 32 },
      { type: 'checkbox', name: 'requireNumbers' }
    ]
  }
};

describe('parseShareHash', () => {
  it('restores the preset, its options and the value', () => {
    expect(
      parseShareHash('#preset=postcode&country=fr&value=75008', presets)
    ).toEqual({
      preset: 'postcode',
      options: { country: 'fr' },
      value: '75008'
    });
  });

  it.each([
    '',
    '#',
    '#main',
    '#%%%garbage',
    '#preset=nope',
    '#preset=__proto__',
    '#preset=constructor'
  ])('returns null for %p', (hash) => {
    expect(parseShareHash(hash, presets)).toBeNull();
  });

  it('works where Object.hasOwn is missing (the site targets es2020)', () => {
    const { hasOwn } = Object;
    delete Object.hasOwn;
    try {
      expect(parseShareHash('#preset=email', presets).preset).toBe('email');
    } finally {
      Object.hasOwn = hasOwn;
    }
  });

  it('works without the leading #', () => {
    expect(parseShareHash('preset=email', presets)).toEqual({
      preset: 'email',
      options: {},
      value: undefined
    });
  });

  it('drops a select value that is not one of the choices', () => {
    expect(
      parseShareHash('#preset=postcode&country=xx', presets).options
    ).toEqual({});
  });

  it.each(['3', '33', '8.5', 'abc', '', '0x10', '1e1', '+12+'])(
    'drops minLength=%p outside the whole numbers 4 to 32',
    (minLength) => {
      const hash = `#preset=password&minLength=${minLength}`;
      expect(parseShareHash(hash, presets).options).toEqual({});
    }
  );

  it('keeps a valid number as a number', () => {
    expect(
      parseShareHash('#preset=password&minLength=12', presets).options
    ).toEqual({ minLength: 12 });
  });

  it('accepts only true or false for a checkbox', () => {
    expect(
      parseShareHash('#preset=password&requireNumbers=yes', presets).options
    ).toEqual({});
    expect(
      parseShareHash('#preset=password&requireNumbers=false', presets).options
    ).toEqual({ requireNumbers: false });
  });

  it('ignores a value for a preset that must not share it', () => {
    expect(
      parseShareHash('#preset=password&value=hunter2', presets).value
    ).toBeUndefined();
  });

  it('caps a long value at 1,000 characters', () => {
    const hash = `#preset=email&value=${'a'.repeat(5000)}`;
    expect(parseShareHash(hash, presets).value).toHaveLength(MAX_SHARED_VALUE);
  });
});

describe('buildShareHash', () => {
  it('writes the preset, its options and the value', () => {
    expect(
      buildShareHash('phone', { format: 'simple' }, '12345', presets)
    ).toBe('#preset=phone&format=simple&value=12345');
  });

  it('leaves out the value for a preset that must not share it', () => {
    const hash = buildShareHash(
      'password',
      { minLength: 12, requireNumbers: false },
      'hunter2',
      presets
    );
    expect(hash).toBe('#preset=password&minLength=12&requireNumbers=false');
  });

  it('caps a long value at 1,000 characters', () => {
    const hash = buildShareHash('email', {}, 'a'.repeat(5000), presets);
    expect(parseShareHash(hash, presets).value).toHaveLength(MAX_SHARED_VALUE);
    expect(hash).toHaveLength('#preset=email&value='.length + MAX_SHARED_VALUE);
  });

  it.each([
    ['postcode', { country: 'uk' }, 'SW1A 1AA'],
    ['phone', { format: 'international' }, '+44 20 7946 0958'],
    ['email', {}, ' Ana&Bo#1@Exämple.COM ']
  ])('round-trips %s', (preset, options, value) => {
    const hash = buildShareHash(preset, options, value, presets);
    expect(parseShareHash(hash, presets)).toEqual({ preset, options, value });
  });
});
