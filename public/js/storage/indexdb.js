/**
 * Convee Storage - IndexedDB Implementation
 * Persistent storage for pulse log and state
 */

const DB_NAME = 'convee-kernel';
const DB_VERSION = 1;

const STORES = {
  PULSES: 'pulses',
  STATE: 'state',
  IDENTITY: 'identity',
  SETTINGS: 'settings'
};

let db = null;

/**
 * Open database connection
 */
export async function openDB() {
  if (db) return db;
  
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onerror = () => reject(request.error);
    
    request.onsuccess = () => {
      db = request.result;
      resolve(db);
    };
    
    request.onupgradeneeded = (event) => {
      const database = event.target.result;
      
      // Pulses store - indexed by hash and time
      if (!database.objectStoreNames.contains(STORES.PULSES)) {
        const pulseStore = database.createObjectStore(STORES.PULSES, { keyPath: 'hash' });
        pulseStore.createIndex('time', 'time', { unique: false });
        pulseStore.createIndex('issuer', 'issuer', { unique: false });
        pulseStore.createIndex('action', 'action', { unique: false });
      }
      
      // State store - single key for current state
      if (!database.objectStoreNames.contains(STORES.STATE)) {
        database.createObjectStore(STORES.STATE, { keyPath: 'id' });
      }
      
      // Identity store
      if (!database.objectStoreNames.contains(STORES.IDENTITY)) {
        database.createObjectStore(STORES.IDENTITY, { keyPath: 'did' });
      }
      
      // Settings store
      if (!database.objectStoreNames.contains(STORES.SETTINGS)) {
        database.createObjectStore(STORES.SETTINGS, { keyPath: 'key' });
      }
    };
  });
}

/**
 * Close database connection
 */
export function closeDB() {
  if (db) {
    db.close();
    db = null;
  }
}

/**
 * Generic transaction helper
 */
async function transaction(storeName, mode, operation) {
  const database = await openDB();
  
  return new Promise((resolve, reject) => {
    const tx = database.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    
    const request = operation(store);
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Save a pulse
 */
export async function savePulse(pulse) {
  return transaction(STORES.PULSES, 'readwrite', store => 
    store.put(pulse)
  );
}

/**
 * Save multiple pulses
 */
export async function savePulses(pulses) {
  const database = await openDB();
  
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORES.PULSES, 'readwrite');
    const store = tx.objectStore(STORES.PULSES);
    
    pulses.forEach(pulse => store.put(pulse));
    
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Get a pulse by hash
 */
export async function getPulse(hash) {
  return transaction(STORES.PULSES, 'readonly', store => 
    store.get(hash)
  );
}

/**
 * Get all pulses (ordered by time)
 */
export async function getAllPulses() {
  const database = await openDB();
  
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORES.PULSES, 'readonly');
    const store = tx.objectStore(STORES.PULSES);
    const index = store.index('time');
    const request = index.getAll();
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Get pulses by issuer
 */
export async function getPulsesByIssuer(issuer) {
  const database = await openDB();
  
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORES.PULSES, 'readonly');
    const store = tx.objectStore(STORES.PULSES);
    const index = store.index('issuer');
    const request = index.getAll(issuer);
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Get pulse count
 */
export async function getPulseCount() {
  return transaction(STORES.PULSES, 'readonly', store => 
    store.count()
  );
}

/**
 * Save current state snapshot
 */
export async function saveState(state) {
  const stateDoc = {
    id: 'current',
    state,
    savedAt: Date.now()
  };
  
  return transaction(STORES.STATE, 'readwrite', store => 
    store.put(stateDoc)
  );
}

/**
 * Get current state
 */
export async function getState() {
  const doc = await transaction(STORES.STATE, 'readonly', store => 
    store.get('current')
  );
  return doc?.state || null;
}

/**
 * Save identity
 */
export async function saveIdentity(identity) {
  return transaction(STORES.IDENTITY, 'readwrite', store => 
    store.put(identity)
  );
}

/**
 * Get identity
 */
export async function getIdentity(did) {
  return transaction(STORES.IDENTITY, 'readonly', store => 
    store.get(did)
  );
}

/**
 * Get all identities
 */
export async function getAllIdentities() {
  return transaction(STORES.IDENTITY, 'readonly', store => 
    store.getAll()
  );
}

/**
 * Save setting
 */
export async function saveSetting(key, value) {
  return transaction(STORES.SETTINGS, 'readwrite', store => 
    store.put({ key, value })
  );
}

/**
 * Get setting
 */
export async function getSetting(key) {
  const doc = await transaction(STORES.SETTINGS, 'readonly', store => 
    store.get(key)
  );
  return doc?.value;
}

/**
 * Clear all data
 */
export async function clearAll() {
  const database = await openDB();
  
  return new Promise((resolve, reject) => {
    const storeNames = [STORES.PULSES, STORES.STATE, STORES.IDENTITY, STORES.SETTINGS];
    const tx = database.transaction(storeNames, 'readwrite');
    
    storeNames.forEach(name => {
      tx.objectStore(name).clear();
    });
    
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Delete database entirely
 */
export async function deleteDB() {
  closeDB();
  
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

/**
 * Check if database exists
 */
export async function dbExists() {
  return new Promise((resolve) => {
    const request = indexedDB.open(DB_NAME);
    let existed = true;
    
    request.onupgradeneeded = () => {
      existed = false;
    };
    
    request.onsuccess = () => {
      request.result.close();
      if (!existed) {
        indexedDB.deleteDatabase(DB_NAME);
      }
      resolve(existed);
    };
    
    request.onerror = () => resolve(false);
  });
}

export default {
  openDB,
  closeDB,
  savePulse,
  savePulses,
  getPulse,
  getAllPulses,
  getPulsesByIssuer,
  getPulseCount,
  saveState,
  getState,
  saveIdentity,
  getIdentity,
  getAllIdentities,
  saveSetting,
  getSetting,
  clearAll,
  deleteDB,
  dbExists
};
