#!/usr/bin/env node

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import axios from 'axios';
import * as cheerio from 'cheerio';

// Configuration from environment variables
const CONFIG = {
  PORT: process.env.PORT || 3000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  MIN_REQUEST_INTERVAL: parseInt(process.env.SEARCH_DELAY) || 1000, // 1 second default
  MAX_RESULTS: parseInt(process.env.MAX_RESULTS) || 10,
  MAX_CONTENT_LENGTH: parseInt(process.env.MAX_CONTENT_LENGTH) || 5000,
  REQUEST_TIMEOUT: parseInt(process.env.REQUEST_TIMEOUT) || 10000,
  API_KEY: process.env.API_KEY || null, // Optional API key for authentication
};

// Initialize Express app
const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json({ limit: '10kb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: {
    error: 'Too many requests from this IP, please try again later.',
  },
});
app.use('/api/', limiter);

// Optional API key authentication
const authenticateApiKey = (req, res, next) => {
  if (!CONFIG.API_KEY) {
    return next(); // No API key required
  }

  const providedKey = req.headers['x-api-key'] || req.query.api_key;
  if (!providedKey || providedKey !== CONFIG.API_KEY) {
    return res.status(401).json({
      error: 'Invalid or missing API key',
    });
  }

  next();
};

// Rate limiting for individual requests
let lastRequestTime = 0;
function checkRateLimit() {
  const now = Date.now();
  if (now - lastRequestTime < CONFIG.MIN_REQUEST_INTERVAL) {
    throw new Error('Rate limit: Please wait before making another request');
  }
  lastRequestTime = now;
}

// Web search using DuckDuckGo HTML version
async function searchWeb(query) {
  checkRateLimit();

  try {
    // Use DuckDuckGo HTML search (no API key required)
    const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;

    const response = await axios.get(searchUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
      },
      timeout: CONFIG.REQUEST_TIMEOUT,
    });

    const $ = cheerio.load(response.data);
    const results = [];

    // Parse search results
    $('.result').each((index, element) => {
      if (index >= CONFIG.MAX_RESULTS) return false; // Limit to configured max results

      const $result = $(element);
      const title = $result.find('.result__a').text().trim();
      const url = $result.find('.result__a').attr('href');
      const snippet = $result.find('.result__snippet').text().trim();

      if (title && url && snippet) {
        // DuckDuckGo sometimes adds redirect URLs, clean them up
        const cleanUrl = url.replace(/^\/l\/\?uddg=/, '').replace(/&.*$/, '');

        results.push({
          title,
          url: decodeURIComponent(cleanUrl),
          snippet,
        });
      }
    });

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
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
      },
      timeout: CONFIG.REQUEST_TIMEOUT * 1.5, // Content extraction needs more time
      maxRedirects: 5,
    });

    const $ = cheerio.load(response.data);

    // Remove unwanted elements
    $('script, style, nav, header, footer, aside, .ad, .advertisement, .sidebar, .menu').remove();

    // Try to find main content areas
    let content = '';

    // Common content selectors in order of preference
    const contentSelectors = [
      'main',
      'article',
      '[role="main"]',
      '.content',
      '.main-content',
      '#content',
      '#main',
      '.post-content',
      '.entry-content',
      'body'
    ];

    for (const selector of contentSelectors) {
      const element = $(selector);
      if (element.length > 0) {
        content = element.text().replace(/\s+/g, ' ').trim();
        if (content.length > 100) break; // Found substantial content
      }
    }

    // If no good content found, fall back to body text
    if (content.length < 100) {
      content = $('body').text().replace(/\s+/g, ' ').trim();
    }

    // Limit content length to prevent token limits
    if (content.length > CONFIG.MAX_CONTENT_LENGTH) {
      content = content.substring(0, CONFIG.MAX_CONTENT_LENGTH) + '...';
    }

    return {
      url,
      title: $('title').text().trim() || 'No title found',
      content: content || 'No content extracted',
    };
  } catch (error) {
    console.error('Content extraction error:', error.message);
    throw new Error(`Failed to extract content from ${url}: ${error.message}`);
  }
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// API documentation endpoint
app.get('/api', (req, res) => {
  res.json({
    name: 'Web Search API',
    version: '1.0.0',
    description: 'REST API for web search and content extraction',
    endpoints: {
      'GET /api/search': {
        description: 'Search the web using DuckDuckGo',
        parameters: {
          query: 'string (required) - Search query',
        },
        example: '/api/search?q=Bihar+elections+2025',
      },
      'GET /api/fetch': {
        description: 'Extract content from a URL',
        parameters: {
          url: 'string (required) - URL to fetch content from',
        },
        example: '/api/fetch?url=https://example.com',
      },
      'POST /api/search': {
        description: 'Search the web using POST method',
        body: {
          query: 'string (required) - Search query',
        },
      },
      'POST /api/fetch': {
        description: 'Extract content from a URL using POST method',
        body: {
          url: 'string (required) - URL to fetch content from',
        },
      },
    },
    authentication: CONFIG.API_KEY ? {
      type: 'API Key',
      header: 'X-API-Key',
      query_param: 'api_key',
    } : 'None required',
  });
});

