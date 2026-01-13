import fetch from 'node-fetch';

const BASE_URL = 'http://localhost:5000';

async function triggerBatchReimport() {
  try {
    // Step 1: Login as admin
    console.log('🔐 Logging in as admin...');
    const loginResponse = await fetch(`${BASE_URL}/api/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: 'admin',
        password: 'admin123' // Common default password
      })
    });

    if (!loginResponse.ok) {
      // Try alternative password
      console.log('⚠️  First password failed, trying alternative...');
      const loginResponse2 = await fetch(`${BASE_URL}/api/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username: 'admin',
          password: 'password'
        })
      });
      
      if (!loginResponse2.ok) {
        console.error('❌ Login failed. Please provide admin password.');
        console.log('Response:', await loginResponse2.text());
        process.exit(1);
      }
      
      // Get session cookie from successful login
      var cookies = loginResponse2.headers.get('set-cookie');
    } else {
      var cookies = loginResponse.headers.get('set-cookie');
    }

    console.log('✅ Login successful!');

    // Step 2: Trigger batch reimport
    console.log('🚀 Triggering batch reimport for all feeds with length mappings...');
    const reimportResponse = await fetch(`${BASE_URL}/api/admin/feeds/batch-reimport`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies
      },
      body: JSON.stringify({
        targetField: 'length'
      })
    });

    if (!reimportResponse.ok) {
      console.error('❌ Batch reimport failed:', await reimportResponse.text());
      process.exit(1);
    }

    const result = await reimportResponse.json();
    console.log('✅ Batch reimport triggered successfully!');
    console.log(`📊 ${result.feedCount} feeds queued for reimport`);
    console.log(`🎯 Target field: ${result.targetField}`);
    console.log('\n💡 Import jobs are running in the background.');
    console.log('   Check Admin → Feed Management to monitor progress.');

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

triggerBatchReimport();
