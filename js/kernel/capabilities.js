/**
 * Convee Kernel - Capability-Based Authority
 * Closed, deterministic authorization language
 */

import { sha256, generateNonce } from './crypto.js';
import { canonicalStringify } from './canonical.js';

/**
 * Delegation levels
 */
export const DelegationLevel = {
  NONE: 'NONE',       // Cannot be delegated
  LIMITED: 'LIMITED', // Can delegate with restrictions
  FULL: 'FULL'        // Full delegation rights
};

/**
 * Capability verbs (what actions are allowed)
 */
export const CapabilityVerbs = {
  // Identity
  CREATE_IDENTITY: 'CREATE_IDENTITY',
  UPDATE_IDENTITY: 'UPDATE_IDENTITY',
  
  // Capabilities
  ISSUE_CAPABILITY: 'ISSUE_CAPABILITY',
  REVOKE_CAPABILITY: 'REVOKE_CAPABILITY',
  
  // Commitments
  CREATE_COMMITMENT: 'CREATE_COMMITMENT',
  UPDATE_COMMITMENT: 'UPDATE_COMMITMENT',
  COMPLETE_COMMITMENT: 'COMPLETE_COMMITMENT',
  ABANDON_COMMITMENT: 'ABANDON_COMMITMENT',
  DELEGATE_COMMITMENT: 'DELEGATE_COMMITMENT',
  
  // Social
  EMIT_SOCIAL_OBJECT: 'EMIT_SOCIAL_OBJECT',
  
  // Governance
  UPDATE_POLICY: 'UPDATE_POLICY',
  
  // Wildcards
  ALL: '*',
  COMMITMENT_ALL: 'COMMITMENT_*'
};

/**
 * Create a capability grant
 */
export function createCapability({
  id,
  issuer,
  subject,
  verb,
  object = '*',
  constraints = {},
  delegation = DelegationLevel.NONE,
  expiry = null
}) {
  return {
    id: id || generateNonce(),
    issuer,
    subject,
    verb,
    object,
    constraints,
    delegation,
    expiry,
    revoked: false,
    created: Date.now()
  };
}

/**
 * Generate capability hash/ID
 */
export async function computeCapabilityId(capability) {
  const copy = { ...capability };
  delete copy.id;
  return await sha256(canonicalStringify(copy));
}

/**
 * Check if subject matches
 */
function isSubject(capability, pulseIssuer) {
  return capability.subject === pulseIssuer || capability.subject === '*';
}

/**
 * Check if verb allows action
 */
function allowsVerb(capability, action) {
  const verb = capability.verb;
  
  // Exact match
  if (verb === action) return true;
  
  // Wildcard match
  if (verb === CapabilityVerbs.ALL) return true;
  
  // Category wildcard (e.g., COMMITMENT_*)
  if (verb.endsWith('_*')) {
    const category = verb.slice(0, -1);
    if (action.startsWith(category)) return true;
  }
  
  // Verb set match
  if (Array.isArray(verb)) {
    return verb.includes(action);
  }
  
  return false;
}

/**
 * Check if object is in scope
 */
function targetsObject(capability, targetObject) {
  const object = capability.object;
  
  // Wildcard
  if (object === '*') return true;
  
  // Exact match
  if (object === targetObject) return true;
  
  // Array match
  if (Array.isArray(object)) {
    return object.includes(targetObject);
  }
  
  // Prefix match (e.g., "commitment:*")
  if (typeof object === 'string' && object.endsWith('*')) {
    const prefix = object.slice(0, -1);
    if (targetObject.startsWith(prefix)) return true;
  }
  
  return false;
}

/**
 * Check if within time constraints
 */
function withinTime(capability, currentTime) {
  if (!capability.expiry) return true;
  return currentTime < capability.expiry;
}

/**
 * Check if capability is revoked
 */
function notRevoked(capability) {
  return !capability.revoked;
}

/**
 * Evaluate constraint predicates
 * Supports AND, OR, NOT operations
 */
