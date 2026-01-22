/**
 * Convee UI - Profile Page
 */

import { Nav, StatCard, CommitmentCard, StreakDots, ProgressBar, Loading, EmptyState } from '../components.js';
import { getKernel } from '../../kernel/kernel.js';
import { 
  getIdentity,
  getKarma,
  computeReputationMetrics,
  getCompletedCommitments,
  getActiveCommitments,
  getWeeklyStreak
} from '../../kernel/state.js';
import { navigate } from '../router.js';

export async function ProfilePage({ did }) {
  const kernel = getKernel();
  const currentIdentity = kernel.getIdentity();
  
  if (!currentIdentity) {
    navigate('/start');
    return Loading();
  }
  
  const state = kernel.getState();
  const targetDid = did || currentIdentity.did;
  const identity = getIdentity(state, targetDid);
  const karma = getKarma(state, targetDid);
  const metrics = computeReputationMetrics(state, targetDid);
  const completedCommitments = getCompletedCommitments(state, targetDid).slice(0, 10);
  const activeCommitments = getActiveCommitments(state, targetDid);
  const weeklyStreak = getWeeklyStreak(state, targetDid);
  
  const isOwnProfile = targetDid === currentIdentity.did;
  
  if (!identity) {
    return `
      ${Nav({ currentPath: '/profile', identity: state.identity[currentIdentity.did] })}
      <main class="container py-3xl">
        ${EmptyState({
          icon: 'user-x',
          title: 'Identity Not Found',
          description: 'This identity does not exist in the local state.',
          action: `<a href="#/dashboard" class="btn btn-primary">Go to Dashboard</a>`
        })}
      </main>
    `;
  }
  
  const initials = (identity.name || 'A').substring(0, 2).toUpperCase();
  
  return `
    ${Nav({ currentPath: '/profile', identity: state.identity[currentIdentity.did] })}
    
    <main class="container py-3xl" style="max-width: 900px;">
      <!-- Profile Header -->
      <section class="mb-2xl" data-testid="profile-header">
        <div class="card p-xl">
          <div class="flex items-start gap-xl">
            <div class="identity-avatar" style="width: 80px; height: 80px; font-size: 2rem;">
              ${initials}
            </div>
            <div class="flex-1">
              <div class="flex items-center gap-md mb-sm">
                <h1 class="mono" style="font-size: 1.5rem;">${identity.name || 'Anonymous'}</h1>
                ${isOwnProfile ? `<span class="badge">You</span>` : ''}
              </div>
              <p class="text-subtle mono mb-lg" style="font-size: 0.7rem; word-break: break-all;">
                ${targetDid}
              </p>
              
              <!-- Stats Row -->
              <div class="grid grid-cols-4 gap-lg">
                <div class="stat">
                  <span class="stat-value text-accent">${metrics.trustScore}</span>
                  <span class="stat-label">Trust Score</span>
                </div>
                <div class="stat">
                  <span class="stat-value">${metrics.streak}</span>
                  <span class="stat-label">Current Streak</span>
                </div>
                <div class="stat">
                  <span class="stat-value text-success">${metrics.completed}</span>
                  <span class="stat-label">Completed</span>
                </div>
                <div class="stat">
                  <span class="stat-value">${metrics.completionRate.toFixed(0)}%</span>
                  <span class="stat-label">Completion Rate</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      
      <!-- Metrics -->
      <section class="mb-2xl" data-testid="profile-metrics">
        <h3 class="mono mb-md" style="font-size: 0.875rem;">Reputation Metrics</h3>
        <div class="grid grid-cols-2 gap-md">
          <div class="card p-lg">
            <span class="label">On-Time Completion Rate</span>
            ${ProgressBar({ value: metrics.onTimeRate, label: '' })}
            <span class="mono mt-sm" style="font-size: 0.875rem;">${metrics.onTimeRate.toFixed(0)}%</span>
          </div>
          <div class="card p-lg">
            <span class="label">Weekly Activity</span>
            <div class="mt-sm">
              ${StreakDots({ days: weeklyStreak })}
            </div>
            <span class="text-muted mt-sm" style="font-size: 0.75rem;">
              Longest streak: ${metrics.longestStreak} days
            </span>
          </div>
        </div>
      </section>
      
      <!-- Active Commitments (if own profile) -->
      ${isOwnProfile && activeCommitments.length > 0 ? `
        <section class="mb-2xl" data-testid="profile-active">
          <h3 class="mono mb-md" style="font-size: 0.875rem;">Active Commitments</h3>
          <div class="grid gap-md">
            ${activeCommitments.slice(0, 5).map(c => CommitmentCard({ commitment: c })).join('')}
          </div>
          ${activeCommitments.length > 5 ? `
            <a href="#/dashboard" class="btn btn-ghost mt-md">View All Active</a>
          ` : ''}
        </section>
      ` : ''}
      
      <!-- Completed Commitments -->
      <section data-testid="profile-completed">
        <div class="flex justify-between items-center mb-md">
          <h3 class="mono" style="font-size: 0.875rem;">Execution History</h3>
          <span class="text-subtle" style="font-size: 0.75rem;">${metrics.completed} total</span>
        </div>
        
        ${completedCommitments.length > 0 ? `
          <div class="grid gap-md">
            ${completedCommitments.map(c => `
              <div class="card p-md flex justify-between items-center">
                <div>
                  <span class="mono" style="font-size: 0.875rem;">${escapeHtml(c.title)}</span>
                  <div class="text-subtle mt-xs" style="font-size: 0.7rem;">
                    Completed ${formatDate(c.completedAt)}
                    ${c.onTime ? `<span class="text-success ml-sm">On time</span>` : `<span class="text-warning ml-sm">Late</span>`}
                  </div>
                </div>
                <i data-lucide="check-circle" class="text-success" style="width: 20px; height: 20px;"></i>
              </div>
            `).join('')}
          </div>
        ` : EmptyState({
          icon: 'clipboard-list',
          title: 'No completed commitments',
          description: 'Execution history will appear here once commitments are completed.'
        })}
      </section>
      
      <!-- Export Section (own profile only) -->
      ${isOwnProfile ? `
        <section class="mt-2xl pt-2xl" style="border-top: 1px solid var(--border);" data-testid="profile-export">
          <div class="flex justify-between items-center">
            <div>
              <h3 class="mono" style="font-size: 0.875rem;">Your Data</h3>
              <p class="text-muted" style="font-size: 0.75rem;">Export your complete execution history</p>
            </div>
            <button class="btn" onclick="window.exportProfile()" data-testid="export-btn">
              <i data-lucide="download" style="width: 16px; height: 16px;"></i>
              Export Data
            </button>
          </div>
        </section>
      ` : ''}
    </main>
  `;
}

// Helpers
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

// Global handlers
window.exportProfile = async function() {
  try {
    const { exportToJSON, downloadExport } = await import('../../storage/export.js');
    const data = await exportToJSON();
    downloadExport(data);
  } catch (err) {
    console.error('Export failed:', err);
  }
};

export default ProfilePage;
