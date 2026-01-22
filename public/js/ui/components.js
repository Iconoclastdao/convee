/**
 * Convee UI - Components
 * Reusable UI components
 */

import { navigate } from './router.js';

/**
 * Navigation component
 */
export function Nav({ currentPath, identity }) {
  const isActive = (path) => currentPath === path ? 'active' : '';
  
  return `
    <nav class="nav" data-testid="main-nav">
      <div class="container nav-inner">
        <a href="#/" class="nav-logo" data-testid="nav-logo">CONVEE</a>
        
        ${identity ? `
          <div class="nav-links">
            <a href="#/dashboard" class="nav-link ${isActive('/dashboard')}" data-testid="nav-dashboard">
              Dashboard
            </a>
            <a href="#/history" class="nav-link ${isActive('/history')}" data-testid="nav-history">
              History
            </a>
            <a href="#/profile/${identity.did}" class="nav-link ${isActive('/profile')}" data-testid="nav-profile">
              Profile
            </a>
            <a href="#/settings" class="nav-link ${isActive('/settings')}" data-testid="nav-settings">
              <i data-lucide="settings" style="width: 16px; height: 16px;"></i>
            </a>
          </div>
        ` : `
          <div class="nav-links">
            <a href="#/start" class="btn btn-primary btn-sm" data-testid="nav-get-started">
              Get Started
            </a>
          </div>
        `}
      </div>
    </nav>
  `;
}

/**
 * Stat card component
 */
export function StatCard({ label, value, icon, accent = false }) {
  return `
    <div class="card stat" data-testid="stat-${label.toLowerCase().replace(/\s/g, '-')}">
      ${icon ? `<i data-lucide="${icon}" class="${accent ? 'text-accent' : 'text-muted'}" style="width: 20px; height: 20px;"></i>` : ''}
      <span class="stat-value ${accent ? 'text-accent' : ''}">${value}</span>
      <span class="stat-label">${label}</span>
    </div>
  `;
}

/**
 * Commitment card component
 */
export function CommitmentCard({ commitment, onComplete, onAbandon }) {
  const isOverdue = commitment.deadline && commitment.status === 'active' && 
                    Date.now() > commitment.deadline;
  
  const deadlineText = commitment.deadline 
    ? new Date(commitment.deadline).toLocaleDateString()
    : 'No deadline';
  
  const statusBadge = {
    active: '',
    completed: 'badge-success',
    abandoned: 'badge-error'
  }[commitment.status];
  
  return `
    <div class="commitment ${isOverdue ? 'card-accent' : ''}" data-testid="commitment-${commitment.id}">
      <div class="commitment-header">
        <h4 class="commitment-title">${escapeHtml(commitment.title)}</h4>
        <span class="badge ${statusBadge}">${commitment.status}</span>
      </div>
      
      ${commitment.description ? `
        <p class="text-muted" style="font-size: 0.875rem; margin-bottom: var(--space-md);">
          ${escapeHtml(commitment.description)}
        </p>
      ` : ''}
      
      <div class="commitment-meta">
        <span>
          <i data-lucide="calendar" style="width: 12px; height: 12px;"></i>
          ${deadlineText}
        </span>
        <span>
          <i data-lucide="user" style="width: 12px; height: 12px;"></i>
          ${commitment.scope}
        </span>
        ${commitment.delegatedFrom ? `
          <span class="text-accent">
            <i data-lucide="arrow-right" style="width: 12px; height: 12px;"></i>
            Delegated
          </span>
        ` : ''}
      </div>
      
      ${commitment.status === 'active' ? `
        <div class="flex gap-sm mt-md">
          <button class="btn btn-sm btn-primary" onclick="window.completeCommitment('${commitment.id}')" data-testid="complete-${commitment.id}">
            <i data-lucide="check" style="width: 12px; height: 12px;"></i>
            Complete
          </button>
          <button class="btn btn-sm" onclick="window.abandonCommitment('${commitment.id}')" data-testid="abandon-${commitment.id}">
            <i data-lucide="x" style="width: 12px; height: 12px;"></i>
            Abandon
          </button>
        </div>
      ` : ''}
    </div>
  `;
}

/**
 * Pulse log entry component
 */
export function PulseEntry({ pulse }) {
  const actionLabels = {
    CREATE_IDENTITY: 'Identity Created',
    UPDATE_IDENTITY: 'Profile Updated',
    ISSUE_CAPABILITY: 'Capability Issued',
    REVOKE_CAPABILITY: 'Capability Revoked',
    CREATE_COMMITMENT: 'Commitment Created',
    UPDATE_COMMITMENT: 'Commitment Updated',
    COMPLETE_COMMITMENT: 'Commitment Completed',
    ABANDON_COMMITMENT: 'Commitment Abandoned',
    DELEGATE_COMMITMENT: 'Commitment Delegated',
    EMIT_SOCIAL_OBJECT: 'Social Action'
  };
  
  const icons = {
    CREATE_IDENTITY: 'user-plus',
    UPDATE_IDENTITY: 'user-cog',
    ISSUE_CAPABILITY: 'key',
    REVOKE_CAPABILITY: 'key-round',
    CREATE_COMMITMENT: 'plus-circle',
    UPDATE_COMMITMENT: 'edit',
    COMPLETE_COMMITMENT: 'check-circle',
    ABANDON_COMMITMENT: 'x-circle',
    DELEGATE_COMMITMENT: 'arrow-right-circle',
    EMIT_SOCIAL_OBJECT: 'message-circle'
  };
  
  return `
    <div class="pulse-entry" data-testid="pulse-${pulse.hash.substring(0, 8)}">
      <i data-lucide="${icons[pulse.action] || 'circle'}" style="width: 16px; height: 16px; color: var(--fg-subtle);"></i>
      <span class="pulse-action">${actionLabels[pulse.action] || pulse.action}</span>
      <span class="pulse-hash">${pulse.hash.substring(0, 8)}...</span>
      <span class="pulse-time">${formatTime(pulse.time)}</span>
    </div>
  `;
}