function evaluateConstraints(constraints, context) {
  if (!constraints || Object.keys(constraints).length === 0) {
    return true;
  }
  
  // AND: all conditions must be true
  if (constraints.$and) {
    return constraints.$and.every(c => evaluateConstraints(c, context));
  }
  
  // OR: at least one condition must be true
  if (constraints.$or) {
    return constraints.$or.some(c => evaluateConstraints(c, context));
  }
  
  // NOT: condition must be false
  if (constraints.$not) {
    return !evaluateConstraints(constraints.$not, context);
  }
  
  // Field constraints
  for (const [field, condition] of Object.entries(constraints)) {
    if (field.startsWith('$')) continue;
    
    const value = context[field];
    
    if (typeof condition === 'object') {
      // $eq: equals
      if (condition.$eq !== undefined && value !== condition.$eq) return false;
      // $ne: not equals
      if (condition.$ne !== undefined && value === condition.$ne) return false;
      // $gt: greater than
      if (condition.$gt !== undefined && value <= condition.$gt) return false;
      // $gte: greater than or equal
      if (condition.$gte !== undefined && value < condition.$gte) return false;
      // $lt: less than
      if (condition.$lt !== undefined && value >= condition.$lt) return false;
      // $lte: less than or equal
      if (condition.$lte !== undefined && value > condition.$lte) return false;
      // $in: in array
      if (condition.$in !== undefined && !condition.$in.includes(value)) return false;
      // $nin: not in array
      if (condition.$nin !== undefined && condition.$nin.includes(value)) return false;
    } else {
      // Direct equality
      if (value !== condition) return false;
    }
  }
  
  return true;
}

/**
 * Authorize a pulse against a capability
 */
export function authorize(capability, pulse, state) {
  // Check revocation
  if (!notRevoked(capability)) {
    return { authorized: false, reason: 'CAPABILITY_REVOKED' };
  }
  
  // Check subject
  if (!isSubject(capability, pulse.issuer)) {
    return { authorized: false, reason: 'SUBJECT_MISMATCH' };
  }
  
  // Check verb
  if (!allowsVerb(capability, pulse.action)) {
    return { authorized: false, reason: 'VERB_NOT_ALLOWED' };
  }
  
  // Check object scope
  const targetObject = pulse.params?.id || pulse.params?.target || '*';
  if (!targetsObject(capability, targetObject)) {
    return { authorized: false, reason: 'OBJECT_OUT_OF_SCOPE' };
  }
  
  // Check time
  if (!withinTime(capability, pulse.time)) {
    return { authorized: false, reason: 'CAPABILITY_EXPIRED' };
  }
  
  // Check constraints
  const context = {
    ...pulse.params,
    action: pulse.action,
    issuer: pulse.issuer,
    time: pulse.time
  };
  
  if (!evaluateConstraints(capability.constraints, context)) {
    return { authorized: false, reason: 'CONSTRAINT_FAILED' };
  }
  
  return { authorized: true };
}

/**
 * Check if a capability can be delegated
 */
export function canDelegate(capability, newCapability) {
  if (capability.delegation === DelegationLevel.NONE) {
    return { canDelegate: false, reason: 'DELEGATION_NOT_ALLOWED' };
  }
  
  if (capability.delegation === DelegationLevel.LIMITED) {
    // New capability must be a strict subset
    
    // Check verb is subset
    if (newCapability.verb !== capability.verb) {
      if (capability.verb !== CapabilityVerbs.ALL) {
        return { canDelegate: false, reason: 'VERB_EXCEEDS_SCOPE' };
      }
    }
    
    // Check object is subset
    if (capability.object !== '*' && newCapability.object !== capability.object) {
      return { canDelegate: false, reason: 'OBJECT_EXCEEDS_SCOPE' };
    }
    
    // Check expiry is not later
    if (capability.expiry && (!newCapability.expiry || newCapability.expiry > capability.expiry)) {
      return { canDelegate: false, reason: 'EXPIRY_EXCEEDS_PARENT' };
    }
    
    // New capability cannot have higher delegation level
    if (newCapability.delegation === DelegationLevel.FULL && capability.delegation !== DelegationLevel.FULL) {
      return { canDelegate: false, reason: 'DELEGATION_LEVEL_EXCEEDS_PARENT' };
    }
  }
  
  return { canDelegate: true };
}

/**
 * Create root capabilities for a new identity
 */
export function createRootCapabilities(did) {
  return [
    createCapability({
      issuer: did,
      subject: did,
      verb: CapabilityVerbs.ALL,
      object: '*',
      delegation: DelegationLevel.FULL
    }),
    createCapability({
      issuer: did,
      subject: did,
      verb: CapabilityVerbs.ISSUE_CAPABILITY,
      object: '*',
      delegation: DelegationLevel.FULL
    })
  ];
}

export default {
  DelegationLevel,
  CapabilityVerbs,
  createCapability,
  computeCapabilityId,
  authorize,
  canDelegate,
  createRootCapabilities
};
