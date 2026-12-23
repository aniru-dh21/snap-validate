const { BaseValidator } = require('../core/BaseValidator');
const { MAX_INPUT_LENGTH, isText } = require('../utils/safeRegex');

const urlRegex = /^(https?|ftp):\/\/[^\s/$.?#].[^\s]*$/i;

// Returns the host and port of a URL that already matched urlRegex, without
// any `user:pass@`. Returns null when the pattern rule will report the URL.
const getHost = (value) => {
  if (!isText(value)) return null;
  const text = String(value);
  // The pattern rule already reports oversized or malformed URLs.
  if (text.length > MAX_INPUT_LENGTH || !urlRegex.test(text)) return null;

  const start = text.indexOf('://');
  const [authority] = text.slice(start + 3).split(/[/?#]/, 1);
  const host = authority.slice(authority.lastIndexOf('@') + 1);
  // Skip colons inside a bracketed IPv6 address.
  const hostStart = host.startsWith('[') ? host.indexOf(']') + 1 : 0;
  const separator = host.indexOf(':', hostStart);
  if (separator < 0) return { host, port: null };
  return { host: host.slice(0, separator), port: host.slice(separator + 1) };
};

const hasValidPort = (value) => {
  const parts = getHost(value);
  if (!parts || !parts.port) return true;
  return /^\d+$/.test(parts.port) && Number(parts.port) <= 65535;
};

const isValidOctet = (group) =>
  /^\d+$/.test(group) &&
  Number(group) <= 255 &&
  // Leading zeros are refused: some parsers read them as octal.
  (group === '0' || !group.startsWith('0'));

const hasValidHost = (value) => {
  const parts = getHost(value);
  // IPv6 hosts are bracketed and skip these checks.
  if (!parts || parts.host.startsWith('[')) return true;

  // One trailing dot marks a fully qualified name and is not a label.
  const host = parts.host.endsWith('.') ? parts.host.slice(0, -1) : parts.host;
  const labels = host.split('.');
  // Exactly four groups of digits is an IPv4 address.
  if (labels.length === 4 && labels.every((label) => /^\d+$/.test(label))) {
    return labels.every(isValidOctet);
  }
  return labels.every(
    (label) =>
      label.length > 0 && !label.startsWith('-') && !label.endsWith('-')
  );
};

// One rule for both, so a URL with a bad port and a bad host gets one error.
const hasValidAuthority = (value) => hasValidPort(value) && hasValidHost(value);

const url = (value) => {
  return new BaseValidator(value)
    .required('URL is required')
    .pattern(urlRegex, 'Invalid URL format')
    .custom(hasValidAuthority, 'Invalid URL format');
};

module.exports = { url };
