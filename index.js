#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import axios from 'axios';
import * as cheerio from 'cheerio';

// Create MCP server
const server = new Server(
  {
    name: 'web-search-mcp',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Configuration from environment variables
const CONFIG = {
  MIN_REQUEST_INTERVAL: parseInt(process.env.SEARCH_DELAY) || 1000, // 1 second default
  MAX_RESULTS: parseInt(process.env.MAX_RESULTS) || 10,
  MAX_CONTENT_LENGTH: parseInt(process.env.MAX_CONTENT_LENGTH) || 5000,
  REQUEST_TIMEOUT: parseInt(process.env.REQUEST_TIMEOUT) || 10000,
};

// Rate limiting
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

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'web_search',
        description: `Search the web using DuckDuckGo. Returns up to ${CONFIG.MAX_RESULTS} results with titles, URLs, and snippets.`,
        inputSchema: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'Search query',
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'fetch_content',
        description: 'Extract and clean content from a URL. Removes ads, navigation, and other clutter to provide clean text.',
        inputSchema: {
          type: 'object',
          properties: {
            url: {
              type: 'string',
              description: 'URL to fetch content from',
            },
          },
          required: ['url'],
        },
      },
    ],
  };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'web_search': {
        const { query } = args;

        if (!query || typeof query !== 'string') {
          throw new Error('Query must be a non-empty string');
        }

        const results = await searchWeb(query);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                query,
                resultsCount: results.length,
                results,
              }, null, 2),
            },
          ],
        };
      }

      case 'fetch_content': {
        const { url } = args;

        if (!url || typeof url !== 'string') {
          throw new Error('URL must be a non-empty string');
        }

        // Basic URL validation
        try {
          new URL(url);
        } catch {
          throw new Error('Invalid URL format');
        }

        const content = await extractContent(url);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(content, null, 2),
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            error: error.message,
          }, null, 2),
        },
      ],
      isError: true,
    };
  }
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Web Search MCP server running on stdio');
}

main().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});