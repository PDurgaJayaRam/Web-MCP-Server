# Web Search MCP Server - Usage Guide

Your custom web search MCP server is now ready to use! Here's everything you need to know.

## What We Built

We've created a fully functional Model Context Protocol (MCP) server that provides web search capabilities to Claude Desktop without requiring any API keys. The server:

- ✅ Performs web searches using DuckDuckGo (HTML version, no API key)
- ✅ Extracts clean content from web pages
- ✅ Includes rate limiting to avoid being blocked
- ✅ Supports configuration via environment variables
- ✅ Runs locally on your PC

## Quick Start

1. **Install the MCP server in Claude Desktop:**
   - Copy the provided `claude-desktop-config.json` to `%APPDATA%\Claude\`
   - Update the file path if you moved the project
   - Restart Claude Desktop

2. **Start searching:**
   - Open Claude Desktop
   - Ask Claude to search the web:
     - "Search for recent AI news"
     - "Find information about climate change"
     - "Look up the best restaurants in Paris"

## Available Tools

### 1. web_search
Searches the web and returns results with titles, URLs, and snippets.

**Usage (handled automatically by Claude):**
```
Claude will automatically use this when you ask to search the web
```

**Example Results:**
```json
{
  "query": "artificial intelligence",
  "resultsCount": 10,
  "results": [
    {
      "title": "Artificial Intelligence - Wikipedia",
      "url": "https://en.wikipedia.org/wiki/Artificial_intelligence",
      "snippet": "Artificial intelligence (AI) is intelligence demonstrated by machines..."
    }
  ]
}
```

### 2. fetch_content
Extracts clean content from a specific URL, removing ads, navigation, and clutter.

**Usage (handled automatically by Claude):**
```
Claude will automatically use this to get full content from search results
```

**Example Output:**
```json
{
  "url": "https://example.com/article",
  "title": "Article Title",
  "content": "Clean text content of the article..."
}
```

## Configuration Options

You can customize the server by adding environment variables to the `claude-desktop-config.json`:

```json
{
  "mcpServers": {
    "web-search": {
      "command": "node",
      "args": ["C:\\path\\to\\index.js"],
      "env": {
        "NODE_TLS_REJECT_UNAUTHORIZED": "0",
        "SEARCH_DELAY": "2000",
        "MAX_RESULTS": "5",
        "MAX_CONTENT_LENGTH": "3000",
        "REQUEST_TIMEOUT": "15000"
      }
    }
  }
}
```

### Environment Variables

- `SEARCH_DELAY`: Delay between requests in milliseconds (default: 1000)
- `MAX_RESULTS`: Maximum search results to return (default: 10)
- `MAX_CONTENT_LENGTH`: Maximum content length to return (default: 5000)
- `REQUEST_TIMEOUT`: Request timeout in milliseconds (default: 10000)

## Testing the Server

To verify everything is working:

1. **Run the test suite:**
   ```bash
   cd web-search-mcp
   node test-server.js
   ```

2. **Test content extraction:**
   ```bash
   node test-content-extraction.js
   ```

3. **Manual testing:**
   ```bash
   node index.js
   # Then send MCP JSON-RPC requests via stdin
   ```

## How It Works

### Search Engine Choice
We use DuckDuckGo's HTML search interface because:
- No API key required
- HTML scraping is more reliable than their API
- Less likely to be blocked than Google/Bing
- Provides clean, structured results

### Rate Limiting
The server implements basic rate limiting (1 request/second by default) to:
- Avoid overwhelming search engines
- Prevent IP blocking
- Ensure reliable operation

### Content Extraction
The content extractor:
- Removes ads, navigation, and clutter
- Attempts to find main content areas
- Handles different website structures
- Limits output to prevent token overflow

## Troubleshooting

### Common Issues

1. **Claude doesn't show search capabilities**
   - Check the Claude Desktop logs (Help → Show Logs)
   - Verify the path in your config file is correct
   - Ensure Node.js is installed and accessible

2. **Search errors**
   - Check your internet connection
   - DuckDuckGo might be temporarily unavailable
   - Try increasing `SEARCH_DELAY` in config

3. **Rate limiting errors**
   - Wait a moment between requests
   - Increase `SEARCH_DELAY` value
   - This is normal behavior to prevent blocking

4. **Content extraction fails**
   - Some sites may block automated access
   - Corporate firewalls might interfere
   - Try with different URLs

### Debug Mode

To see detailed logging:
1. Run the server manually in a terminal
2. Watch for error messages
3. Check the specific error output

## File Structure

```
web-search-mcp/
├── index.js                    # Main MCP server
├── package.json                # Node.js dependencies
├── README.md                   # Project documentation
├── SETUP.md                    # Claude Desktop setup guide
├── USAGE.md                    # This usage guide
├── test-server.js              # Server test script
├── test-content-extraction.js  # Content extraction test
└── claude-desktop-config.json  # Configuration template
```

## Support

If you encounter issues:

1. Check the troubleshooting section above
2. Review the Claude Desktop logs
3. Test the server manually with the test scripts
4. Verify network connectivity

## Future Enhancements

You could extend this server with:
- Multiple search engine support
- Search result caching
- Advanced content extraction
- Image search capabilities
- News search filtering

Enjoy your new web search capabilities in Claude Desktop!