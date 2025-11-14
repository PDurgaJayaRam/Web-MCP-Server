#!/usr/bin/env node

import { spawn } from 'child_process';
import { once } from 'events';

// Interactive test to search like Claude would
async function interactiveSearch(query) {
  console.log(`🔍 Original query: "${process.argv[2] || 'Bihar elections 2025 news'}"`);
  console.log(`🔍 Cleaned query: "${query}"\n`);

  const serverProcess = spawn('node', ['index.js'], {
    stdio: ['pipe', 'pipe', 'inherit'],
    cwd: process.cwd()
  });

  try {
    // Initialize the MCP server
    const initRequest = {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: {
          name: 'test-client',
          version: '1.0.0'
        }
      }
    };

    serverProcess.stdin.write(JSON.stringify(initRequest) + '\n');
    const [initData] = await once(serverProcess.stdout, 'data');
    const initResponse = JSON.parse(initData.toString().trim());

    if (initResponse.error) {
      throw new Error(`Initialization failed: ${initResponse.error.message}`);
    }

    // Send initialized notification
    const initializedNotif = {
      jsonrpc: '2.0',
      method: 'notifications/initialized'
    };
    serverProcess.stdin.write(JSON.stringify(initializedNotif) + '\n');

    // Perform web search
    const searchRequest = {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'web_search',
        arguments: {
          query: query
        }
      }
    };

    serverProcess.stdin.write(JSON.stringify(searchRequest) + '\n');
    const [searchData] = await once(serverProcess.stdout, 'data');
    const searchResponse = JSON.parse(searchData.toString().trim());

    if (searchResponse.error) {
      throw new Error(`Search failed: ${searchResponse.error.message}`);
    }

    const searchResult = JSON.parse(searchResponse.result.content[0].text);

    console.log(`✅ Found ${searchResult.resultsCount} results:\n`);

    searchResult.results.forEach((result, index) => {
      console.log(`${index + 1}. ${result.title}`);
      console.log(`   🔗 ${result.url}`);
      console.log(`   📝 ${result.snippet.substring(0, 200)}...`);
      console.log('');
    });

    // Get content from the first result
    if (searchResult.results.length > 0) {
      console.log(`📄 Getting content from first result...\n`);

      const contentRequest = {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: {
          name: 'fetch_content',
          arguments: {
            url: searchResult.results[0].url
          }
        }
      };

      serverProcess.stdin.write(JSON.stringify(contentRequest) + '\n');
      const [contentData] = await once(serverProcess.stdout, 'data');
      const contentResponse = JSON.parse(contentData.toString().trim());

      if (contentResponse.error) {
        console.log(`⚠️  Could not fetch content: ${contentResponse.error.message}`);
      } else {
        const contentResult = JSON.parse(contentResponse.result.content[0].text);
        console.log(`📰 Content from: ${contentResult.title}`);
        console.log(`📄 Full article (first 500 chars):\n`);
        console.log(contentResult.content.substring(0, 500) + '...');
      }
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    serverProcess.kill();
  }
}

// Clean up the query to remove conversational phrases
function cleanQuery(query) {
  // Remove common conversational prefixes
  const prefixes = [
    "can you tell me the",
    "can you tell me about",
    "tell me about",
    "what is",
    "what are",
    "search for",
    "find information about",
    "look up",
    "give me",
    "i want to know about",
    "show me"
  ];

  let cleaned = query.toLowerCase().trim();

  for (const prefix of prefixes) {
    if (cleaned.startsWith(prefix)) {
      cleaned = cleaned.substring(prefix.length).trim();
      break;
    }
  }

  // Remove question words at the beginning
  if (cleaned.startsWith("what ") || cleaned.startsWith("where ") ||
      cleaned.startsWith("when ") || cleaned.startsWith("who ") ||
      cleaned.startsWith("why ") || cleaned.startsWith("how ")) {
    // Keep the question word as it might be important
  }

  return cleaned.trim();
}

// Get query from command line arguments or use default
const rawQuery = process.argv[2] || "Bihar elections 2025 news";
const query = cleanQuery(rawQuery);

console.log('🚀 Interactive Web Search Test');
console.log('=============================\n');

interactiveSearch(query).then(() => {
  console.log('\n✅ Test completed!');
  process.exit(0);
}).catch(error => {
  console.error('\n❌ Test failed:', error.message);
  process.exit(1);
});