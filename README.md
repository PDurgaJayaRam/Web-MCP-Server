<<<<<<< HEAD
# Web-MCP-Server
=======
# Web Search MCP Server

A local Model Context Protocol (MCP) server that provides web search capabilities to Claude Desktop without requiring any API keys.

## Features

- Web search using DuckDuckGo (no API key required)
- Content extraction from web pages
- Rate limiting to avoid being blocked
- Clean text output optimized for LLM consumption
- Runs locally on your PC

## Installation

1. Clone or download this repository
2. Install dependencies:
   ```bash
   npm install
   ```

## Usage with Claude Desktop

1. Add the following to your Claude Desktop configuration file (`claude_desktop_config.json`):
   ```json
   {
     "mcpServers": {
       "web-search": {
         "command": "node",
         "args": ["path/to/web-search-mcp/index.js"],
         "env": {}
       }
     }
   }
   ```

2. Replace `"path/to/web-search-mcp/index.js"` with the actual path to your `index.js` file.

3. Restart Claude Desktop

## Available Tools

- `web_search`: Search the web for information
- `fetch_content`: Extract and clean content from a URL

## Technical Details

This server uses:
- DuckDuckGo for web searches (HTML version, no API key)
- Cheerio for HTML parsing
- Axios for HTTP requests
- Model Context Protocol SDK for Claude Desktop integration

## License

MIT
>>>>>>> 7997b51 (Initial commit: web-search-mcp project)
