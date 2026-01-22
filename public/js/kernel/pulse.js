/**
 * Convee Kernel - Pulse Definition and Validation
 * The atomic unit of truth in the system
 */

import { sha256, generateNonce } from './crypto.js';
import { canonicalStringify, canonicalize } from './canonical.js';

/**
 * Pulse schema version
 */
export const PULSE_VERSION = 1;

/**
 * Valid action types
 */
export const ActionTypes = {
  // Identity actions
  CREATE_IDENTITY: 'CREATE_IDENTITY',
  UPDATE_IDENTITY: 'UPDATE_IDENTITY',
  
  // Capability actions
  ISSUE_CAPABILITY: 'ISSUE_CAPABILITY',
  REVOKE_CAPABILITY: 'REVOKE_CAPABILITY',
  DELEGATE_CAPABILITY: 'DELEGATE_CAPABILITY',
  
  // Commitment actions
  CREATE_COMMITMENT: 'CREATE_COMMITMENT',
  UPDATE_COMMITMENT: 'UPDATE_COMMITMENT',
  COMPLETE_COMMITMENT: 'COMPLETE_COMMITMENT',
  ABANDON_COMMITMENT: 'ABANDON_COMMITMENT',
  DELEGATE_COMMITMENT: 'DELEGATE_COMMITMENT',
  
  // Social actions
  EMIT_SOCIAL_OBJECT: 'EMIT_SOCIAL_OBJECT',
  
  // Governance actions
  UPDATE_POLICY: 'UPDATE_POLICY'
};

/**
 * Impact domains
 */
export const ImpactDomains = {
  IDENTITY: 'identity',
  CAPABILITY: 'capability',
  GOVERNANCE: 'governance',
  SOCIAL: 'social',
  KARMA: 'karma'
};

/**
 * Create a new pulse object (unsigned)
 */
export function createPulse({
  parent,
  issuer,
  capability,
  action,
  params,
  impact = [],
  time
}) {
  if (!Object.values(ActionTypes).includes(action)) {
    throw new Error(`Invalid action type: ${action}`);
  }
  
  return {
    v: PULSE_VERSION,
    type: 'PULSE',
    hash: '', // Computed after creation
    parent: parent || 'GENESIS',
    issuer,
    capability: capability || null,
    action,
    params: canonicalize(params),
    impact: Array.isArray(impact) ? impact : [impact],
    time: time || Date.now(),
    nonce: generateNonce(),
    sig: '' // Added after signing
  };
}

/**
 * Compute pulse hash
 * Hash is computed over all fields except 'hash' and 'sig'
 */
export async function computePulseHash(pulse) {
  const copy = { ...pulse };
  delete copy.hash;
  delete copy.sig;
  
  const canonical = canonicalStringify(copy);
  return await sha256(canonical);
}

/**
 * Sign a pulse with a keypair
 */
export async function signPulse(pulse, keyPair) {
  // Compute hash first
  const hash = await computePulseHash(pulse);
  pulse.hash = hash;
  
  // Sign the hash
  const signature = await keyPair.sign(hash);
  pulse.sig = signature;
  
  return pulse;
}

/**
 * Validate pulse structure
 */
export function validatePulseStructure(pulse) {
  const errors = [];
  
  // Required fields
  if (pulse.v !== PULSE_VERSION) {
    errors.push(`Invalid version: expected ${PULSE_VERSION}, got ${pulse.v}`);
  }
  
  if (pulse.type !== 'PULSE') {
    errors.push(`Invalid type: expected 'PULSE', got '${pulse.type}'`);
  }
  
  if (!pulse.hash || typeof pulse.hash !== 'string') {
    errors.push('Missing or invalid hash');
  }
  
  if (!pulse.parent || typeof pulse.parent !== 'string') {
    errors.push('Missing or invalid parent');
  }
  
  if (!pulse.issuer || typeof pulse.issuer !== 'string') {
    errors.push('Missing or invalid issuer');
  }
  
  if (!pulse.action || !Object.values(ActionTypes).includes(pulse.action)) {
    errors.push(`Invalid action: ${pulse.action}`);
  }
  
  if (typeof pulse.params !== 'object') {
    errors.push('Missing or invalid params');
  }
  
  if (!Array.isArray(pulse.impact)) {
    errors.push('Impact must be an array');
  }
  
  if (typeof pulse.time !== 'number' || pulse.time <= 0) {
    errors.push('Invalid time');
  }
  
  if (!pulse.nonce || typeof pulse.nonce !== 'string') {
    errors.push('Missing or invalid nonce');
  }
  
  if (!pulse.sig || typeof pulse.sig !== 'string') {
    errors.push('Missing or invalid signature');
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Validate pulse hash
 */
export async function validatePulseHash(pulse) {
  const computedHash = await computePulseHash(pulse);
  return computedHash === pulse.hash;
}

/**
 * Full pulse validation
 */
export async function validatePulse(pulse, state, verifySignature) {
  const errors = [];
  
  // Structure validation
  const structureResult = validatePulseStructure(pulse);
  if (!structureResult.valid) {
    return { valid: false, errors: structureResult.errors };
  }
  
  // Hash validation
  const hashValid = await validatePulseHash(pulse);
  if (!hashValid) {
    errors.push('Hash mismatch');
  }
  
  // Parent validation (skip for genesis)
  if (pulse.parent !== 'GENESIS') {
    if (state && state.meta.head !== pulse.parent) {
      errors.push(`Parent mismatch: expected ${state.meta.head}, got ${pulse.parent}`);
    }
  }
  
  // Signature validation (if verifier provided)
  if (verifySignature) {
    const sigValid = await verifySignature(pulse);
    if (!sigValid) {
      errors.push('Invalid signature');
    }
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Create genesis pulse
 */
export async function createGenesisPulse(issuer, keyPair) {
  const pulse = createPulse({
    parent: 'GENESIS',
    issuer,
    capability: null,
    action: ActionTypes.CREATE_IDENTITY,
    params: {
      did: issuer,
      type: 'root',
      created: Date.now()
    },
    impact: [ImpactDomains.IDENTITY],
    time: Date.now()
  });
  
  return await signPulse(pulse, keyPair);
}

export default {
  PULSE_VERSION,
  ActionTypes,
  ImpactDomains,
  createPulse,
  computePulseHash,
  signPulse,
  validatePulseStructure,
  validatePulseHash,
  validatePulse,
  createGenesisPulse
};
