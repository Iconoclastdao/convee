/**
 * Convee Kernel - Reducers
 * Pure functions for state transitions
 */

import { ActionTypes } from './pulse.js';
import { createCapability, createRootCapabilities } from './capabilities.js';

/**
 * Reducer registry
 * Maps action types to reducer functions
 */
const reducers = {};

/**
 * Register a reducer
 */
export function registerReducer(action, reducer) {
  reducers[action] = reducer;
}

/**
 * Get reducer for an action
 */
export function getReducer(action) {
  return reducers[action] || null;
}

/**
 * Identity Reducers
 */
registerReducer(ActionTypes.CREATE_IDENTITY, (state, pulse) => {
  const { did, type, name, metadata } = pulse.params;
  
  return {
    ...state,
    identity: {
      ...state.identity,
      [did]: {
        did,
        type: type || 'user',
        name: name || null,
        metadata: metadata || {},
        created: pulse.time,
        publicKey: pulse.params.publicKey || null
      }
    }
  };
});

registerReducer(ActionTypes.UPDATE_IDENTITY, (state, pulse) => {
  const { did, updates } = pulse.params;
  const existing = state.identity[did];
  
  if (!existing) {
    throw new Error(`Identity not found: ${did}`);
  }
  
  return {
    ...state,
    identity: {
      ...state.identity,
      [did]: {
        ...existing,
        ...updates,
        updated: pulse.time
      }
    }
  };
});

/**
 * Capability Reducers
 */
registerReducer(ActionTypes.ISSUE_CAPABILITY, (state, pulse) => {
  const capability = createCapability(pulse.params);
  
  return {
    ...state,
    capabilities: {
      ...state.capabilities,
      [capability.id]: capability
    }
  };
});

registerReducer(ActionTypes.REVOKE_CAPABILITY, (state, pulse) => {
  const { id } = pulse.params;
  const existing = state.capabilities[id];
  
  if (!existing) {
    throw new Error(`Capability not found: ${id}`);
  }
  
  return {
    ...state,
    capabilities: {
      ...state.capabilities,
      [id]: {
        ...existing,
        revoked: true,
        revokedAt: pulse.time
      }
    }
  };
});

registerReducer(ActionTypes.DELEGATE_CAPABILITY, (state, pulse) => {
  const { parentId, ...newCapParams } = pulse.params;
  const parentCap = state.capabilities[parentId];
  
  if (!parentCap) {
    throw new Error(`Parent capability not found: ${parentId}`);
  }
  
  const newCapability = createCapability({
    ...newCapParams,
    issuer: pulse.issuer,
    parentId
  });
  
  return {
    ...state,
    capabilities: {
      ...state.capabilities,
      [newCapability.id]: newCapability
    }
  };
});

/**
 * Commitment Reducers
 */
registerReducer(ActionTypes.CREATE_COMMITMENT, (state, pulse) => {
  const {
    id,
    title,
    description,
    author,
    executor,
    deadline,
    scope,
    dependencies,
    metadata
  } = pulse.params;
  
  const commitment = {
    id,
    title,
    description: description || '',
    author: author || pulse.issuer,
    executor: executor || pulse.issuer,
    deadline: deadline || null,
    scope: scope || 'personal',
    dependencies: dependencies || [],
    metadata: metadata || {},
    status: 'active',
    created: pulse.time,
    completedAt: null,
    abandonedAt: null,
    outcome: null
  };
  
  // Update karma for creating commitment
  const authorKarma = state.karma[commitment.author] || createDefaultKarma(commitment.author);
  
  return {
    ...state,
    commitments: {
      ...state.commitments,
      [id]: commitment
    },
    karma: {
      ...state.karma,
      [commitment.author]: {
        ...authorKarma,
        commitmentsCreated: authorKarma.commitmentsCreated + 1,
        activeCommitments: authorKarma.activeCommitments + 1
      }
    }
  };
});

registerReducer(ActionTypes.UPDATE_COMMITMENT, (state, pulse) => {
  const { id, updates } = pulse.params;
  const existing = state.commitments[id];
  
  if (!existing) {
    throw new Error(`Commitment not found: ${id}`);
  }
  
  return {
    ...state,
    commitments: {
      ...state.commitments,
      [id]: {
        ...existing,
        ...updates,
        updated: pulse.time
      }
    }
  };
});

registerReducer(ActionTypes.COMPLETE_COMMITMENT, (state, pulse) => {
  const { id, outcome } = pulse.params;
  const existing = state.commitments[id];
  
  if (!existing) {
    throw new Error(`Commitment not found: ${id}`);
  }
  
  if (existing.status !== 'active') {
    throw new Error(`Commitment is not active: ${id}`);
  }
  
  // Check if completed on time
  const onTime = !existing.deadline || pulse.time <= existing.deadline;
  
  // Update karma
  const executorKarma = state.karma[existing.executor] || createDefaultKarma(existing.executor);
  const newStreak = onTime ? executorKarma.currentStreak + 1 : 0;
  
  return {
    ...state,
    commitments: {
      ...state.commitments,
      [id]: {
        ...existing,
        status: 'completed',
        completedAt: pulse.time,
        outcome: outcome || 'Completed',
        onTime
      }
    },
    karma: {
      ...state.karma,
      [existing.executor]: {
        ...executorKarma,
        commitmentsCompleted: executorKarma.commitmentsCompleted + 1,
        activeCommitments: Math.max(0, executorKarma.activeCommitments - 1),
        currentStreak: newStreak,
        longestStreak: Math.max(executorKarma.longestStreak, newStreak),
        onTimeCompletions: executorKarma.onTimeCompletions + (onTime ? 1 : 0)
      }
    }
  };
});

