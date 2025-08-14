# Brixio WARP Dashboard

A professional cybersecurity dashboard for monitoring Cloudflare WARP connectivity and issues.

## Architecture

- **Frontend**: Cloudflare Pages
- **Backend**: Cloudflare Worker
- **Cache**: Cloudflare KV
- **CI/CD**: GitHub Actions

## Setup Instructions

### Prerequisites

1. Cloudflare account with WARP/Zero Trust enabled
2. GitHub account
3. Node.js 18+ installed locally
4. Wrangler CLI installed (`npm install -g wrangler`)

### Configuration

1. **Create KV Namespace**:
   ```bash
   wrangler kv:namespace create "WARP_CACHE"