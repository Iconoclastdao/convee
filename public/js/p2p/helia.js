/**
 * Convee P2P - Helia/IPFS Integration
 * Distributed pulse synchronization
 */

// Helia configuration
const HELIA_CONFIG = {
  // Topic for pulse broadcast
  PULSE_TOPIC: 'convee-pulses-v1',
  // Topic for identity announcements
  IDENTITY_TOPIC: 'convee-identity-v1',
  // Bootstrap nodes (can be customized)
  BOOTSTRAP: []
};

// P2P state
let helia = null;
let pubsub = null;
let isConnected = false;
let listeners = new Map();

/**
 * Check if Helia is available
 */
export function isHeliaAvailable() {
  return typeof window !== 'undefined' && window.Helia !== undefined;
}

/**
 * Initialize Helia node
 * Note: Requires helia to be loaded via script tag or import
 */
export async function initHelia() {
  if (helia) return helia;
  
  try {
    // Check if Helia is loaded
    if (!isHeliaAvailable()) {
      console.log('Helia not available - running in offline mode');
      return null;
    }
    
    // Create Helia node
    // This is a simplified initialization - in production, configure libp2p
    const { createHelia } = window.Helia;
    helia = await createHelia();
    
    // Get pubsub
    pubsub = helia.libp2p.pubsub;
    
    isConnected = true;
    emit('connected', { peerId: helia.libp2p.peerId.toString() });
    
    // Subscribe to topics
    await subscribeToTopics();
    
    return helia;
  } catch (err) {
    console.error('Failed to initialize Helia:', err);
    return null;
  }
}

/**
 * Subscribe to P2P topics
 */
async function subscribeToTopics() {
  if (!pubsub) return;
  
  // Subscribe to pulse topic
  pubsub.subscribe(HELIA_CONFIG.PULSE_TOPIC);
  pubsub.addEventListener('message', handleMessage);
  
  // Subscribe to identity topic
  pubsub.subscribe(HELIA_CONFIG.IDENTITY_TOPIC);
}

/**
 * Handle incoming P2P message
 */
function handleMessage(event) {
  try {
    const data = JSON.parse(new TextDecoder().decode(event.detail.data));
    
    if (event.detail.topic === HELIA_CONFIG.PULSE_TOPIC) {
      emit('pulse', data);
    } else if (event.detail.topic === HELIA_CONFIG.IDENTITY_TOPIC) {
      emit('identity', data);
    }
  } catch (err) {
    console.error('Failed to parse P2P message:', err);
  }
}

/**
 * Broadcast a pulse to the network
 */
export async function broadcastPulse(pulse) {
  if (!pubsub || !isConnected) {
    console.log('Not connected to P2P network');
    return false;
  }
  
  try {
    const data = new TextEncoder().encode(JSON.stringify(pulse));
    await pubsub.publish(HELIA_CONFIG.PULSE_TOPIC, data);
    return true;
  } catch (err) {
    console.error('Failed to broadcast pulse:', err);
    return false;
  }
}

/**
 * Announce identity to the network
 */
export async function announceIdentity(identity) {
  if (!pubsub || !isConnected) {
    return false;
  }
  
  try {
    const data = new TextEncoder().encode(JSON.stringify({
      type: 'identity_announcement',
      identity,
      timestamp: Date.now()
    }));
    await pubsub.publish(HELIA_CONFIG.IDENTITY_TOPIC, data);
    return true;
  } catch (err) {
    console.error('Failed to announce identity:', err);
    return false;
  }
}

/**
 * Store data on IPFS (returns CID)
 */
export async function storeData(data) {
  if (!helia) return null;
  
  try {
    const { unixfs } = await import('@helia/unixfs');
    const fs = unixfs(helia);
    
    const bytes = new TextEncoder().encode(
      typeof data === 'string' ? data : JSON.stringify(data)
    );
    
    const cid = await fs.addBytes(bytes);
    return cid.toString();
  } catch (err) {
    console.error('Failed to store data on IPFS:', err);
    return null;
  }
}

/**
 * Retrieve data from IPFS by CID
 */
export async function retrieveData(cidString) {
  if (!helia) return null;
  
  try {
    const { unixfs } = await import('@helia/unixfs');
    const { CID } = await import('multiformats/cid');
    
    const fs = unixfs(helia);
    const cid = CID.parse(cidString);
    
    const chunks = [];
    for await (const chunk of fs.cat(cid)) {
      chunks.push(chunk);
    }
    
    const bytes = new Uint8Array(chunks.reduce((acc, chunk) => acc + chunk.length, 0));
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    
    const text = new TextDecoder().decode(bytes);
    
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  } catch (err) {
    console.error('Failed to retrieve data from IPFS:', err);
    return null;
  }
}

/**
 * Get connected peer count
 */
export function getPeerCount() {
  if (!helia) return 0;
  return helia.libp2p.getPeers().length;
}

/**
 * Get peer IDs
 */
export function getPeers() {
  if (!helia) return [];
  return helia.libp2p.getPeers().map(p => p.toString());
}

/**
 * Check connection status
 */
export function getConnectionStatus() {
  return {
    connected: isConnected,
    peerCount: getPeerCount(),
    peerId: helia?.libp2p?.peerId?.toString() || null
  };
}

/**
 * Disconnect from P2P network
 */
export async function disconnect() {
  if (helia) {
    await helia.stop();
    helia = null;
    pubsub = null;
    isConnected = false;
    emit('disconnected', {});
  }
}

/**
 * Event handling
 */
export function on(event, callback) {
  if (!listeners.has(event)) {
    listeners.set(event, []);
  }
  listeners.get(event).push(callback);
  return () => off(event, callback);
}

export function off(event, callback) {
  const eventListeners = listeners.get(event);
  if (eventListeners) {
    const index = eventListeners.indexOf(callback);
    if (index > -1) {
      eventListeners.splice(index, 1);
    }
  }
}

function emit(event, data) {
  const eventListeners = listeners.get(event);
  if (eventListeners) {
    eventListeners.forEach(cb => cb(data));
  }
}

/**
 * Mock P2P for offline/development mode
 */
export const mockP2P = {
  broadcastPulse: async (pulse) => {
    console.log('[Mock P2P] Would broadcast pulse:', pulse.hash);
    return true;
  },
  announceIdentity: async (identity) => {
    console.log('[Mock P2P] Would announce identity:', identity.did);
    return true;
  },
  getConnectionStatus: () => ({
    connected: false,
    peerCount: 0,
    peerId: null,
    mode: 'offline'
  })
};

export default {
  initHelia,
  isHeliaAvailable,
  broadcastPulse,
  announceIdentity,
  storeData,
  retrieveData,
  getPeerCount,
  getPeers,
  getConnectionStatus,
  disconnect,
  on,
  off,
  mockP2P
};