registerReducer(ActionTypes.ABANDON_COMMITMENT, (state, pulse) => {
  const { id, reason } = pulse.params;
  const existing = state.commitments[id];
  
  if (!existing) {
    throw new Error(`Commitment not found: ${id}`);
  }
  
  if (existing.status !== 'active') {
    throw new Error(`Commitment is not active: ${id}`);
  }
  
  // Update karma - broken streak
  const executorKarma = state.karma[existing.executor] || createDefaultKarma(existing.executor);
  
  return {
    ...state,
    commitments: {
      ...state.commitments,
      [id]: {
        ...existing,
        status: 'abandoned',
        abandonedAt: pulse.time,
        abandonReason: reason || 'No reason provided'
      }
    },
    karma: {
      ...state.karma,
      [existing.executor]: {
        ...executorKarma,
        commitmentsAbandoned: executorKarma.commitmentsAbandoned + 1,
        activeCommitments: Math.max(0, executorKarma.activeCommitments - 1),
        currentStreak: 0 // Streak broken
      }
    }
  };
});

registerReducer(ActionTypes.DELEGATE_COMMITMENT, (state, pulse) => {
  const { id, newExecutor } = pulse.params;
  const existing = state.commitments[id];
  
  if (!existing) {
    throw new Error(`Commitment not found: ${id}`);
  }
  
  // Update karma for old executor
  const oldExecutorKarma = state.karma[existing.executor] || createDefaultKarma(existing.executor);
  // Update karma for new executor
  const newExecutorKarma = state.karma[newExecutor] || createDefaultKarma(newExecutor);
  
  return {
    ...state,
    commitments: {
      ...state.commitments,
      [id]: {
        ...existing,
        executor: newExecutor,
        delegatedFrom: existing.executor,
        delegatedAt: pulse.time
      }
    },
    karma: {
      ...state.karma,
      [existing.executor]: {
        ...oldExecutorKarma,
        activeCommitments: Math.max(0, oldExecutorKarma.activeCommitments - 1),
        delegatedOut: (oldExecutorKarma.delegatedOut || 0) + 1
      },
      [newExecutor]: {
        ...newExecutorKarma,
        activeCommitments: newExecutorKarma.activeCommitments + 1,
        delegatedIn: (newExecutorKarma.delegatedIn || 0) + 1
      }
    }
  };
});

/**
 * Social Reducers
 */
registerReducer(ActionTypes.EMIT_SOCIAL_OBJECT, (state, pulse) => {
  const { type, content, target, visibility } = pulse.params;
  
  const socialObject = {
    id: pulse.hash,
    type: type || 'post',
    author: pulse.issuer,
    content,
    target: target || null,
    visibility: visibility || 'public',
    created: pulse.time
  };
  
  return {
    ...state,
    social: {
      ...state.social,
      objects: {
        ...state.social.objects,
        [socialObject.id]: socialObject
      }
    }
  };
});

/**
 * Governance Reducers
 */
registerReducer(ActionTypes.UPDATE_POLICY, (state, pulse) => {
  const { policyId, rules, metadata } = pulse.params;
  
  return {
    ...state,
    governance: {
      ...state.governance,
      policies: {
        ...state.governance.policies,
        [policyId]: {
          id: policyId,
          rules: rules || {},
          metadata: metadata || {},
          updated: pulse.time,
          updatedBy: pulse.issuer
        }
      }
    }
  };
});

/**
 * Create default karma object for a new identity
 */
function createDefaultKarma(did) {
  return {
    did,
    commitmentsCreated: 0,
    commitmentsCompleted: 0,
    commitmentsAbandoned: 0,
    activeCommitments: 0,
    currentStreak: 0,
    longestStreak: 0,
    onTimeCompletions: 0,
    delegatedIn: 0,
    delegatedOut: 0,
    trustScore: 100 // Start at 100
  };
}

/**
 * Apply a pulse to state using the appropriate reducer
 */
export function applyReducer(state, pulse) {
  const reducer = getReducer(pulse.action);
  
  if (!reducer) {
    throw new Error(`No reducer found for action: ${pulse.action}`);
  }
  
  // Apply reducer
  const newState = reducer(state, pulse);
  
  // Update meta
  return {
    ...newState,
    meta: {
      ...newState.meta,
      head: pulse.hash,
      index: (state.meta?.index || 0) + 1,
      lastUpdate: pulse.time
    }
  };
}

/**
 * Compute trust score from karma
 */
export function computeTrustScore(karma) {
  if (!karma) return 0;
  
  const total = karma.commitmentsCompleted + karma.commitmentsAbandoned;
  if (total === 0) return 100;
  
  const completionRate = karma.commitmentsCompleted / total;
  const onTimeRate = karma.commitmentsCompleted > 0 
    ? karma.onTimeCompletions / karma.commitmentsCompleted 
    : 1;
  const streakBonus = Math.min(karma.longestStreak * 0.5, 10);
  
  return Math.round((completionRate * 70) + (onTimeRate * 20) + streakBonus);
}

export { createDefaultKarma };

export default {
  registerReducer,
  getReducer,
  applyReducer,
  computeTrustScore,
  createDefaultKarma
};
