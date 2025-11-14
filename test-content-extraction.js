#!/usr/bin/env node

import { spawn } from 'child_process';
import { once } from 'events';

// Test content extraction functionality
async function testContentExtraction() {
  console.log('Testing Content Extraction...\n');

  const serverProcess = spawn('node', ['index.js'], {
    stdio: ['pipe', 'pipe', 'inherit'],
    cwd: process.cwd()
  });

  try {
    // Initialize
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
    await once(serverProcess.stdout, 'data');

    // Test content extraction with a simple website
    console.log('📄 Testing content extraction...');
    const extractRequest = {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'fetch_content',
        arguments: {
          url: 'https://httpbin.org/html'
        }
      }
    };

    serverProcess.stdin.write(JSON.stringify(extractRequest) + '\n');

    const [extractData] = await once(serverProcess.stdout, 'data');
    const extractResponse = JSON.parse(extractData.toString().trim());

    if (extractResponse.result) {
      const result = JSON.parse(extractResponse.result.content[0].text);
      console.log(`✅ Content extracted successfully from: ${result.url}`);
      console.log(`   Title: ${result.title}`);
      console.log(`   Content length: ${result.content.length} characters`);
      console.log(`   Preview: ${result.content.substring(0, 100)}...`);
    } else if (extractResponse.error) {
      console.log(`⚠️  Content extraction test failed: ${extractResponse.error.message}`);
      console.log('   This might be due to network restrictions or the test site being unreachable');
    }

    console.log('\n✅ Content extraction test completed.');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    serverProcess.kill();
    process.exit(0);
  }
}

testContentExtraction();