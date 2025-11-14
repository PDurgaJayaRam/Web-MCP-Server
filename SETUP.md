# Claude Desktop Integration Setup

This guide will help you integrate the Web Search MCP server with Claude Desktop on Windows.

## Step 1: Locate Claude Desktop Configuration File

Claude Desktop stores its configuration in a JSON file. On Windows, you can find it at:

```
%APPDATA%\Claude\claude_desktop_config.json
```

To quickly access this folder:
1. Press `Win + R`
2. Type `%APPDATA%\Claude` and press Enter
3. If the `Claude` folder doesn't exist, create it

## Step 2: Configure the MCP Server

Option A: Use the provided configuration file
1. Copy the `claude-desktop-config.json` from this project to the Claude config directory
2. Update the path to match your actual setup if needed

Option B: Manually add to existing configuration
1. Open `claude_desktop_config.json` (create if it doesn't exist)
2. Add the following configuration:

```json
{
  "mcpServers": {
    "web-search": {
      "command": "node",
      "args": ["C:\\Users\\Durga's PC\\web-search-mcp\\index.js"],
      "env": {
        "NODE_TLS_REJECT_UNAUTHORIZED": "0"
      }
    }
  }
}
```

**Important**: Update the path `C:\\Users\\Durga's PC\\web-search-mcp\\index.js` to the actual absolute path where you saved this project.

## Step 3: Restart Claude Desktop

1. Completely close Claude Desktop (check system tray and exit if running)
2. Restart Claude Desktop
3. The MCP server should now be available

## Step 4: Verify Integration

To test if the integration works:

1. Start a new conversation in Claude Desktop
2. Ask Claude to search the web, for example:
   - "Search for the latest news about AI"
   - "Find information about renewable energy"
   - "Look up the weather in New York"

3. Claude should now be able to perform web searches using the local MCP server

## Troubleshooting

### Claude doesn't show web search capabilities

1. Check the Claude Desktop logs (Help → Show Logs)
2. Verify the path in the configuration is correct
3. Ensure Node.js is installed and accessible
4. Test the server manually by running:
   ```bash
   cd "C:\Users\Durga's PC\web-search-mcp"
   node index.js
   ```

### Rate limiting errors

The server includes built-in rate limiting (1 request per second) to avoid being blocked by search engines. If you encounter rate limiting, wait a moment before making another request.

### Search not working

1. Check your internet connection
2. DuckDuckGo might be temporarily blocking requests - try again later
3. Some corporate networks might block external searches

## Advanced Configuration

### Environment Variables

You can add additional environment variables to the MCP server configuration:

```json
"env": {
  "NODE_TLS_REJECT_UNAUTHORIZED": "0",
  "SEARCH_DELAY": "2000",
  "MAX_RESULTS": "5"
}
```

- `SEARCH_DELAY`: Delay between requests in milliseconds (default: 1000)
- `MAX_RESULTS`: Maximum number of search results to return (default: 10)

### Custom User-Agent

To avoid potential blocking, you can modify the user agent in the `index.js` file to match your browser.