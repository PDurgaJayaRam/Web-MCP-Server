// Cloudflare Workers version of the Web Search API
// Copy this file to your Cloudflare Workers project

// Configuration
const CONFIG = {
  MIN_REQUEST_INTERVAL: 1000, // 1 second
  MAX_RESULTS: 10,
  MAX_CONTENT_LENGTH: 5000,
  REQUEST_TIMEOUT: 10000,
  API_KEY: null, // Set your API key here
};

// Rate limiting using Cloudflare's KV store (optional)
let lastRequestTime = 0;

function checkRateLimit() {
  const now = Date.now();
  if (now - lastRequestTime < CONFIG.MIN_REQUEST_INTERVAL) {
    throw new Error('Rate limit: Please wait before making another request');
  }
  lastRequestTime = now;
}

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-API-Key',
};

// Web search using DuckDuckGo HTML version
async function searchWeb(query) {
  checkRateLimit();

  try {
    const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;

    const response = await fetch(searchUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
      },
    });

    if (!response.ok) {
      throw new Error(`DuckDuckGo search failed: ${response.status}`);
    }

    const html = await response.text();
    const results = [];

    // Simple regex-based parsing for Cloudflare Workers (no cheerio)
    const resultRegex = /<div[^>]*class="result"[^>]*>[\s\S]*?<\/div>/g;
    const titleRegex = /<a[^>]*class="result__a"[^>]*>([^<]*)<\/a>/;
    const snippetRegex = /<a[^>]*class="result__snippet"[^>]*>([^<]*)<\/a>/;
    const urlRegex = /<a[^>]*class="result__a"[^>]*href="([^"]*)"/;

    let match;
    let count = 0;

    while ((match = resultRegex.exec(html)) !== null && count < CONFIG.MAX_RESULTS) {
      const resultHtml = match[0];
      const titleMatch = titleRegex.exec(resultHtml);
      const snippetMatch = snippetRegex.exec(resultHtml);
      const urlMatch = urlRegex.exec(resultHtml);

      if (titleMatch && snippetMatch && urlMatch) {
        let url = urlMatch[1];
        // Clean up DuckDuckGo redirect URLs
        url = url.replace(/^\/l\/\?uddg=/, '').replace(/&.*$/, '');
        url = decodeURIComponent(url);

        results.push({
          title: titleMatch[1].trim(),
          url,
          snippet: snippetMatch[1].trim(),
        });
      }

      // Reset regex lastIndex for next iteration
      titleRegex.lastIndex = 0;
      snippetRegex.lastIndex = 0;
      urlRegex.lastIndex = 0;
      count++;
    }

    return results;
  } catch (error) {
    console.error('Search error:', error.message);
    throw new Error(`Search failed: ${error.message}`);
  }
}

