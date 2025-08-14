// Cloudflare Worker - Backend API for WARP Dashboard

export default {
    async fetch(request, env, ctx) {
      // CORS headers
      const corsHeaders = {
        'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Content-Type': 'application/json',
      };
  
      // Handle CORS preflight
      if (request.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
      }
  
      const url = new URL(request.url);
      
      try {
        // Route API endpoints
        switch (url.pathname) {
          case '/api/fleet-status':
            return await getFleetStatus(env, corsHeaders);
          
          case '/api/devices/issues':
            return await getDeviceIssues(env, corsHeaders);
          
          case '/api/devices/details':
            return await getDeviceDetails(env, url, corsHeaders);
          
          case '/api/export':
            return await exportData(env, url, corsHeaders);
          
          default:
            return new Response(
              JSON.stringify({ error: 'Endpoint not found' }), 
              { status: 404, headers: corsHeaders }
            );
        }
      } catch (error) {
        console.error('Worker error:', error);
        return new Response(
          JSON.stringify({ error: 'Internal server error' }), 
          { status: 500, headers: corsHeaders }
        );
      }
    }
  };
  
  async function getFleetStatus(env, headers) {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${env.ACCOUNT_ID}/dex/fleet-status/live?since_minutes=10`,
      {
        headers: {
          'Authorization': `Bearer ${env.API_TOKEN}`,
          'Content-Type': 'application/json',
        }
      }
    );
    
    const data = await response.json();
    
    // Cache in KV for 1 minute
    await env.WARP_CACHE.put('fleet-status', JSON.stringify(data), {
      expirationTtl: 60
    });
    
    return new Response(JSON.stringify(data), { headers });
  }
  
  async function getDeviceIssues(env, headers) {
    // First check cache
    const cached = await env.WARP_CACHE.get('device-issues');
    if (cached) {
      return new Response(cached, { headers });
    }
    
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${env.ACCOUNT_ID}/devices?per_page=100&status=error`,
      {
        headers: {
          'Authorization': `Bearer ${env.API_TOKEN}`,
          'Content-Type': 'application/json',
        }
      }
    );
    
    const data = await response.json();
    
    // Process and categorize issues
    const categorizedIssues = categorizeIssues(data.result);
    
    // Cache for 2 minutes
    await env.WARP_CACHE.put(
      'device-issues', 
      JSON.stringify(categorizedIssues), 
      { expirationTtl: 120 }
    );
    
    return new Response(JSON.stringify(categorizedIssues), { headers });
  }
  
  async function getDeviceDetails(env, url, headers) {
    const deviceId = url.searchParams.get('id');
    
    if (!deviceId) {
      return new Response(
        JSON.stringify({ error: 'Device ID required' }), 
        { status: 400, headers }
      );
    }
    
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${env.ACCOUNT_ID}/devices/${deviceId}`,
      {
        headers: {
          'Authorization': `Bearer ${env.API_TOKEN}`,
          'Content-Type': 'application/json',
        }
      }
    );
    
    const data = await response.json();
    return new Response(JSON.stringify(data), { headers });
  }
  
  function categorizeIssues(devices) {
    const categories = {
      happyeyeballs: [],
      captiveportal: [],
      connectivity: [],
      connecting: [],
      disconnected: []
    };
    
    devices.forEach(device => {
      const issue = {
        deviceId: device.id,
        email: device.user?.email || 'Unknown',
        status: device.status,
        lastSeen: device.last_seen,
        colo: device.colo,
        platform: device.platform,
        version: device.version,
        mode: device.gateway_mode,
        ip: device.ip,
        error: device.error_message || 'N/A'
      };
      
      // Categorize based on status
      if (device.status.includes('happyeyeballs')) {
        categories.happyeyeballs.push(issue);
      } else if (device.status.includes('captiveportal')) {
        categories.captiveportal.push(issue);
      } else if (device.status.includes('connectivity')) {
        categories.connectivity.push(issue);
      } else if (device.status === 'connecting') {
        categories.connecting.push(issue);
      } else if (device.status === 'disconnected') {
        categories.disconnected.push(issue);
      }
    });
    
    return categories;
  }
  
  async function exportData(env, url, headers) {
    const format = url.searchParams.get('format') || 'csv';
    const category = url.searchParams.get('category') || 'all';
    
    // Fetch data from cache or API
    const issues = await env.WARP_CACHE.get('device-issues');
    
    if (!issues) {
      return new Response(
        JSON.stringify({ error: 'No data available' }), 
        { status: 404, headers }
      );
    }
    
    const data = JSON.parse(issues);
    
    if (format === 'csv') {
      const csv = convertToCSV(data, category);
      return new Response(csv, {
        headers: {
          ...headers,
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="warp-issues-${Date.now()}.csv"`
        }
      });
    }
    
    return new Response(JSON.stringify(data), { headers });
  }
  
  function convertToCSV(data, category) {
    const headers = 'Device ID,Email,Status,Last Seen,Colo,Platform,Version,Mode,IP,Error\n';
    let rows = '';
    
    const devices = category === 'all' 
      ? Object.values(data).flat() 
      : data[category] || [];
    
    devices.forEach(device => {
      rows += `"${device.deviceId}","${device.email}","${device.status}","${device.lastSeen}","${device.colo}","${device.platform}","${device.version}","${device.mode}","${device.ip}","${device.error}"\n`;
    });
    
    return headers + rows;
  }