/**
 * Convee UI - Landing Page
 */

import { Nav, FeatureCard } from '../components.js';

export function LandingPage() {
  return `
    ${Nav({ currentPath: '/', identity: null })}
    
    <main class="container">
      <!-- Hero Section -->
      <section class="hero" data-testid="hero-section">
        <h1 class="hero-title">
          Execution is<br/>
          <span class="text-accent">the only truth.</span>
        </h1>
        <p class="hero-subtitle">
          A work platform that turns what you do into something that actually counts. 
          Not posts. Not opinions. Not vibes. Just execution, history, and trust.
        </p>
        <div class="flex gap-md mt-xl">
          <a href="#/start" class="btn btn-primary btn-lg" data-testid="hero-cta">
            Create Your Identity
          </a>
          <a href="#/about" class="btn btn-lg" data-testid="hero-learn-more">
            Learn More
          </a>
        </div>
      </section>
      
      <!-- What Makes It Different -->
      <section class="section" data-testid="features-section">
        <div class="section-header">
          <span class="section-title">Why It Exists</span>
          <h2>Today's tools are broken<br/>in quiet ways.</h2>
        </div>
        
        <div class="grid grid-cols-12 gap-md mt-2xl">
          <div class="col-span-4">
            ${FeatureCard({
              icon: 'shield-check',
              title: 'Your Work Belongs to You',
              description: 'Export everything. Anytime. Completely. No lock-in. No hostage UX.'
            })}
          </div>
          <div class="col-span-4">
            ${FeatureCard({
              icon: 'history',
              title: 'History Doesn\'t Lie',
              description: 'Edits, completions, delegation — all preserved. Nothing silently disappears.'
            })}
          </div>
          <div class="col-span-4">
            ${FeatureCard({
              icon: 'award',
              title: 'Reputation is Earned',
              description: 'Status comes from kept commitments, not engagement farming.'
            })}
          </div>
          <div class="col-span-6">
            ${FeatureCard({
              icon: 'trending-up',
              title: 'Progress is Visible',
              description: 'Not because you posted — but because you delivered. Your execution history speaks for itself.'
            })}
          </div>
          <div class="col-span-6">
            ${FeatureCard({
              icon: 'flame',
              title: 'Streaks Actually Matter',
              description: 'Missed promises break streaks. Kept promises compound trust. Real accountability.'
            })}
          </div>
        </div>
      </section>
      
      <!-- Core Loop -->
      <section class="section" data-testid="loop-section">
        <div class="section-header">
          <span class="section-title">Core Loop</span>
          <h2>Why it's addictive</h2>
        </div>
        
        <div class="grid grid-cols-12 gap-md mt-2xl">
          <div class="col-span-12">
            <div class="card p-xl">
              <div class="flex flex-col gap-lg">
                <div class="flex items-center gap-lg">
                  <span class="stat-value text-accent">01</span>
                  <span class="mono">You commit to something</span>
                </div>
                <div class="flex items-center gap-lg">
                  <span class="stat-value text-accent">02</span>
                  <span class="mono">You complete it</span>
                </div>
                <div class="flex items-center gap-lg">
                  <span class="stat-value text-accent">03</span>
                  <span class="mono">It updates your visible reputation</span>
                </div>
                <div class="flex items-center gap-lg">
                  <span class="stat-value text-accent">04</span>
                  <span class="mono">Your rank, trust, and streak change</span>
                </div>
                <div class="flex items-center gap-lg">
                  <span class="stat-value text-accent">05</span>
                  <span class="mono">You don't want to lose momentum</span>
                </div>
              </div>
              
              <div class="mt-xl pt-xl" style="border-top: 1px solid var(--border);">
                <p class="text-muted">
                  No doomscrolling. No outrage. Just progress.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
      
      <!-- Who It's For -->
      <section class="section" data-testid="audience-section">
        <div class="section-header">
          <span class="section-title">Who This Is For</span>
          <h2>Doers, not talkers.</h2>
        </div>
        
        <div class="grid grid-cols-4 gap-md mt-2xl">
          <div class="card p-lg">
            <i data-lucide="hammer" class="text-accent mb-md" style="width: 24px; height: 24px;"></i>
            <span class="mono">Builders</span>
          </div>
          <div class="card p-lg">
            <i data-lucide="settings" class="text-accent mb-md" style="width: 24px; height: 24px;"></i>
            <span class="mono">Operators</span>
          </div>
          <div class="card p-lg">
            <i data-lucide="users" class="text-accent mb-md" style="width: 24px; height: 24px;"></i>
            <span class="mono">Teams</span>
          </div>
          <div class="card p-lg">
            <i data-lucide="briefcase" class="text-accent mb-md" style="width: 24px; height: 24px;"></i>
            <span class="mono">Freelancers</span>
          </div>
        </div>
        
        <p class="text-muted mt-xl" style="max-width: 500px;">
          If execution matters to you, this tool works. If it doesn't, you'll bounce fast — and that's fine.
        </p>
      </section>
      
      <!-- What It's Not -->
      <section class="section" data-testid="not-section">
        <div class="section-header">
          <span class="section-title">What This Is Not</span>
          <h2>No noise. No games.</h2>
        </div>
        
        <div class="grid grid-cols-3 gap-md mt-2xl">
          <div class="card p-lg flex items-center gap-md">
            <i data-lucide="x" class="text-error" style="width: 20px; height: 20px;"></i>
            <span class="text-muted">Not a social media platform</span>
          </div>
          <div class="card p-lg flex items-center gap-md">
            <i data-lucide="x" class="text-error" style="width: 20px; height: 20px;"></i>
            <span class="text-muted">Not a productivity blog</span>
          </div>
          <div class="card p-lg flex items-center gap-md">
            <i data-lucide="x" class="text-error" style="width: 20px; height: 20px;"></i>
            <span class="text-muted">Not a content feed</span>
          </div>
        </div>
        
        <p class="text-muted mt-xl">
          There are no ads. No algorithmic rage. No engagement bait.
        </p>
      </section>
      
      <!-- Under the Hood -->
      <section class="section" data-testid="tech-section">
        <div class="section-header">
          <span class="section-title">Under The Hood</span>
          <h2>For those who look.</h2>
        </div>
        
        <div class="card p-xl mt-2xl">
          <div class="grid grid-cols-2 gap-xl">
            <div>
              <h4 class="mono mb-md">Sovereign Execution Kernel</h4>
              <ul class="text-muted" style="list-style: none; line-height: 2;">
                <li>• Identity is cryptographically bound</li>
                <li>• Actions are signed</li>
                <li>• Authority is explicit</li>
                <li>• History is append-only</li>
                <li>• State is deterministic and replayable</li>
              </ul>
            </div>
            <div>
              <h4 class="mono mb-md">Local-First, Connected</h4>
              <ul class="text-muted" style="list-style: none; line-height: 2;">
                <li>• Runs entirely in your browser</li>
                <li>• No mandatory server dependency</li>
                <li>• P2P sync via IPFS/Helia</li>
                <li>• Full data export anytime</li>
                <li>• Optional local AI assistance</li>
              </ul>
            </div>
          </div>
          
          <div class="mt-xl pt-xl" style="border-top: 1px solid var(--border);">
            <p class="text-subtle mono" style="font-size: 0.75rem;">
              "Huh… no one can take this away from me" — once you notice.
            </p>
          </div>
        </div>
      </section>
      
      <!-- CTA -->
      <section class="section" data-testid="cta-section">
        <div class="card p-2xl text-center">
          <h2 class="mb-lg">Ready to make execution count?</h2>
          <p class="text-muted mb-xl" style="max-width: 400px; margin-left: auto; margin-right: auto;">
            Create your cryptographic identity. Start tracking commitments. Build verifiable trust.
          </p>
          <a href="#/start" class="btn btn-primary btn-lg" data-testid="cta-start">
            Create Your Identity
          </a>
        </div>
      </section>
      
      <!-- Footer -->
      <footer class="section" style="padding-bottom: var(--space-2xl);">
        <div class="flex justify-between items-center">
          <span class="mono text-subtle" style="font-size: 0.75rem;">CONVEE</span>
          <span class="text-subtle" style="font-size: 0.75rem;">
            Trust should be verifiable, portable, and impossible to fake.
          </span>
        </div>
      </footer>
    </main>
  `;
}

export default LandingPage;
