/**
 * Convee UI - History Page (Pulse Log)
 */

import { Nav, PulseEntry, Loading, EmptyState } from '../components.js';
import { getKernel } from '../../kernel/kernel.js';
import { navigate } from '../router.js';

export async function HistoryPage() {
  const kernel = getKernel();
  const identity = kernel.getIdentity();
  
  if (!identity) {
    navigate('/start');
    return Loading();
  }
  
  const state = kernel.getState();
  const pulseLog = kernel.getPulseLog();
  
  // Group by date
  const groupedPulses = groupByDate(pulseLog.slice().reverse());
  
  return `
    ${Nav({ currentPath: '/history', identity: state.identity[identity.did] })}
    
    <main class="container py-3xl" style="max-width: 800px;">
      <div class="section-header mb-2xl">
        <span class="section-title">Pulse Log</span>
        <h2>Execution History</h2>
        <p class="text-muted mt-md">
          Every action is recorded as an immutable pulse. This is your complete execution history.
        </p>
      </div>
      
      <!-- Stats -->
      <div class="grid grid-cols-3 gap-md mb-2xl" data-testid="history-stats">
        <div class="card p-lg text-center">
          <span class="stat-value">${pulseLog.length}</span>
          <span class="stat-label">Total Pulses</span>
        </div>
        <div class="card p-lg text-center">
          <span class="stat-value">${state.meta.index}</span>
          <span class="stat-label">State Index</span>
        </div>
        <div class="card p-lg text-center">
          <span class="stat-value mono" style="font-size: 0.7rem;">${state.meta.head.substring(0, 12)}...</span>
          <span class="stat-label">Head Hash</span>
        </div>
      </div>
      
      <!-- Pulse Log -->
      <section data-testid="pulse-log-section">
        ${Object.keys(groupedPulses).length > 0 ? `
          ${Object.entries(groupedPulses).map(([date, pulses]) => `
            <div class="mb-xl">
              <div class="flex items-center gap-md mb-md">
                <span class="mono text-muted" style="font-size: 0.75rem;">${date}</span>
                <div class="flex-1" style="height: 1px; background: var(--border);"></div>
                <span class="text-subtle" style="font-size: 0.7rem;">${pulses.length} pulses</span>
              </div>
              <div class="pulse-log">
                ${pulses.map(p => PulseEntry({ pulse: p })).join('')}
              </div>
            </div>
          `).join('')}
        ` : EmptyState({
          icon: 'scroll',
          title: 'No pulses yet',
          description: 'Your execution history will appear here as you make commitments.',
          action: `<a href="#/dashboard" class="btn btn-primary">Go to Dashboard</a>`
        })}
      </section>
      
      <!-- Technical Details -->
      <section class="mt-3xl pt-2xl" style="border-top: 1px solid var(--border);" data-testid="history-technical">
        <h3 class="mono mb-lg" style="font-size: 0.875rem;">Technical Details</h3>
        
        <div class="card p-lg">
          <div class="flex flex-col gap-md" style="font-family: var(--font-mono); font-size: 0.75rem;">
            <div class="flex justify-between">
              <span class="text-muted">Genesis Hash</span>
              <span class="text-subtle">${pulseLog[0]?.hash?.substring(0, 24) || 'N/A'}...</span>
            </div>
            <div class="flex justify-between">
              <span class="text-muted">Current Head</span>
              <span class="text-subtle">${state.meta.head.substring(0, 24)}...</span>
            </div>
            <div class="flex justify-between">
              <span class="text-muted">Your DID</span>
              <span class="text-subtle">${identity.did.substring(0, 24)}...</span>
            </div>
            <div class="flex justify-between">
              <span class="text-muted">State Version</span>
              <span class="text-subtle">v1</span>
            </div>
          </div>
        </div>
        
        <div class="mt-lg flex gap-md">
          <button class="btn" onclick="window.downloadPulseLog()" data-testid="download-log-btn">
            <i data-lucide="download" style="width: 16px; height: 16px;"></i>
            Download Pulse Log
          </button>
          <button class="btn" onclick="window.verifyIntegrity()" data-testid="verify-integrity-btn">
            <i data-lucide="shield-check" style="width: 16px; height: 16px;"></i>
            Verify Integrity
          </button>
        </div>
      </section>
    </main>
  `;
}

// Helper to group pulses by date
function groupByDate(pulses) {
  const groups = {};
  
  for (const pulse of pulses) {
    const date = new Date(pulse.time).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
    
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(pulse);
  }
  
  return groups;
}

// Global handlers
window.downloadPulseLog = async function() {
  try {
    const { exportPulseLog, downloadExport } = await import('../../storage/export.js');
    const data = await exportPulseLog();
    downloadExport(data, 'convee-pulse-log.json');
  } catch (err) {
    console.error('Download failed:', err);
  }
};

window.verifyIntegrity = async function() {
  const kernel = getKernel();
  const pulses = kernel.getPulseLog();
  
  let valid = true;
  let lastHash = 'GENESIS';
  
  for (const pulse of pulses) {
    if (pulse.parent !== lastHash) {
      valid = false;
      break;
    }
    lastHash = pulse.hash;
  }
  
  if (valid) {
    const { showToast } = await import('../components.js');
    showToast('Integrity verified! All pulses are correctly linked.', 'success');
  } else {
    const { showToast } = await import('../components.js');
    showToast('Integrity check failed! Pulse chain is broken.', 'error');
  }
};

export default HistoryPage;
