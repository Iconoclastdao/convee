/**
 * Convee AI - Ollama Integration
 * Local AI for form assistance and suggestions
 */

// Ollama configuration
const OLLAMA_CONFIG = {
  baseUrl: 'http://localhost:11434',
  defaultModel: 'llama3.2',
  timeout: 30000
};

let isOllamaAvailable = false;

/**
 * Check if Ollama is running locally
 */
export async function checkOllama() {
  try {
    const response = await fetch(`${OLLAMA_CONFIG.baseUrl}/api/tags`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000)
    });
    
    if (response.ok) {
      const data = await response.json();
      isOllamaAvailable = true;
      return {
        available: true,
        models: data.models || []
      };
    }
  } catch (err) {
    console.log('Ollama not available:', err.message);
  }
  
  isOllamaAvailable = false;
  return { available: false, models: [] };
}

/**
 * Generate completion with Ollama
 */
export async function generate(prompt, options = {}) {
  if (!isOllamaAvailable) {
    const check = await checkOllama();
    if (!check.available) {
      return { error: 'Ollama not available', fallback: true };
    }
  }
  
  try {
    const response = await fetch(`${OLLAMA_CONFIG.baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: options.model || OLLAMA_CONFIG.defaultModel,
        prompt,
        stream: false,
        options: {
          temperature: options.temperature || 0.7,
          top_p: options.top_p || 0.9
        }
      }),
      signal: AbortSignal.timeout(options.timeout || OLLAMA_CONFIG.timeout)
    });
    
    if (!response.ok) {
      throw new Error(`Ollama error: ${response.status}`);
    }
    
    const data = await response.json();
    return {
      text: data.response,
      model: data.model,
      done: data.done
    };
  } catch (err) {
    console.error('Ollama generation failed:', err);
    return { error: err.message, fallback: true };
  }
}

/**
 * Generate commitment suggestions based on context
 */
export async function suggestCommitment(context) {
  const prompt = `You are helping a user create a work commitment. Based on the following context, suggest a clear, actionable commitment title and description.

Context:
- User's current focus: ${context.focus || 'General work'}
- Time available: ${context.timeframe || 'Flexible'}
- Previous commitments: ${context.previousCommitments?.slice(0, 3).map(c => c.title).join(', ') || 'None'}

Respond in JSON format:
{
  "title": "Clear, actionable commitment title (max 10 words)",
  "description": "Brief description of what will be delivered",
  "suggestedDeadline": "Suggested deadline in ISO format or null",
  "scope": "personal or team"
}

Only respond with valid JSON, no other text.`;

  const result = await generate(prompt, { temperature: 0.8 });
  
  if (result.fallback) {
    return getDefaultSuggestion(context);
  }
  
  try {
    return JSON.parse(result.text);
  } catch {
    return getDefaultSuggestion(context);
  }
}

/**
 * Auto-fill commitment details
 */
export async function autofillCommitment(partial) {
  const prompt = `Complete this work commitment with reasonable defaults:

Title: ${partial.title || '[needs title]'}
Description: ${partial.description || '[needs description]'}

Respond in JSON format:
{
  "title": "Completed title",
  "description": "Completed description (1-2 sentences)",
  "suggestedScope": "personal or team",
  "estimatedEffort": "low, medium, or high"
}

Only respond with valid JSON.`;

  const result = await generate(prompt, { temperature: 0.5 });
  
  if (result.fallback) {
    return {
      title: partial.title || 'New commitment',
      description: partial.description || 'Work to be completed',
      suggestedScope: 'personal',
      estimatedEffort: 'medium'
    };
  }
  
  try {
    return JSON.parse(result.text);
  } catch {
    return {
      title: partial.title || 'New commitment',
      description: partial.description || 'Work to be completed',
      suggestedScope: 'personal',
      estimatedEffort: 'medium'
    };
  }
}

/**
 * Generate outcome summary for completed commitment
 */
export async function generateOutcomeSummary(commitment) {
  const prompt = `Write a brief, professional outcome summary for this completed commitment:

Title: ${commitment.title}
Description: ${commitment.description}
Time taken: ${formatDuration(commitment.completedAt - commitment.created)}

Write a 1-2 sentence summary of what was achieved. Be concise and factual.`;

  const result = await generate(prompt, { temperature: 0.3 });
  
  if (result.fallback) {
    return `Completed: ${commitment.title}`;
  }
  
  return result.text?.trim() || `Completed: ${commitment.title}`;
}

/**
 * Analyze work patterns from pulse log
 */
export async function analyzePatterns(pulses, karma) {
  const recentPulses = pulses.slice(-50);
  const commitmentActions = recentPulses.filter(p => 
    p.action.includes('COMMITMENT')
  );
  
  const prompt = `Analyze this user's work patterns and provide brief insights:

Recent activity:
- Total actions: ${recentPulses.length}
- Commitments created: ${commitmentActions.filter(p => p.action === 'CREATE_COMMITMENT').length}
- Commitments completed: ${commitmentActions.filter(p => p.action === 'COMPLETE_COMMITMENT').length}
- Current streak: ${karma?.currentStreak || 0}
- Trust score: ${karma?.trustScore || 100}

Provide 2-3 brief insights about their work patterns. Be encouraging but honest.
Respond as a JSON array of strings.`;

  const result = await generate(prompt, { temperature: 0.7 });
  
  if (result.fallback) {
    return getDefaultInsights(karma);
  }
  
  try {
    return JSON.parse(result.text);
  } catch {
    return getDefaultInsights(karma);
  }
}

/**
 * Default suggestion when Ollama is unavailable
 */
function getDefaultSuggestion(context) {
  return {
    title: 'New commitment',
    description: 'Define what you will deliver',
    suggestedDeadline: null,
    scope: 'personal'
  };
}

/**
 * Default insights when Ollama is unavailable
 */
function getDefaultInsights(karma) {
  const insights = [];
  
  if (karma?.currentStreak > 0) {
    insights.push(`You're on a ${karma.currentStreak}-day streak. Keep it up!`);
  }
  
  if (karma?.commitmentsCompleted > 0) {
    const rate = karma.commitmentsCompleted / 
      (karma.commitmentsCompleted + karma.commitmentsAbandoned) * 100;
    insights.push(`Your completion rate is ${rate.toFixed(0)}%.`);
  }
  
  if (karma?.activeCommitments > 3) {
    insights.push(`You have ${karma.activeCommitments} active commitments. Consider focusing.`);
  }
  
  return insights.length > 0 ? insights : ['Track your commitments to see insights.'];
}

/**
 * Format duration in human readable form
 */
function formatDuration(ms) {
  const hours = Math.floor(ms / 3600000);
  const days = Math.floor(hours / 24);
  
  if (days > 0) return `${days} day${days > 1 ? 's' : ''}`;
  if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''}`;
  return 'Less than an hour';
}

/**
 * Get Ollama status
 */
export function getStatus() {
  return {
    available: isOllamaAvailable,
    baseUrl: OLLAMA_CONFIG.baseUrl,
    defaultModel: OLLAMA_CONFIG.defaultModel
  };
}

/**
 * Configure Ollama
 */
export function configure(config) {
  if (config.baseUrl) OLLAMA_CONFIG.baseUrl = config.baseUrl;
  if (config.defaultModel) OLLAMA_CONFIG.defaultModel = config.defaultModel;
  if (config.timeout) OLLAMA_CONFIG.timeout = config.timeout;
}

export default {
  checkOllama,
  generate,
  suggestCommitment,
  autofillCommitment,
  generateOutcomeSummary,
  analyzePatterns,
  getStatus,
  configure
};
