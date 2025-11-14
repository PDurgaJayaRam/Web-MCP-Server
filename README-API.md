# Web Search API Server

This project provides a REST API for web search and content extraction functionality, built on top of the existing MCP (Model Context Protocol) web search server.

## Features

- **Web Search**: Search the web using DuckDuckGo (no API key required)
- **Content Extraction**: Extract and clean content from URLs
- **REST API**: Clean HTTP endpoints for easy integration
- **Rate Limiting**: Built-in protection against abuse
- **Authentication**: Optional API key support
- **Cloudflare Ready**: Optimized for serverless deployment

## Quick Start

### Local Development

1. Install dependencies:
```bash
npm install
```

2. Start the API server:
```bash
npm run api
```

3. The server will be available at `http://localhost:3000`

### API Endpoints

#### Health Check
```
GET /health
```

#### API Documentation
```
GET /api
```

#### Web Search
```
GET /api/search?q=<query>
POST /api/search
Content-Type: application/json
{
  "query": "your search query"
}
```

#### Content Extraction
```
GET /api/fetch?url=<url>
POST /api/fetch
Content-Type: application/json
{
  "url": "https://example.com"
}
```

### Examples

```bash
# Search the web
curl "http://localhost:3000/api/search?q=Bihar%20elections%202025"

# Extract content from a URL
curl "http://localhost:3000/api/fetch?url=https://example.com"

# Using POST method
curl -X POST "http://localhost:3000/api/search" \
  -H "Content-Type: application/json" \
  -d '{"query": "climate change"}'
```

## Configuration

The API can be configured using environment variables:

```bash
# Server port (default: 3000)
PORT=3000

# Environment (default: development)
NODE_ENV=production

# Rate limiting delay between requests in milliseconds (default: 1000)
SEARCH_DELAY=2000

# Maximum search results (default: 10)
MAX_RESULTS=20

# Maximum content length for extraction (default: 5000)
MAX_CONTENT_LENGTH=10000

# Request timeout in milliseconds (default: 10000)
REQUEST_TIMEOUT=15000

# Optional API key for authentication
API_KEY=your-secret-api-key
```

## Authentication

If you set an `API_KEY` environment variable, all API endpoints will require authentication:

- **Header**: `X-API-Key: your-secret-api-key`
- **Query Parameter**: `?api_key=your-secret-api-key`

Example:
```bash
curl -H "X-API-Key: your-secret-api-key" \
     "http://localhost:3000/api/search?q=test"
```

## Cloudflare Workers Deployment

### Step 1: Setup Cloudflare Workers

1. Install Wrangler CLI:
```bash
npm install -g wrangler
```

2. Login to Cloudflare:
```bash
wrangler login
```

### Step 2: Create Worker

1. Create a new worker:
```bash
wrangler init my-web-search-api
```

2. Copy the `worker.js` file from this project to your worker directory

3. Configure your `wrangler.toml`:
```toml
name = "my-web-search-api"
main = "worker.js"
compatibility_date = "2023-10-30"

[vars]
# Optional: Set your API key
API_KEY = "your-secret-api-key"
```

### Step 3: Deploy

```bash
wrangler deploy
```

Your API will be available at: `https://my-web-search-api.your-subdomain.workers.dev`

### Step 4: Test your deployed API

```bash
# Test health endpoint
curl https://my-web-search-api.your-subdomain.workers.dev/health

# Test search endpoint
curl "https://my-web-search-api.your-subdomain.workers.dev/api/search?q=test"
```

## Rate Limiting

- Local development: 100 requests per 15 minutes per IP
- Cloudflare Workers: Uses built-in rate limiting features
- Individual request rate: Configurable via `SEARCH_DELAY` environment variable

## Error Handling

All API responses include:

- **Success**: HTTP 200 with JSON data
- **Client Error**: HTTP 4xx with error message
- **Server Error**: HTTP 5xx with error message
- **Rate Limit**: HTTP 429 with retry information

Example error response:
```json
{
  "error": "Query parameter 'q' is required",
  "timestamp": "2025-11-14T09:37:09.272Z"
}
```

## Security Features

- **CORS Protection**: Configurable cross-origin resource sharing
- **Rate Limiting**: IP-based request throttling
- **Input Validation**: URL and query parameter validation
- **Content Security**: Helmet.js security headers
- **Optional Authentication**: API key-based access control

## Monitoring

The API includes comprehensive logging:

- Request/response logging via Morgan
- Error tracking with timestamps
- Rate limit violations
- Failed request details

## Performance

- **Request Timeout**: 10 seconds (configurable)
- **Content Length Limits**: 5000 characters (configurable)
- **Result Limits**: 10 results per search (configurable)
- **Memory Efficient**: Streaming content processing

## Development

### Running Tests
```bash
npm test
```

### Development Mode
```bash
npm run dev
```

### Environment Setup
Create a `.env` file for development:
```env
NODE_ENV=development
PORT=3000
SEARCH_DELAY=1000
MAX_RESULTS=10
MAX_CONTENT_LENGTH=5000
REQUEST_TIMEOUT=10000
# API_KEY=dev-key-123
```

## License

MIT License - see LICENSE file for details.