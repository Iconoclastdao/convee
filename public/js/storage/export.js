/**
 * Convee Storage - Export/Import Utilities
 * Full data portability
 */

import { getAllPulses, savePulses, clearAll } from './indexdb.js';
import { getKernel } from '../kernel/kernel.js';

/**
 * Export all kernel data as JSON
 */
export async function exportToJSON() {
  const kernel = getKernel();
  const data = await kernel.export();
  
  return JSON.stringify(data, null, 2);
}

/**
 * Export and download as file
 */
export function downloadExport(data, filename = 'convee-export.json') {
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Export pulse log only
 */
export async function exportPulseLog() {
  const pulses = await getAllPulses();
  return JSON.stringify(pulses, null, 2);
}

/**
 * Import from JSON string
 */
export async function importFromJSON(jsonString) {
  const data = JSON.parse(jsonString);
  
  if (!data.version || !data.pulseLog) {
    throw new Error('Invalid export format');
  }
  
  const kernel = getKernel();
  await kernel.import(data);
  
  // Save to IndexedDB
  await savePulses(data.pulseLog);
  
  return {
    pulseCount: data.pulseLog.length,
    identity: data.identity
  };
}

/**
 * Import from file
 */
export async function importFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = async (e) => {
      try {
        const result = await importFromJSON(e.target.result);
        resolve(result);
      } catch (err) {
        reject(err);
      }
    };
    
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

/**
 * Create backup with timestamp
 */
export async function createBackup() {
  const data = await exportToJSON();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `convee-backup-${timestamp}.json`;
  
  downloadExport(data, filename);
  
  return filename;
}

/**
 * Reset and restore from backup
 */
export async function restoreFromBackup(file) {
  // Clear existing data
  await clearAll();
  
  // Import backup
  return await importFromFile(file);
}

/**
 * Verify export integrity
 */
export async function verifyExport(jsonString) {
  const data = JSON.parse(jsonString);
  
  const checks = {
    hasVersion: !!data.version,
    hasIdentity: !!data.identity,
    hasPulseLog: Array.isArray(data.pulseLog),
    hasStateHash: !!data.stateHash,
    pulseCount: data.pulseLog?.length || 0
  };
  
  checks.valid = checks.hasVersion && checks.hasIdentity && 
                  checks.hasPulseLog && checks.hasStateHash;
  
  return checks;
}

export default {
  exportToJSON,
  downloadExport,
  exportPulseLog,
  importFromJSON,
  importFromFile,
  createBackup,
  restoreFromBackup,
  verifyExport
};
