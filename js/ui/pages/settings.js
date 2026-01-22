/**
 * Convee UI - Settings Page
 */

import { Nav, Loading, showToast } from '../components.js';
import { getKernel } from '../../kernel/kernel.js';
import { getSetting, saveSetting, clearAll } from '../../storage/indexdb.js';
import { checkOllama, getStatus as getOllamaStatus } from '../../ai/ollama.js';
import { getConnectionStatus } from '../../p2p/helia.js';
import { navigate } from '../router.js';

export async function SettingsPage() {
  const kernel = getKernel();
  const identity = kernel.getIdentity();
  
  if (!identity) {
    navigate('/start');
    return Loading();
  }
  
  const state = kernel.getState();
  const seed = await getSetting('seed');
  const ollamaStatus = getOllamaStatus();
  const p2pStatus = getConnectionStatus();
  
  return `
    ${Nav({ currentPath: '/settings', identity: state.identity[identity.did] })}
    
    <main class="container py-3xl" style="max-width: 700px;">
      <div class="section-header mb-2xl">
        <span class="section-title">Settings</span>
        <h2>Configuration</h2>
      </div>
      
      <!-- Identity Section -->
      <section class="mb-2xl" data-testid="settings-identity">
        <h3 class="mono mb-md" style="font-size: 0.875rem;">Identity</h3>
        <div class="card p-lg">
          <div class="mb-lg">
            <label class="label">Display Name</label>
            <div class="flex gap-sm">
              <input 
                type="text" 
                id="settings-name" 
                class="input input-boxed flex-1" 
                value="${state.identity[identity.did]?.name || ''}"
                placeholder="Your display name"
                data-testid="settings-name-input"
              />
              <button class="btn" onclick="window.updateName()" data-testid="update-name-btn">
                Update
              </button>
            </div>
          </div>
          
          <div class="mb-lg">
            <label class="label">Your DID</label>
            <input 
              type="text" 
              class="input input-boxed" 
              value="${identity.did}"
              readonly
              style="font-size: 0.7rem;"
              data-testid="settings-did-input"
            />
          </div>
          
          <div>
            <label class="label">Recovery Seed</label>
            <div class="flex gap-sm">
              <input 
                type="password" 
                id="settings-seed" 
                class="input input-boxed flex-1" 
                value="${seed || ''}"
                readonly
                data-testid="settings-seed-input"
              />
              <button class="btn" onclick="window.toggleSeedVisibility()" data-testid="toggle-seed-btn">
                <i data-lucide="eye" style="width: 16px; height: 16px;"></i>
              </button>
              <button class="btn" onclick="window.copySeed()" data-testid="copy-seed-btn">
                <i data-lucide="copy" style="width: 16px; height: 16px;"></i>
              </button>
            </div>
            <p class="text-subtle mt-sm" style="font-size: 0.7rem;">
              Keep this secret. Anyone with your seed can access your identity.
            </p>
          </div>
        </div>
      </section>
      
      <!-- Data Section -->
      <section class="mb-2xl" data-testid="settings-data">
        <h3 class="mono mb-md" style="font-size: 0.875rem;">Data Management</h3>
        <div class="card p-lg">
          <div class="flex flex-col gap-lg">
            <div class="flex justify-between items-center">
              <div>
                <span class="mono" style="font-size: 0.875rem;">Export All Data</span>
                <p class="text-muted" style="font-size: 0.75rem;">Download your complete execution history</p>
              </div>
              <button class="btn" onclick="window.exportAllData()" data-testid="export-all-btn">
                <i data-lucide="download" style="width: 16px; height: 16px;"></i>
                Export
              </button>
            </div>
            
            <div class="flex justify-between items-center">
              <div>
                <span class="mono" style="font-size: 0.875rem;">Import Data</span>
                <p class="text-muted" style="font-size: 0.75rem;">Restore from a previous export</p>
              </div>
              <input type="file" id="import-data-file" accept=".json" style="display: none;" onchange="window.handleImportData(event)" />
              <button class="btn" onclick="document.getElementById('import-data-file').click()" data-testid="import-data-btn">
                <i data-lucide="upload" style="width: 16px; height: 16px;"></i>
                Import
              </button>
            </div>
            
            <div class="pt-lg" style="border-top: 1px solid var(--border);">
              <div class="flex justify-between items-center">
                <div>
                  <span class="mono text-error" style="font-size: 0.875rem;">Clear All Data</span>
                  <p class="text-muted" style="font-size: 0.75rem;">Permanently delete all local data</p>
                </div>
                <button class="btn" style="border-color: var(--error); color: var(--error);" onclick="window.clearAllData()" data-testid="clear-data-btn">
                  <i data-lucide="trash-2" style="width: 16px; height: 16px;"></i>
                  Clear
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
      
      <!-- Integrations Section -->
      <section class="mb-2xl" data-testid="settings-integrations">
        <h3 class="mono mb-md" style="font-size: 0.875rem;">Integrations</h3>
        <div class="card p-lg">
          <div class="flex flex-col gap-lg">
            <!-- Ollama -->
            <div class="flex justify-between items-center">
              <div class="flex items-center gap-md">
                <div class="p-sm" style="background: var(--bg-subtle); border: 1px solid var(--border);">
                  <i data-lucide="brain" style="width: 20px; height: 20px;"></i>
                </div>
                <div>
                  <span class="mono" style="font-size: 0.875rem;">Ollama (Local AI)</span>
                  <p class="text-muted" style="font-size: 0.75rem;">
                    ${ollamaStatus.available ? 'Connected' : 'Not connected'}
                  </p>
                </div>
              </div>
              <span class="badge ${ollamaStatus.available ? 'badge-success' : ''}" data-testid="ollama-status">
                ${ollamaStatus.available ? 'Active' : 'Offline'}
              </span>
            </div>
            
            <!-- P2P -->
            <div class="flex justify-between items-center">
              <div class="flex items-center gap-md">
                <div class="p-sm" style="background: var(--bg-subtle); border: 1px solid var(--border);">
                  <i data-lucide="share-2" style="width: 20px; height: 20px;"></i>
                </div>
                <div>
                  <span class="mono" style="font-size: 0.875rem;">P2P Network (Helia/IPFS)</span>
                  <p class="text-muted" style="font-size: 0.75rem;">
                    ${p2pStatus.connected ? `${p2pStatus.peerCount} peers` : 'Offline mode'}
                  </p>
                </div>
              </div>
              <span class="badge ${p2pStatus.connected ? 'badge-success' : ''}" data-testid="p2p-status">
                ${p2pStatus.connected ? 'Connected' : 'Offline'}
              </span>
            </div>
          </div>
        </div>
      </section>
      
      <!-- Debug Section -->
      <section data-testid="settings-debug">
        <h3 class="mono mb-md" style="font-size: 0.875rem;">Debug Info</h3>
        <div class="card p-lg">
          <pre style="font-family: var(--font-mono); font-size: 0.7rem; color: var(--fg-subtle); overflow-x: auto; white-space: pre-wrap;">
Kernel State Index: ${state.meta.index}
Head Hash: ${state.meta.head}
Pulse Count: ${kernel.getPulseLog().length}
Identities: ${Object.keys(state.identity).length}
Capabilities: ${Object.keys(state.capabilities).length}
Commitments: ${Object.keys(state.commitments).length}
          </pre>
        </div>
      </section>
    </main>
  `;
}