// Extract content from a URL
async function extractContent(url) {
  checkRateLimit();

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch ${url}: ${response.status}`);
    }

    const html = await response.text();

    // Remove script, style, and other unwanted elements using regex
    let cleanedHtml = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, '')
      .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, '')
      .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, '')
      .replace(/<aside[^>]*>[\s\S]*?<\/aside>/gi, '');

    // Extract title
    const titleMatch = cleanedHtml.match(/<title[^>]*>([^<]*)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim() : 'No title found';

    // Try to extract content from common selectors
    let content = '';

    const contentSelectors = [
      { regex: /<main[^>]*>([\s\S]*?)<\/main>/i, priority: 1 },
      { regex: /<article[^>]*>([\s\S]*?)<\/article>/i, priority: 2 },
      { regex: /<div[^>]*class="[^"]*content[^"]*"[^>]*>([\s\S]*?)<\/div>/i, priority: 3 },
      { regex: /<div[^>]*id="content"[^>]*>([\s\S]*?)<\/div>/i, priority: 4 },
      { regex: /<div[^>]*id="main"[^>]*>([\s\S]*?)<\/div>/i, priority: 5 },
    ];

    // Sort by priority and try each selector
    contentSelectors.sort((a, b) => a.priority - b.priority);

    for (const selector of contentSelectors) {
      const match = cleanedHtml.match(selector.regex);
      if (match && match[1]) {
        content = match[1]
          .replace(/<[^>]*>/g, ' ') // Remove HTML tags
          .replace(/\s+/g, ' ') // Normalize whitespace
          .trim();

        if (content.length > 100) break; // Found substantial content
      }
    }

    // If no good content found, extract from body
    if (content.length < 100) {
      const bodyMatch = cleanedHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
      if (bodyMatch && bodyMatch[1]) {
        content = bodyMatch[1]
          .replace(/<[^>]*>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
      }
    }

    // Limit content length
    if (content.length > CONFIG.MAX_CONTENT_LENGTH) {
      content = content.substring(0, CONFIG.MAX_CONTENT_LENGTH) + '...';
    }

    return {
      url,
      title,
      content: content || 'No content extracted',
    };
  } catch (error) {
    console.error('Content extraction error:', error.message);
    throw new Error(`Failed to extract content from ${url}: ${error.message}`);
  }
}

// Authentication middleware
function authenticateApiKey(request) {
  if (!CONFIG.API_KEY) {
    return true; // No API key required
  }

  const providedKey = request.headers.get('X-API-Key') ||
                      new URL(request.url).searchParams.get('api_key');

  return providedKey === CONFIG.API_KEY;
}

// API response helper
function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders,
    },
  });
}

// Main request handler
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const method = request.method;

    // Handle CORS preflight
    if (method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      // Health check
      if (url.pathname === '/health') {
        return jsonResponse({
          status: 'ok',
          timestamp: new Date().toISOString(),
          version: '1.0.0',
        });
      }

      // API documentation
      if (url.pathname === '/api') {
        return jsonResponse({
          name: 'Web Search API',
          version: '1.0.0',
          description: 'REST API for web search and content extraction (Cloudflare Workers)',
          endpoints: {
            'GET /api/search': {
              description: 'Search the web using DuckDuckGo',
              parameters: { q: 'string (required) - Search query' },
              example: '/api/search?q=Bihar+elections+2025',
            },
            'GET /api/fetch': {
              description: 'Extract content from a URL',
              parameters: { url: 'string (required) - URL to fetch content from' },
              example: '/api/fetch?url=https://example.com',
            },
          },
          authentication: CONFIG.API_KEY ? {
            type: 'API Key',
            header: 'X-API-Key',
            query_param: 'api_key',
          } : 'None required',
        });
      }

      // Protected API endpoints
      if (url.pathname.startsWith('/api/')) {
        if (!authenticateApiKey(request)) {
          return jsonResponse({ error: 'Invalid or missing API key' }, 401);
        }

        // Search endpoint
        if (url.pathname === '/api/search') {
          if (method === 'GET') {
            const query = url.searchParams.get('q');
            if (!query) {
              return jsonResponse({
                error: 'Query parameter "q" is required'
              }, 400);
            }

            const results = await searchWeb(query);
            return jsonResponse({
              query,
              resultsCount: results.length,
              results,
              timestamp: new Date().toISOString(),
            });
          } else if (method === 'POST') {
            const body = await request.json();
            if (!body.query) {
              return jsonResponse({
                error: 'Query field is required'
              }, 400);
            }

            const results = await searchWeb(body.query);
            return jsonResponse({
              query: body.query,
              resultsCount: results.length,
              results,
              timestamp: new Date().toISOString(),
            });
          }
        }

        // Fetch content endpoint
        if (url.pathname === '/api/fetch') {
          if (method === 'GET') {
            const fetchUrl = url.searchParams.get('url');
            if (!fetchUrl) {
              return jsonResponse({
                error: 'URL parameter is required'
              }, 400);
            }

            // Validate URL
            try {
              new URL(fetchUrl);
            } catch {
              return jsonResponse({ error: 'Invalid URL format' }, 400);
            }

            const content = await extractContent(fetchUrl);
            return jsonResponse({
              ...content,
              timestamp: new Date().toISOString(),
            });
          } else if (method === 'POST') {
            const body = await request.json();
            if (!body.url) {
              return jsonResponse({
                error: 'URL field is required'
              }, 400);
            }

            // Validate URL
            try {
              new URL(body.url);
            } catch {
              return jsonResponse({ error: 'Invalid URL format' }, 400);
            }

            const content = await extractContent(body.url);
            return jsonResponse({
              ...content,
              timestamp: new Date().toISOString(),
            });
          }
        }

        // Endpoint not found
        return jsonResponse({
          error: 'Endpoint not found',
          availableEndpoints: ['/health', '/api', '/api/search', '/api/fetch'],
        }, 404);
      }

      // 404 for other paths
      return jsonResponse({ error: 'Not found' }, 404);

    } catch (error) {
      console.error('Worker error:', error);
      return jsonResponse({
        error: error.message,
        timestamp: new Date().toISOString(),
      }, 500);
    }
  },
};