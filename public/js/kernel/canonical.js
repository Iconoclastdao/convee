/**
 * Convee Kernel - Canonical JSON Utilities
 * Deterministic serialization for pulse hashing
 */

/**
 * Recursively sort object keys and arrays for canonical representation
 */
export function canonicalize(obj) {
  if (obj === null || obj === undefined) {
    return null;
  }
  
  if (Array.isArray(obj)) {
    return obj.map(canonicalize);
  }
  
  if (typeof obj === 'object') {
    const sorted = {};
    const keys = Object.keys(obj).sort();
    for (const key of keys) {
      const value = obj[key];
      // Skip undefined values
      if (value !== undefined) {
        sorted[key] = canonicalize(value);
      }
    }
    return sorted;
  }
  
  // Handle numbers - ensure no floating point issues
  if (typeof obj === 'number') {
    if (!Number.isFinite(obj)) {
      throw new Error('Non-finite numbers are not allowed in canonical JSON');
    }
    // Convert to integer if whole number
    if (Number.isInteger(obj)) {
      return obj;
    }
    // For decimals, round to avoid floating point issues
    return Math.round(obj * 1e10) / 1e10;
  }
  
  return obj;
}

/**
 * Convert object to canonical JSON string
 * No whitespace, sorted keys, deterministic output
 */
export function canonicalStringify(obj) {
  return JSON.stringify(canonicalize(obj));
}

/**
 * Parse JSON and return canonicalized object
 */
export function canonicalParse(str) {
  return canonicalize(JSON.parse(str));
}

/**
 * Compare two objects for canonical equality
 */
export function canonicalEquals(a, b) {
  return canonicalStringify(a) === canonicalStringify(b);
}

/**
 * Deep clone an object through canonical serialization
 */
export function canonicalClone(obj) {
  return canonicalParse(canonicalStringify(obj));
}

/**
 * Validate that a string is valid canonical JSON
 */
export function isCanonical(str) {
  try {
    const parsed = JSON.parse(str);
    const recanonical = canonicalStringify(parsed);
    return str === recanonical;
  } catch {
    return false;
  }
}

/**
 * Get a stable hash key for an object
 */
export function getObjectKey(obj) {
  return canonicalStringify(obj);
}

export default {
  canonicalize,
  canonicalStringify,
  canonicalParse,
  canonicalEquals,
  canonicalClone,
  isCanonical,
  getObjectKey
};
