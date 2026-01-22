/**
 * Convee UI - Identity Creation Page
 */

import { Nav, Loading, showToast } from '../components.js';
import { getKernel } from '../../kernel/kernel.js';
import { generateSeed } from '../../kernel/crypto.js';
import { savePulses, saveIdentity, saveSetting } from '../../storage/indexdb.js';
import { navigate } from '../router.js';

let seedPhrase = '';
let isCreating = false;

export function IdentityPage() {
  return `
    ${Nav({ currentPath: '/start', identity: null })}
    
    <main class="container" style="max-width: 600px;">
      <section class="py-3xl">
        <div class="section-header">
          <span class="section-title">Identity</span>
          <h2>Create Your<br/>Cryptographic Identity</h2>
        </div>
        
        <p class="text-muted mt-lg mb-2xl">
          Your identity is generated locally using cryptographic keys. 
          No server ever sees your private keys. You own your data completely.
        </p>
        
        <div id="identity-form">
          ${IdentityForm()}
        </div>
      </section>
    </main>
  `;
}

function IdentityForm() {
  return `
    <div class="card p-xl" data-testid="identity-form">
      <div class="mb-xl">
        <label class="label">Display Name</label>
        <input 
          type="text" 
          id="identity-name" 
          class="input input-boxed" 
          placeholder="How should we call you?"
          data-testid="identity-name-input"
        />
      </div>
      
      <div class="mb-xl">
        <label class="label">Recovery Seed (Generated)</label>
        <div class="flex gap-sm">
          <input 
            type="text" 
            id="identity-seed" 
            class="input input-boxed flex-1" 
            placeholder="Click generate to create a seed"
            readonly
            data-testid="identity-seed-input"
          />
          <button class="btn" onclick="window.generateIdentitySeed()" data-testid="generate-seed-btn">
            Generate
          </button>
        </div>
        <p class="text-subtle mt-sm" style="font-size: 0.7rem;">
          Save this seed securely. It's the only way to recover your identity.
        </p>
      </div>
      
      <div class="mb-xl p-md" style="background: var(--bg-subtle); border: 1px solid var(--border);">
        <div class="flex items-start gap-md">
          <i data-lucide="alert-triangle" class="text-warning" style="width: 20px; height: 20px; flex-shrink: 0; margin-top: 2px;"></i>
          <div>
            <p class="mono text-warning" style="font-size: 0.75rem; margin-bottom: 4px;">Important</p>
            <p class="text-muted" style="font-size: 0.8rem;">
              Write down your seed phrase and store it safely. Without it, you cannot recover your identity or data.
            </p>
          </div>
        </div>
      </div>
      
      <div class="flex gap-md">
        <button 
          class="btn btn-primary flex-1" 
          onclick="window.createIdentity()" 
          id="create-identity-btn"
          data-testid="create-identity-btn"
        >
          Create Identity
        </button>
      </div>
      
      <div class="mt-xl pt-xl" style="border-top: 1px solid var(--border);">
        <p class="text-center text-subtle" style="font-size: 0.75rem;">
          Already have an identity? 
          <a href="#/recover" class="text-accent">Recover it</a>
        </p>
      </div>
    </div>
  `;
}

