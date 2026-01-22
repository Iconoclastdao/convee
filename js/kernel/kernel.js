/**
 * Convee Kernel - Main Execution Kernel
 * Sovereign execution engine
 */

import { sha256, KeyPair, generateDID, verifySignature } from './crypto.js';
import { canonicalStringify } from './canonical.js';
import { 
  createPulse, 
  signPulse, 
  validatePulse, 
  createGenesisPulse,
  ActionTypes 
} from './pulse.js';
import { authorize, createRootCapabilities } from './capabilities.js';
import { applyReducer, createDefaultKarma } from './reducers.js';
import { createGenesisState, computeStateHash } from './state.js';

/**
 * Convee Kernel Class
 */
export class ConveeKernel {
  constructor() {
    this.state = createGenesisState();
    this.pulseLog = [];
    this.identity = null;
    this.keyPair = null;
    this.listeners = new Map();
  }
  
  /**
   * Initialize kernel with existing identity or create new
   */
  async initialize(options = {}) {
    if (options.seed) {
      // Restore from seed
      this.keyPair = await KeyPair.fromSeed(options.seed);
      const publicKey = await this.keyPair.exportPublicKey();
      this.identity = {
        did: await generateDID(publicKey),
        publicKey
      };
    } else if (options.keyPair) {
      // Use provided keypair
      this.keyPair = options.keyPair;
      const publicKey = await this.keyPair.exportPublicKey();
      this.identity = {
        did: await generateDID(publicKey),
        publicKey
      };
    } else {
      // Generate new identity
      this.keyPair = await KeyPair.generate();
      const publicKey = await this.keyPair.exportPublicKey();
      this.identity = {
        did: await generateDID(publicKey),
        publicKey
      };
    }
    
    // If restoring from pulse log
    if (options.pulseLog && options.pulseLog.length > 0) {
      await this.replay(options.pulseLog);
    } else {
      // Bootstrap new kernel
      await this.bootstrap(options.name);
    }
    
    this.emit('initialized', { did: this.identity.did });
    return this.identity;
  }
  
  /**
   * Bootstrap a new kernel with genesis pulse
   */
  async bootstrap(name = 'Anonymous') {
    // Create genesis pulse
    const genesisPulse = await createGenesisPulse(this.identity.did, this.keyPair);
    genesisPulse.params.publicKey = this.identity.publicKey;
    genesisPulse.params.name = name;
    
    // Re-sign after adding params
    const signed = await signPulse(genesisPulse, this.keyPair);
    
    // Apply genesis
    this.state = applyReducer(this.state, signed);
    this.pulseLog.push(signed);
    
    // Create root capabilities
    const rootCaps = createRootCapabilities(this.identity.did);
    for (const cap of rootCaps) {
      const capPulse = createPulse({
        parent: this.state.meta.head,
        issuer: this.identity.did,
        capability: null, // Genesis caps don't need capability reference
        action: ActionTypes.ISSUE_CAPABILITY,
        params: cap,
        impact: ['capability'],
        time: Date.now()
      });
      
      const signedCap = await signPulse(capPulse, this.keyPair);
      this.state = applyReducer(this.state, signedCap);
      this.pulseLog.push(signedCap);
    }
    
    // Initialize karma
    this.state.karma[this.identity.did] = createDefaultKarma(this.identity.did);
    
    this.emit('bootstrapped', { did: this.identity.did });
  }
  
  /**
   * Replay pulse log to reconstruct state
   */
  async replay(pulses) {
    this.state = createGenesisState();
    this.pulseLog = [];
    
    for (const pulse of pulses) {
      const validation = await validatePulse(pulse, this.state);
      if (!validation.valid) {
        console.error('Invalid pulse during replay:', validation.errors);
        continue;
      }
      
      this.state = applyReducer(this.state, pulse);
      this.pulseLog.push(pulse);
    }
    
    this.emit('replayed', { 
      pulseCount: this.pulseLog.length,
      stateIndex: this.state.meta.index 
    });
  }
  
  /**
   * Execute an action (create and apply pulse)
   */
  async execute(action, params, options = {}) {
    // Find appropriate capability
    const capability = this.findCapability(action);
    if (!capability && !this.isGenesisAction(action)) {
      throw new Error(`No capability found for action: ${action}`);
    }
    
    // Create pulse
    const pulse = createPulse({
      parent: this.state.meta.head,
      issuer: this.identity.did,
      capability: capability?.id || null,
      action,
      params,
      impact: options.impact || [],
      time: Date.now()
    });
    
    // Sign pulse
    const signedPulse = await signPulse(pulse, this.keyPair);
    
    // Validate
    const validation = await validatePulse(signedPulse, this.state);
    if (!validation.valid) {
      throw new Error(`Pulse validation failed: ${validation.errors.join(', ')}`);
    }
    
    // Apply
    this.state = applyReducer(this.state, signedPulse);
    this.pulseLog.push(signedPulse);
    
    this.emit('pulseApplied', signedPulse);
    
    return signedPulse;
  }
  
