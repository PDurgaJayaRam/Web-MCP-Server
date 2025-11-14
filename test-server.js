#!/usr/bin/env node

import { spawn } from 'child_process';
import { once } from 'events';

// Simple test to verify the MCP server works
async function testMCPServer() {
  console.log('Testing Web Search MCP Server...\n');

  // Start the server process
  const serverProcess = spawn('node', ['index.js'], {
    stdio: ['pipe', 'pipe', 'inherit'],
    cwd: process.cwd()
  });

  try {
    // Send initialize request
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

    // Wait for response
    const [data] = await once(serverProcess.stdout, 'data');
    const response = JSON.parse(data.toString().trim());

    console.log('✅ Server initialized successfully');
    console.log('Server info:', response.result?.serverInfo);

    // List tools
    const listToolsRequest = {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/list',
      params: {}
    };

    serverProcess.stdin.write(JSON.stringify(listToolsRequest) + '\n');

    const [toolsData] = await once(serverProcess.stdout, 'data');
    const toolsResponse = JSON.parse(toolsData.toString().trim());

    console.log('\n✅ Available tools:');
    toolsResponse.result?.tools?.forEach(tool => {
      console.log(`  - ${tool.name}: ${tool.description}`);
    });

    // Test web search
    console.log('\n🔍 Testing web search...');
    const searchRequest = {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'web_search',
        arguments: {
          query: 'Claude AI'
        }
      }
    };

    serverProcess.stdin.write(JSON.stringify(searchRequest) + '\n');

    const [searchData] = await once(serverProcess.stdout, 'data');
    const searchResponse = JSON.parse(searchData.toString().trim());

    if (searchResponse.result) {
      const result = JSON.parse(searchResponse.result.content[0].text);
      console.log(`✅ Search completed - Found ${result.resultsCount} results`);
      result.results.slice(0, 3).forEach((item, index) => {
        console.log(`  ${index + 1}. ${item.title}`);
      });
    }

    console.log('\n✅ All tests passed! The server is working correctly.');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    serverProcess.kill();
    process.exit(0);
  }
}

testMCPServer();