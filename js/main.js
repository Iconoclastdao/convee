/**
 * Convee - Main Entry Point
 * Pure JS, Browser + Node safe
 */

import { route, initRouter, navigate } from './ui/router.js';
import { getKernel } from './kernel/kernel.js';
import { getAllPulses, getSetting, dbExists } from './storage/indexdb.js';
import { checkOllama } from './ai/ollama.js';
import { initHelia, isHeliaAvailable } from './p2p/helia.js';

// Import pages
import { LandingPage } from './ui/pages/landing.js';
import { IdentityPage, RecoverPage } from './ui/pages/identity.js';
import { DashboardPage } from './ui/pages/dashboard.js';
import { ProfilePage } from './ui/pages/profile.js';
import { HistoryPage } from './ui/pages/history.js';
import { SettingsPage } from './ui/pages/settings.js';

/**
 * Initialize application
 */
async function init() {
  console.log('Convee Kernel Initializing...');
  
  // Check for existing identity
  const hasData = await dbExists();
  let kernel = getKernel();
  
  if (hasData) {
    try {
      // Try to restore from IndexedDB
      const seed = await getSetting('seed');
      const pulses = await getAllPulses();
      
      if (seed && pulses.length > 0) {
        await kernel.initialize({ seed, pulseLog: pulses });
        console.log('Kernel restored from IndexedDB');
      }
    } catch (err) {
      console.warn('Failed to restore kernel:', err);
    }
  }
  
  // Check optional integrations (non-blocking)
  checkOllama().then(status => {
    if (status.available) {
      console.log('Ollama connected:', status.models.length, 'models available');
    }
  });
  
  if (isHeliaAvailable()) {
    initHelia().then(helia => {
      if (helia) {
        console.log('Helia P2P initialized');
      }
    });
  }
  
  // Register routes
  route('/', LandingPage);
  route('/start', IdentityPage);
  route('/recover', RecoverPage);
  route('/dashboard', DashboardPage);
  route('/profile/:did', ProfilePage);
  route('/history', HistoryPage);
  route('/settings', SettingsPage);
  
  // 404 handler
  route('/404', () => `
    <main class="container py-3xl text-center">
      <h1 class="mono text-accent" style="font-size: 6rem;">404</h1>
      <p class="text-muted mt-lg mb-xl">Page not found</p>
      <a href="#/" class="btn btn-primary">Go Home</a>
    </main>
  `);
  
  // About page
  route('/about', () => `
    <nav class="nav">
      <div class="container nav-inner">
        <a href="#/" class="nav-logo">CONVEE</a>
        <div class="nav-links">
          <a href="#/start" class="btn btn-primary btn-sm">Get Started</a>
        </div>
      </div>
    </nav>
    <main class="container py-3xl" style="max-width: 700px;">
      <div class="section-header mb-2xl">
        <span class="section-title">Philosophy</span>
        <h2>Trust should be verifiable, portable, and impossible to fake.</h2>
      </div>
      
      <div class="card p-xl mb-xl">
        <h3 class="mono mb-md">Why This Exists</h3>
        <div class="text-muted" style="line-height: 1.8;">
          <p class="mb-lg">Today's tools are broken in quiet ways:</p>
          <ul style="list-style: none;">
            <li class="mb-sm">• Your work history disappears when an account closes</li>
            <li class="mb-sm">• Reputation resets every time you change platforms</li>
            <li class="mb-sm">• Promises are social, not enforceable</li>
            <li class="mb-sm">• Authority is vague, blame is political</li>
            <li class="mb-sm">• Platforms own your identity and your data</li>
          </ul>
          <p class="mt-lg">This project fixes that — without asking you to learn anything new.</p>
        </div>
      </div>
      
      <div class="card p-xl mb-xl">
        <h3 class="mono mb-md">The Kernel</h3>
        <div class="text-muted" style="line-height: 1.8;">
          <p class="mb-lg">Everything runs on a sovereign execution kernel:</p>
          <ul style="list-style: none;">
            <li class="mb-sm">• <strong class="text-accent">Identity</strong> is cryptographically bound</li>
            <li class="mb-sm">• <strong class="text-accent">Actions</strong> are signed</li>
            <li class="mb-sm">• <strong class="text-accent">Authority</strong> is explicit</li>
            <li class="mb-sm">• <strong class="text-accent">History</strong> is append-only</li>
            <li class="mb-sm">• <strong class="text-accent">State</strong> is deterministic and replayable</li>
          </ul>
        </div>
      </div>
      
      <div class="card p-xl">
        <h3 class="mono mb-md">Local-First, Connected</h3>
        <div class="text-muted" style="line-height: 1.8;">
          <p class="mb-lg">Your data lives on your device:</p>
          <ul style="list-style: none;">
            <li class="mb-sm">• Full kernel runs in the browser</li>
            <li class="mb-sm">• IndexedDB for persistent storage</li>
            <li class="mb-sm">• Optional P2P sync via IPFS/Helia</li>
            <li class="mb-sm">• Optional local AI via Ollama</li>
            <li class="mb-sm">• Export everything, anytime</li>
          </ul>
          <p class="mt-lg">No server required. No lock-in. Your data, your rules.</p>
        </div>
      </div>
      
      <div class="text-center mt-2xl">
        <a href="#/start" class="btn btn-primary btn-lg">Create Your Identity</a>
      </div>
    </main>
  `);
  
  // Initialize router
  initRouter();
  
  console.log('Convee initialized');
}

// Start app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

// Export for debugging
window.Convee = {
  getKernel,
  navigate
};
