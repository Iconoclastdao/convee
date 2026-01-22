/**
 * Convee UI - Router
 * Simple hash-based routing
 */

const routes = new Map();
let currentRoute = null;
let beforeNavigateHooks = [];

/**
 * Register a route
 */
export function route(path, handler) {
  routes.set(path, handler);
}

/**
 * Navigate to a route
 */
export function navigate(path, params = {}) {
  // Run before navigate hooks
  for (const hook of beforeNavigateHooks) {
    const result = hook(path, params);
    if (result === false) return;
  }
  
  window.location.hash = path;
}

/**
 * Get current route
 */
export function getCurrentRoute() {
  return currentRoute;
}

/**
 * Add before navigate hook
 */
export function beforeNavigate(hook) {
  beforeNavigateHooks.push(hook);
  return () => {
    const index = beforeNavigateHooks.indexOf(hook);
    if (index > -1) beforeNavigateHooks.splice(index, 1);
  };
}

/**
 * Parse route from hash
 */
function parseRoute(hash) {
  const path = hash.replace(/^#/, '') || '/';
  const [route, queryString] = path.split('?');
  const params = {};
  
  if (queryString) {
    queryString.split('&').forEach(param => {
      const [key, value] = param.split('=');
      params[key] = decodeURIComponent(value || '');
    });
  }
  
  return { path: route, params };
}

/**
 * Handle route change
 */
async function handleRoute() {
  const { path, params } = parseRoute(window.location.hash);
  
  // Find matching route
  let handler = routes.get(path);
  let routeParams = { ...params };
  
  // Check for dynamic routes
  if (!handler) {
    for (const [pattern, h] of routes) {
      if (pattern.includes(':')) {
        const match = matchDynamicRoute(pattern, path);
        if (match) {
          handler = h;
          routeParams = { ...params, ...match };
          break;
        }
      }
    }
  }
  
  // Fallback to 404 or home
  if (!handler) {
    handler = routes.get('/404') || routes.get('/');
  }
  
  if (handler) {
    currentRoute = { path, params: routeParams };
    
    const app = document.getElementById('app');
    if (app) {
      try {
        const content = await handler(routeParams);
        if (typeof content === 'string') {
          app.innerHTML = content;
        } else if (content instanceof HTMLElement) {
          app.innerHTML = '';
          app.appendChild(content);
        }
        
        // Initialize Lucide icons
        if (window.lucide) {
          window.lucide.createIcons();
        }
        
        // Scroll to top
        window.scrollTo(0, 0);
      } catch (err) {
        console.error('Route handler error:', err);
        app.innerHTML = `<div class="container p-xl"><h1>Error</h1><p class="text-muted">${err.message}</p></div>`;
      }
    }
  }
}

/**
 * Match dynamic route pattern
 */
function matchDynamicRoute(pattern, path) {
  const patternParts = pattern.split('/');
  const pathParts = path.split('/');
  
  if (patternParts.length !== pathParts.length) {
    return null;
  }
  
  const params = {};
  
  for (let i = 0; i < patternParts.length; i++) {
    if (patternParts[i].startsWith(':')) {
      params[patternParts[i].slice(1)] = pathParts[i];
    } else if (patternParts[i] !== pathParts[i]) {
      return null;
    }
  }
  
  return params;
}

/**
 * Initialize router
 */
export function initRouter() {
  window.addEventListener('hashchange', handleRoute);
  handleRoute();
}

/**
 * Link helper for templates
 */
export function link(path, text, className = '') {
  return `<a href="#${path}" class="${className}">${text}</a>`;
}

export default {
  route,
  navigate,
  getCurrentRoute,
  beforeNavigate,
  initRouter,
  link
};