// Search endpoint - GET
app.get('/api/search', authenticateApiKey, async (req, res) => {
  try {
    const { q: query } = req.query;

    if (!query || typeof query !== 'string') {
      return res.status(400).json({
        error: 'Query parameter "q" is required and must be a non-empty string',
      });
    }

    const results = await searchWeb(query);

    res.json({
      query,
      resultsCount: results.length,
      results,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Search API error:', error);
    res.status(500).json({
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// Search endpoint - POST
app.post('/api/search', authenticateApiKey, async (req, res) => {
  try {
    const { query } = req.body;

    if (!query || typeof query !== 'string') {
      return res.status(400).json({
        error: 'Query field is required and must be a non-empty string',
      });
    }

    const results = await searchWeb(query);

    res.json({
      query,
      resultsCount: results.length,
      results,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Search API error:', error);
    res.status(500).json({
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// Content fetch endpoint - GET
app.get('/api/fetch', authenticateApiKey, async (req, res) => {
  try {
    const { url } = req.query;

    if (!url || typeof url !== 'string') {
      return res.status(400).json({
        error: 'URL parameter is required and must be a non-empty string',
      });
    }

    // Basic URL validation
    try {
      new URL(url);
    } catch {
      return res.status(400).json({
        error: 'Invalid URL format',
      });
    }

    const content = await extractContent(url);

    res.json({
      ...content,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Fetch API error:', error);
    res.status(500).json({
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// Content fetch endpoint - POST
app.post('/api/fetch', authenticateApiKey, async (req, res) => {
  try {
    const { url } = req.body;

    if (!url || typeof url !== 'string') {
      return res.status(400).json({
        error: 'URL field is required and must be a non-empty string',
      });
    }

    // Basic URL validation
    try {
      new URL(url);
    } catch {
      return res.status(400).json({
        error: 'Invalid URL format',
      });
    }

    const content = await extractContent(url);

    res.json({
      ...content,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Fetch API error:', error);
    res.status(500).json({
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Endpoint not found',
    availableEndpoints: ['/health', '/api', '/api/search', '/api/fetch'],
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    timestamp: new Date().toISOString(),
  });
});

// Start the server
const server = app.listen(CONFIG.PORT, () => {
  console.log(`🚀 Web Search API Server running on port ${CONFIG.PORT}`);
  console.log(`📚 API Documentation: http://localhost:${CONFIG.PORT}/api`);
  console.log(`🏥 Health Check: http://localhost:${CONFIG.PORT}/health`);
  console.log(`🔍 Search Example: http://localhost:${CONFIG.PORT}/api/search?q=test`);
  console.log(`📄 Fetch Example: http://localhost:${CONFIG.PORT}/api/fetch?url=https://example.com`);

  if (CONFIG.API_KEY) {
    console.log(`🔐 API Key authentication is enabled`);
  }

  console.log(`🌍 Environment: ${CONFIG.NODE_ENV}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('Process terminated');
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  server.close(() => {
    console.log('Process terminated');
  });
});

export default app;