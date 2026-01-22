/**
 * Convee UI - Dashboard Page
 */

import { Nav, StatCard, CommitmentCard, PulseEntry, StreakDots, ProgressBar, Modal, showToast, EmptyState, Loading } from '../components.js';
import { getKernel } from '../../kernel/kernel.js';
import { 
  getActiveCommitments, 
  getKarma, 
  computeReputationMetrics,
  getWeeklyStreak,
  getDailyActivity
} from '../../kernel/state.js';
import { savePulses } from '../../storage/indexdb.js';
import { navigate } from '../router.js';

export async function DashboardPage() {
  const kernel = getKernel();
  const identity = kernel.getIdentity();
  
  if (!identity) {
    navigate('/start');
    return Loading();
  }
  
  const state = kernel.getState();
  const activeCommitments = getActiveCommitments(state, identity.did);
  const karma = getKarma(state, identity.did);
  const metrics = computeReputationMetrics(state, identity.did);
  const weeklyStreak = getWeeklyStreak(state, identity.did);
  const dailyActivity = getDailyActivity(state, identity.did);
  const recentPulses = kernel.getPulseLog().slice(-10).reverse();
  
  return `
    ${Nav({ currentPath: '/dashboard', identity: state.identity[identity.did] })}
    
    <div class="dashboard">
      <!-- Sidebar -->
      <aside class="sidebar" data-testid="dashboard-sidebar">
        <div class="sidebar-section">
          <div class="flex items-center gap-md mb-lg">
            <div class="identity-avatar" style="width: 40px; height: 40px; font-size: 1rem;">
              ${(state.identity[identity.did]?.name || 'A').substring(0, 2).toUpperCase()}
            </div>
            <div>
              <div class="mono" style="font-size: 0.875rem;">${state.identity[identity.did]?.name || 'Anonymous'}</div>
              <div class="text-subtle" style="font-size: 0.6rem;">${identity.did.substring(0, 16)}...</div>
            </div>
          </div>
        </div>
        
        <div class="sidebar-section">
          <span class="sidebar-title">Trust Score</span>
          <div class="stat-value text-accent" style="font-size: 2.5rem;">${metrics.trustScore}</div>
          ${ProgressBar({ value: metrics.trustScore, label: '' })}
        </div>
        
        <div class="sidebar-section">
          <span class="sidebar-title">This Week</span>
          ${StreakDots({ days: weeklyStreak })}
          <div class="flex justify-between mt-sm">
            <span class="text-subtle" style="font-size: 0.65rem;">7 days</span>
            <span class="mono text-accent" style="font-size: 0.75rem;">${metrics.streak} streak</span>
          </div>
        </div>
        
        <div class="sidebar-section">
          <span class="sidebar-title">Quick Stats</span>
          <div class="flex flex-col gap-sm">
            <div class="flex justify-between">
              <span class="text-muted" style="font-size: 0.75rem;">Active</span>
              <span class="mono">${metrics.active}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-muted" style="font-size: 0.75rem;">Completed</span>
              <span class="mono text-success">${metrics.completed}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-muted" style="font-size: 0.75rem;">Abandoned</span>
              <span class="mono text-error">${metrics.abandoned}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-muted" style="font-size: 0.75rem;">On-time Rate</span>
              <span class="mono">${metrics.onTimeRate.toFixed(0)}%</span>
            </div>
          </div>
        </div>
        
        <div class="sidebar-section">
          <button class="btn w-full" onclick="window.openModal('new-commitment-modal')" data-testid="new-commitment-btn">
            <i data-lucide="plus" style="width: 16px; height: 16px;"></i>
            New Commitment
          </button>
        </div>
      </aside>
      
      <!-- Main Content -->
      <main class="main-content" data-testid="dashboard-main">
        <div class="flex justify-between items-center mb-xl">
          <div>
            <h2 class="mono">Today</h2>
            <p class="text-muted" style="font-size: 0.875rem;">
              ${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <div class="flex gap-sm">
            <span class="badge">${dailyActivity.created} created</span>
            <span class="badge badge-success">${dailyActivity.completed} completed</span>
            ${dailyActivity.dueTodayActive > 0 ? `<span class="badge badge-warning">${dailyActivity.dueTodayActive} due</span>` : ''}
          </div>
        </div>
        
        <!-- Active Commitments -->
        <section class="mb-2xl" data-testid="active-commitments-section">
          <div class="flex justify-between items-center mb-md">
            <h3 class="mono" style="font-size: 0.875rem;">Active Commitments</h3>
            <span class="text-subtle" style="font-size: 0.75rem;">${activeCommitments.length} total</span>
          </div>
          
          ${activeCommitments.length > 0 ? `
            <div class="grid gap-md">
              ${activeCommitments.map(c => CommitmentCard({ commitment: c })).join('')}
            </div>
          ` : EmptyState({
            icon: 'target',
            title: 'No active commitments',
            description: 'Create your first commitment to start building your execution history.',
            action: `<button class="btn btn-primary" onclick="window.openModal('new-commitment-modal')" data-testid="empty-new-commitment">Create Commitment</button>`
          })}
        </section>
        
        <!-- Recent Activity -->
        <section data-testid="recent-activity-section">
          <div class="flex justify-between items-center mb-md">
            <h3 class="mono" style="font-size: 0.875rem;">Recent Activity</h3>
            <a href="#/history" class="text-subtle" style="font-size: 0.75rem;">View All</a>
          </div>
          
          ${recentPulses.length > 0 ? `
            <div class="pulse-log">
              ${recentPulses.map(p => PulseEntry({ pulse: p })).join('')}
            </div>
          ` : `
            <div class="card p-lg text-center">
              <p class="text-muted">No activity yet</p>
            </div>
          `}
        </section>
      </main>
    </div>
    
    <!-- New Commitment Modal -->
    ${Modal({
      id: 'new-commitment-modal',
      title: 'New Commitment',
      content: `
        <form id="commitment-form" onsubmit="window.handleCreateCommitment(event)">
          <div class="mb-md">
            <label class="label">Title</label>
            <input 
              type="text" 
              name="title" 
              class="input input-boxed" 
              placeholder="What will you deliver?"
              required
              data-testid="commitment-title-input"
            />
          </div>
          
          <div class="mb-md">
            <label class="label">Description (Optional)</label>
            <textarea 
              name="description" 
              class="input input-boxed" 
              placeholder="More details about the commitment"
              rows="3"
              data-testid="commitment-desc-input"
            ></textarea>
          </div>
          
          <div class="mb-md">
            <label class="label">Deadline (Optional)</label>
            <input 
              type="datetime-local" 
              name="deadline" 
              class="input input-boxed"
              data-testid="commitment-deadline-input"
            />
          </div>
          
          <div class="mb-md">
            <label class="label">Scope</label>
            <select name="scope" class="input input-boxed" data-testid="commitment-scope-select">
              <option value="personal">Personal</option>
              <option value="team">Team</option>
              <option value="public">Public</option>
            </select>
          </div>
          
          <button type="submit" class="btn btn-primary w-full" data-testid="submit-commitment-btn">
            Create Commitment
          </button>
        </form>
      `
    })}
  `;
}