// Global handlers
window.updateName = async function() {
  const input = document.getElementById('settings-name');
  const name = input?.value?.trim();
  
  if (!name) {
    showToast('Please enter a name', 'error');
    return;
  }
  
  try {
    const kernel = getKernel();
    await kernel.updateProfile({ name });
    
    const { savePulses } = await import('../../storage/indexdb.js');
    await savePulses(kernel.getPulseLog());
    
    showToast('Name updated!', 'success');
  } catch (err) {
    console.error('Failed to update name:', err);
    showToast(`Failed: ${err.message}`, 'error');
  }
};

window.toggleSeedVisibility = function() {
  const input = document.getElementById('settings-seed');
  if (input) {
    input.type = input.type === 'password' ? 'text' : 'password';
  }
};

window.copySeed = async function() {
  const input = document.getElementById('settings-seed');
  if (input?.value) {
    await navigator.clipboard.writeText(input.value);
    showToast('Seed copied to clipboard', 'success');
  }
};

window.exportAllData = async function() {
  try {
    const { exportToJSON, downloadExport } = await import('../../storage/export.js');
    const data = await exportToJSON();
    downloadExport(data);
    showToast('Export downloaded', 'success');
  } catch (err) {
    console.error('Export failed:', err);
    showToast(`Export failed: ${err.message}`, 'error');
  }
};

window.handleImportData = async function(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  try {
    const { importFromFile } = await import('../../storage/export.js');
    const result = await importFromFile(file);
    showToast(`Imported ${result.pulseCount} pulses`, 'success');
    navigate('/dashboard');
  } catch (err) {
    console.error('Import failed:', err);
    showToast(`Import failed: ${err.message}`, 'error');
  }
};

window.clearAllData = async function() {
  if (!confirm('Are you sure you want to delete all local data? This cannot be undone!')) {
    return;
  }
  
  if (!confirm('This will delete your identity and all execution history. Are you absolutely sure?')) {
    return;
  }
  
  try {
    await clearAll();
    showToast('All data cleared', 'warning');
    window.location.reload();
  } catch (err) {
    console.error('Failed to clear data:', err);
    showToast(`Failed: ${err.message}`, 'error');
  }
};

export default SettingsPage;