export function RecoverPage() {
  return `
    ${Nav({ currentPath: '/recover', identity: null })}
    
    <main class="container" style="max-width: 600px;">
      <section class="py-3xl">
        <div class="section-header">
          <span class="section-title">Recovery</span>
          <h2>Recover Your Identity</h2>
        </div>
        
        <p class="text-muted mt-lg mb-2xl">
          Enter your recovery seed to restore your cryptographic identity.
        </p>
        
        <div class="card p-xl" data-testid="recover-form">
          <div class="mb-xl">
            <label class="label">Recovery Seed</label>
            <input 
              type="text" 
              id="recover-seed" 
              class="input input-boxed" 
              placeholder="Enter your recovery seed"
              data-testid="recover-seed-input"
            />
          </div>
          
          <div class="mb-xl">
            <label class="label">Import Data (Optional)</label>
            <input 
              type="file" 
              id="import-file" 
              accept=".json"
              style="display: none;"
              onchange="window.handleImportFile(event)"
            />
            <button class="btn w-full" onclick="document.getElementById('import-file').click()" data-testid="import-file-btn">
              <i data-lucide="upload" style="width: 16px; height: 16px;"></i>
              Select Export File
            </button>
            <p class="text-subtle mt-sm" style="font-size: 0.7rem;">
              If you have a previous export, import it to restore your data.
            </p>
          </div>
          
          <button 
            class="btn btn-primary w-full" 
            onclick="window.recoverIdentity()"
            data-testid="recover-identity-btn"
          >
            Recover Identity
          </button>
          
          <div class="mt-xl pt-xl" style="border-top: 1px solid var(--border);">
            <p class="text-center text-subtle" style="font-size: 0.75rem;">
              Don't have an identity? 
              <a href="#/start" class="text-accent">Create one</a>
            </p>
          </div>
        </div>
      </section>
    </main>
  `;
}

// Global functions for onclick handlers
window.generateIdentitySeed = function() {
  seedPhrase = generateSeed();
  const seedInput = document.getElementById('identity-seed');
  if (seedInput) {
    seedInput.value = seedPhrase;
  }
  
  if (window.lucide) {
    window.lucide.createIcons();
  }
};

window.createIdentity = async function() {
  if (isCreating) return;
  
  const nameInput = document.getElementById('identity-name');
  const seedInput = document.getElementById('identity-seed');
  const createBtn = document.getElementById('create-identity-btn');
  
  const name = nameInput?.value?.trim() || 'Anonymous';
  const seed = seedInput?.value?.trim();
  
  if (!seed) {
    showToast('Please generate a recovery seed first', 'error');
    return;
  }
  
  isCreating = true;
  if (createBtn) {
    createBtn.textContent = 'Creating...';
    createBtn.disabled = true;
  }
  
  try {
    const kernel = getKernel();
    await kernel.initialize({ seed, name });
    
    // Save to IndexedDB
    const pulseLog = kernel.getPulseLog();
    await savePulses(pulseLog);
    
    const identity = kernel.getIdentity();
    await saveIdentity({
      did: identity.did,
      publicKey: identity.publicKey,
      name
    });
    
    await saveSetting('currentDid', identity.did);
    await saveSetting('seed', seed); // Note: In production, consider more secure storage
    
    showToast('Identity created successfully!', 'success');
    
    // Navigate to dashboard
    setTimeout(() => {
      navigate('/dashboard');
    }, 500);
    
  } catch (err) {
    console.error('Failed to create identity:', err);
    showToast(`Failed to create identity: ${err.message}`, 'error');
    
    if (createBtn) {
      createBtn.textContent = 'Create Identity';
      createBtn.disabled = false;
    }
  }
  
  isCreating = false;
};

window.recoverIdentity = async function() {
  const seedInput = document.getElementById('recover-seed');
  const seed = seedInput?.value?.trim();
  
  if (!seed) {
    showToast('Please enter your recovery seed', 'error');
    return;
  }
  
  try {
    const kernel = getKernel();
    await kernel.initialize({ seed });
    
    const identity = kernel.getIdentity();
    await saveIdentity({
      did: identity.did,
      publicKey: identity.publicKey
    });
    
    await saveSetting('currentDid', identity.did);
    await saveSetting('seed', seed);
    
    showToast('Identity recovered successfully!', 'success');
    
    setTimeout(() => {
      navigate('/dashboard');
    }, 500);
    
  } catch (err) {
    console.error('Failed to recover identity:', err);
    showToast(`Failed to recover identity: ${err.message}`, 'error');
  }
};

window.handleImportFile = async function(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  try {
    const { importFromFile } = await import('../../storage/export.js');
    const result = await importFromFile(file);
    
    showToast(`Imported ${result.pulseCount} pulses`, 'success');
  } catch (err) {
    console.error('Failed to import file:', err);
    showToast(`Import failed: ${err.message}`, 'error');
  }
};

export default IdentityPage;
