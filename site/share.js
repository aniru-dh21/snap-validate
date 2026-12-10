// Shareable playground links: the preset, its options and the value live in
// the URL hash, for example #preset=postcode&country=fr&value=75008.
// A shared link comes from a stranger, so everything read here is checked
// against the presets passed in, and anything unknown falls back to defaults.

export const MAX_SHARED_VALUE = 1000;

function readOption(option, raw) {
  if (raw === null) return undefined;
  if (option.type === 'select') {
    return option.choices.some(([value]) => value === raw) ? raw : undefined;
  }
  if (option.type === 'number') {
    if (!/^\d+$/.test(raw)) return undefined;
    const n = Number(raw);
    return n >= option.min && n <= option.max ? n : undefined;
  }
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return undefined;
}

// Returns { preset, options, value } for a valid link, or null (an empty hash,
// #main from the skip link, garbage or an unknown preset).
export function parseShareHash(hash, presets) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const name = params.get('preset');
  const known =
    name !== null && Object.prototype.hasOwnProperty.call(presets, name);
  if (!known) return null;

  const config = presets[name];
  const options = {};
  for (const option of config.options || []) {
    const value = readOption(option, params.get(option.name));
    if (value !== undefined) options[option.name] = value;
  }

  const raw = params.get('value');
  const value =
    raw === null || config.shareValue === false
      ? undefined
      : raw.slice(0, MAX_SHARED_VALUE);
  return { preset: name, options, value };
}

export function buildShareHash(name, options, value, presets) {
  const config = presets[name];
  const params = new URLSearchParams({ preset: name });
  for (const option of config.options || []) {
    if (option.name in options) {
      params.set(option.name, String(options[option.name]));
    }
  }
  if (config.shareValue !== false) {
    params.set('value', value.slice(0, MAX_SHARED_VALUE));
  }
  return `#${params.toString()}`;
}
