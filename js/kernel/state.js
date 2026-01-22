/**
 * Convee Kernel - State Management
 * Deterministic state engine
 */

import { sha256 } from './crypto.js';
import { canonicalStringify } from './canonical.js';

/**
 * Create genesis (initial) state
 */
export function createGenesisState() {
  return {
    identity: {},
    capabilities: {},
    commitments: {},
    karma: {},
    governance: {
      policies: {}
    },
    social: {
      objects: {}
    },
    meta: {
      head: 'GENESIS',
      index: 0,
      created: Date.now(),
      lastUpdate: Date.now()
    }
  };
}

/**
 * Compute state hash for verification
 */
export async function computeStateHash(state) {
  // Remove meta for hash computation
  const hashableState = {
    identity: state.identity,
    capabilities: state.capabilities,
    commitments: state.commitments,
    karma: state.karma,
    governance: state.governance,
    social: state.social
  };
  
  return await sha256(canonicalStringify(hashableState));
}

/**
 * Create a snapshot of current state
 */
export async function createSnapshot(state) {
  const hash = await computeStateHash(state);
  
  return {
    state: JSON.parse(JSON.stringify(state)),
    hash,
    timestamp: Date.now(),
    index: state.meta.index,
    head: state.meta.head
  };
}

/**
 * Verify a snapshot's integrity
 */
export async function verifySnapshot(snapshot) {
  const computedHash = await computeStateHash(snapshot.state);
  return computedHash === snapshot.hash;
}

/**
 * Get all active commitments for a user
 */
export function getActiveCommitments(state, did) {
  return Object.values(state.commitments).filter(
    c => c.status === 'active' && c.executor === did
  );
}

/**
 * Get all commitments created by a user
 */
export function getCreatedCommitments(state, did) {
  return Object.values(state.commitments).filter(
    c => c.author === did
  );
}

/**
 * Get all completed commitments for a user
 */
export function getCompletedCommitments(state, did) {
  return Object.values(state.commitments).filter(
    c => c.status === 'completed' && c.executor === did
  );
}

/**
 * Get karma for a user
 */
export function getKarma(state, did) {
  return state.karma[did] || null;
}

/**
 * Get identity for a DID
 */
export function getIdentity(state, did) {
  return state.identity[did] || null;
}

/**
 * Get capabilities for a subject
 */
export function getCapabilitiesForSubject(state, subject) {
  return Object.values(state.capabilities).filter(
    c => c.subject === subject && !c.revoked
  );
}

/**
 * Compute reputation metrics from state
 */
export function computeReputationMetrics(state, did) {
  const karma = state.karma[did];
  if (!karma) {
    return {
      trustScore: 0,
      completionRate: 0,
      onTimeRate: 0,
      streak: 0,
      totalCommitments: 0
    };
  }
  
  const total = karma.commitmentsCompleted + karma.commitmentsAbandoned;
  
  return {
    trustScore: computeTrustScoreFromKarma(karma),
    completionRate: total > 0 ? (karma.commitmentsCompleted / total) * 100 : 100,
    onTimeRate: karma.commitmentsCompleted > 0 
      ? (karma.onTimeCompletions / karma.commitmentsCompleted) * 100 
      : 100,
    streak: karma.currentStreak,
    longestStreak: karma.longestStreak,
    totalCommitments: karma.commitmentsCreated,
    active: karma.activeCommitments,
    completed: karma.commitmentsCompleted,
    abandoned: karma.commitmentsAbandoned
  };
}

/**
 * Helper to compute trust score
 */
function computeTrustScoreFromKarma(karma) {
  const total = karma.commitmentsCompleted + karma.commitmentsAbandoned;
  if (total === 0) return 100;
  
  const completionRate = karma.commitmentsCompleted / total;
  const onTimeRate = karma.commitmentsCompleted > 0 
    ? karma.onTimeCompletions / karma.commitmentsCompleted 
    : 1;
  const streakBonus = Math.min(karma.longestStreak * 0.5, 10);
  
  return Math.round((completionRate * 70) + (onTimeRate * 20) + streakBonus);
}

/**
 * Get daily activity summary
 */
export function getDailyActivity(state, did, date = new Date()) {
  const dayStart = new Date(date);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(date);
  dayEnd.setHours(23, 59, 59, 999);
  
  const commitments = Object.values(state.commitments).filter(c => {
    const relevant = c.executor === did || c.author === did;
    if (!relevant) return false;
    
    // Created today
    if (c.created >= dayStart.getTime() && c.created <= dayEnd.getTime()) return true;
    // Completed today
    if (c.completedAt && c.completedAt >= dayStart.getTime() && c.completedAt <= dayEnd.getTime()) return true;
    // Active with deadline today
    if (c.status === 'active' && c.deadline && c.deadline >= dayStart.getTime() && c.deadline <= dayEnd.getTime()) return true;
    
    return false;
  });
  
  return {
    created: commitments.filter(c => c.created >= dayStart.getTime() && c.created <= dayEnd.getTime()).length,
    completed: commitments.filter(c => c.completedAt && c.completedAt >= dayStart.getTime() && c.completedAt <= dayEnd.getTime()).length,
    dueTodayActive: commitments.filter(c => c.status === 'active' && c.deadline && c.deadline >= dayStart.getTime() && c.deadline <= dayEnd.getTime()).length,
    total: commitments.length
  };
}

/**
 * Get weekly streak data
 */
export function getWeeklyStreak(state, did) {
  const days = [];
  const now = new Date();
  
  for (let i = 6; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    date.setHours(0, 0, 0, 0);
    
    const dayEnd = new Date(date);
    dayEnd.setHours(23, 59, 59, 999);
    
    const completedToday = Object.values(state.commitments).filter(c => 
      c.executor === did &&
      c.status === 'completed' &&
      c.completedAt >= date.getTime() &&
      c.completedAt <= dayEnd.getTime()
    ).length;
    
    const abandonedToday = Object.values(state.commitments).filter(c =>
      c.executor === did &&
      c.status === 'abandoned' &&
      c.abandonedAt >= date.getTime() &&
      c.abandonedAt <= dayEnd.getTime()
    ).length;
    
    const missedDeadlines = Object.values(state.commitments).filter(c =>
      c.executor === did &&
      c.status === 'active' &&
      c.deadline &&
      c.deadline >= date.getTime() &&
      c.deadline <= dayEnd.getTime()
    ).length;
    
    days.push({
      date: date.toISOString().split('T')[0],
      completed: completedToday,
      abandoned: abandonedToday,
      missed: missedDeadlines,
      status: completedToday > 0 ? 'completed' : 
              (abandonedToday > 0 || missedDeadlines > 0) ? 'missed' : 'pending'
    });
  }
  
  return days;
}

export default {
  createGenesisState,
  computeStateHash,
  createSnapshot,
  verifySnapshot,
  getActiveCommitments,
  getCreatedCommitments,
  getCompletedCommitments,
  getKarma,
  getIdentity,
  getCapabilitiesForSubject,
  computeReputationMetrics,
  getDailyActivity,
  getWeeklyStreak
};
