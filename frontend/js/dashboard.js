// Configuration
const API_ENDPOINT = 'https://warp-api.brixio.workers.dev'; // Your Worker URL

// Initialize dashboard
document.addEventListener('DOMContentLoaded', function() {
    initializeDashboard();
    fetchWARPData();
    setInterval(fetchWARPData, 30000); // Refresh every 30 seconds
});

async function fetchWARPData() {
    try {
        // Fetch fleet status
        const statusResponse = await fetch(`${API_ENDPOINT}/api/fleet-status`);
        const statusData = await statusResponse.json();
        
        // Fetch device issues
        const issuesResponse = await fetch(`${API_ENDPOINT}/api/devices/issues`);
        const issuesData = await issuesResponse.json();
        
        updateDashboard(statusData, issuesData);
    } catch (error) {
        console.error('Failed to fetch WARP data:', error);
        showError('Failed to load data. Retrying...');
    }
}

function updateDashboard(statusData, issuesData) {
    // Update metrics
    updateMetrics(statusData);
    
    // Update issues table
    updateIssuesTable(issuesData);
    
    // Update last refresh time
    updateTimestamp();
}