/**
 * Streak visualization component
 */
export function StreakDots({ days }) {
  return `
    <div class="streak-dots" data-testid="streak-dots">
      ${days.map(day => `
        <div class="streak-dot ${day.status}" title="${day.date}: ${day.status}"></div>
      `).join('')}
    </div>
  `;
}

/**
 * Progress bar component
 */
export function ProgressBar({ value, max = 100, label = '' }) {
  const percent = Math.min(100, Math.max(0, (value / max) * 100));
  
  return `
    <div class="flex flex-col gap-xs" data-testid="progress-${label.toLowerCase().replace(/\s/g, '-')}">
      ${label ? `<span class="label">${label}</span>` : ''}
      <div class="progress">
        <div class="progress-bar" style="width: ${percent}%"></div>
      </div>
    </div>
  `;
}

/**
 * Modal component
 */
export function Modal({ id, title, content, footer = '' }) {
  return `
    <div class="modal-overlay" id="${id}" data-testid="modal-${id}">
      <div class="modal">
        <div class="modal-header">
          <h3 class="modal-title">${title}</h3>
          <button class="modal-close" onclick="closeModal('${id}')" data-testid="close-modal-${id}">
            <i data-lucide="x" style="width: 20px; height: 20px;"></i>
          </button>
        </div>
        <div class="modal-body">
          ${content}
        </div>
        ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
      </div>
    </div>
  `;
}

/**
 * Toast notification
 */
export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container') || createToastContainer();
  
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span>${message}</span>
    <button onclick="this.parentElement.remove()" style="background: none; border: none; color: var(--fg-muted); cursor: pointer;">
      <i data-lucide="x" style="width: 14px; height: 14px;"></i>
    </button>
  `;
  
  container.appendChild(toast);
  
  if (window.lucide) {
    window.lucide.createIcons();
  }
  
  // Auto-remove after 5 seconds
  setTimeout(() => {
    toast.remove();
  }, 5000);
}

function createToastContainer() {
  const container = document.createElement('div');
  container.id = 'toast-container';
  container.className = 'toast-container';
  document.body.appendChild(container);
  return container;
}

/**
 * Identity card component
 */
export function IdentityCard({ identity, karma, compact = false }) {
  const initials = (identity.name || 'A').substring(0, 2).toUpperCase();
  
  if (compact) {
    return `
      <div class="flex items-center gap-md" data-testid="identity-compact">
        <div class="identity-avatar" style="width: 32px; height: 32px; font-size: 0.75rem;">
          ${initials}
        </div>
        <div>
          <div class="mono" style="font-size: 0.875rem;">${escapeHtml(identity.name || 'Anonymous')}</div>
          <div class="text-subtle" style="font-size: 0.65rem;">${identity.did.substring(0, 20)}...</div>
        </div>
      </div>
    `;
  }
  
  return `
    <div class="identity-card" data-testid="identity-card">
      <div class="flex items-start gap-lg">
        <div class="identity-avatar">${initials}</div>
        <div class="flex-1">
          <h3 class="mono mb-xs">${escapeHtml(identity.name || 'Anonymous')}</h3>
          <div class="identity-did mb-md">${identity.did}</div>
          
          ${karma ? `
            <div class="flex gap-xl">
              ${StatCard({ label: 'Trust', value: karma.trustScore || 100, accent: true })}
              ${StatCard({ label: 'Streak', value: karma.currentStreak || 0 })}
              ${StatCard({ label: 'Completed', value: karma.commitmentsCompleted || 0 })}
            </div>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

/**
 * Loading spinner
 */
export function Loading() {
  return `
    <div class="flex items-center justify-center p-xl" data-testid="loading">
      <div class="loading">
        <div class="loading-dot"></div>
        <div class="loading-dot"></div>
        <div class="loading-dot"></div>
      </div>
    </div>
  `;
}

/**
 * Empty state component
 */
export function EmptyState({ icon, title, description, action }) {
  return `
    <div class="flex flex-col items-center justify-center p-2xl text-center" data-testid="empty-state">
      ${icon ? `<i data-lucide="${icon}" style="width: 48px; height: 48px; color: var(--fg-subtle); margin-bottom: var(--space-lg);"></i>` : ''}
      <h3 class="mono mb-sm">${title}</h3>
      <p class="text-muted mb-lg" style="max-width: 300px;">${description}</p>
      ${action ? action : ''}
    </div>
  `;
}

/**
 * Feature card for landing page
 */
export function FeatureCard({ icon, title, description }) {
  return `
    <div class="feature" data-testid="feature-${title.toLowerCase().replace(/\s/g, '-')}">
      <i data-lucide="${icon}" class="feature-icon"></i>
      <h4 class="feature-title">${title}</h4>
      <p class="feature-desc">${description}</p>
    </div>
  `;
}

/**
 * Helper: Escape HTML
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Helper: Format time
 */
function formatTime(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now - date;
  
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
  
  return date.toLocaleDateString();
}

// Modal helpers
window.openModal = function(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.add('active');
  }
};

window.closeModal = function(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.remove('active');
  }
};

export default {
  Nav,
  StatCard,
  CommitmentCard,
  PulseEntry,
  StreakDots,
  ProgressBar,
  Modal,
  showToast,
  IdentityCard,
  Loading,
  EmptyState,
  FeatureCard
};