// Global handlers
window.handleCreateCommitment = async function(event) {
  event.preventDefault();
  
  const form = event.target;
  const formData = new FormData(form);
  
  const title = formData.get('title');
  const description = formData.get('description');
  const deadlineStr = formData.get('deadline');
  const scope = formData.get('scope');
  
  const deadline = deadlineStr ? new Date(deadlineStr).getTime() : null;
  
  try {
    const kernel = getKernel();
    await kernel.createCommitment({
      title,
      description,
      deadline,
      scope
    });
    
    // Save updated pulse log
    await savePulses(kernel.getPulseLog());
    
    showToast('Commitment created!', 'success');
    window.closeModal('new-commitment-modal');
    
    // Refresh dashboard
    navigate('/dashboard');
    
  } catch (err) {
    console.error('Failed to create commitment:', err);
    showToast(`Failed: ${err.message}`, 'error');
  }
};

window.completeCommitment = async function(id) {
  try {
    const kernel = getKernel();
    await kernel.completeCommitment(id);
    
    await savePulses(kernel.getPulseLog());
    
    showToast('Commitment completed!', 'success');
    navigate('/dashboard');
    
  } catch (err) {
    console.error('Failed to complete commitment:', err);
    showToast(`Failed: ${err.message}`, 'error');
  }
};

window.abandonCommitment = async function(id) {
  if (!confirm('Are you sure you want to abandon this commitment? This will break your streak.')) {
    return;
  }
  
  try {
    const kernel = getKernel();
    await kernel.abandonCommitment(id, 'User abandoned');
    
    await savePulses(kernel.getPulseLog());
    
    showToast('Commitment abandoned', 'warning');
    navigate('/dashboard');
    
  } catch (err) {
    console.error('Failed to abandon commitment:', err);
    showToast(`Failed: ${err.message}`, 'error');
  }
};

export default DashboardPage;