  /**
   * Find a capability that authorizes an action
   */
  findCapability(action) {
    const caps = Object.values(this.state.capabilities);
    
    for (const cap of caps) {
      if (cap.revoked) continue;
      if (cap.subject !== this.identity.did && cap.subject !== '*') continue;
      
      // Check if verb matches
      if (cap.verb === '*' || cap.verb === action) {
        return cap;
      }
      
      // Check wildcard match
      if (cap.verb && cap.verb.endsWith('_*')) {
        const prefix = cap.verb.slice(0, -1);
        if (action.startsWith(prefix)) return cap;
      }
    }
    
    return null;
  }
  
  /**
   * Check if action is a genesis/bootstrap action
   */
  isGenesisAction(action) {
    return action === ActionTypes.CREATE_IDENTITY || 
           action === ActionTypes.ISSUE_CAPABILITY;
  }
  
  /**
   * Create a commitment
   */
  async createCommitment(data) {
    const id = `commitment:${Date.now()}:${Math.random().toString(36).substr(2, 9)}`;
    
    return await this.execute(ActionTypes.CREATE_COMMITMENT, {
      id,
      title: data.title,
      description: data.description,
      author: this.identity.did,
      executor: data.executor || this.identity.did,
      deadline: data.deadline,
      scope: data.scope || 'personal',
      dependencies: data.dependencies || [],
      metadata: data.metadata || {}
    }, {
      impact: ['karma']
    });
  }
  
  /**
   * Complete a commitment
   */
  async completeCommitment(id, outcome = 'Completed') {
    return await this.execute(ActionTypes.COMPLETE_COMMITMENT, {
      id,
      outcome
    }, {
      impact: ['karma']
    });
  }
  
  /**
   * Abandon a commitment
   */
  async abandonCommitment(id, reason = '') {
    return await this.execute(ActionTypes.ABANDON_COMMITMENT, {
      id,
      reason
    }, {
      impact: ['karma']
    });
  }
  
  /**
   * Delegate a commitment
   */
  async delegateCommitment(id, newExecutor) {
    return await this.execute(ActionTypes.DELEGATE_COMMITMENT, {
      id,
      newExecutor
    }, {
      impact: ['karma']
    });
  }
  
  /**
   * Update identity profile
   */
  async updateProfile(updates) {
    return await this.execute(ActionTypes.UPDATE_IDENTITY, {
      did: this.identity.did,
      updates
    });
  }
  
  /**
   * Get current state
   */
  getState() {
    return this.state;
  }
  
  /**
   * Get pulse log
   */
  getPulseLog() {
    return this.pulseLog;
  }
  
  /**
   * Get current identity
   */
  getIdentity() {
    return this.identity;
  }
  
  /**
   * Export kernel data for backup
   */
  async export() {
    return {
      version: 1,
      identity: this.identity,
      pulseLog: this.pulseLog,
      stateHash: await computeStateHash(this.state),
      exportedAt: Date.now()
    };
  }
  
  /**
   * Import kernel data
   */
  async import(data) {
    if (data.version !== 1) {
      throw new Error(`Unsupported export version: ${data.version}`);
    }
    
    this.identity = data.identity;
    await this.replay(data.pulseLog);
    
    // Verify state hash
    const currentHash = await computeStateHash(this.state);
    if (currentHash !== data.stateHash) {
      console.warn('State hash mismatch after import - state may be inconsistent');
    }
    
    this.emit('imported', { pulseCount: this.pulseLog.length });
  }
  
  /**
   * Event handling
   */
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
    return () => this.off(event, callback);
  }
  
  off(event, callback) {
    const listeners = this.listeners.get(event);
    if (listeners) {
      const index = listeners.indexOf(callback);
      if (index > -1) {
        listeners.splice(index, 1);
      }
    }
  }
  
  emit(event, data) {
    const listeners = this.listeners.get(event);
    if (listeners) {
      listeners.forEach(cb => cb(data));
    }
  }
}

// Singleton instance
let kernelInstance = null;

/**
 * Get or create kernel instance
 */
export function getKernel() {
  if (!kernelInstance) {
    kernelInstance = new ConveeKernel();
  }
  return kernelInstance;
}

/**
 * Reset kernel (for testing)
 */
export function resetKernel() {
  kernelInstance = null;
}

export default {
  ConveeKernel,
  getKernel,
  resetKernel
};
