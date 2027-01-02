const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({ extended: true, limit: '8mb' }));

// Global CORS Middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Static assets
app.use(express.static(path.join(__dirname, 'public')));

// LIVE CLOUDFLARE WORKER BACKEND (mailflux.online & freelancingaid.online)
const CLOUDFLARE_BACKEND = process.env.CLOUDFLARE_BACKEND || 'https://mailflux-backend.freelancing-aid.workers.dev';

async function forwardToBackend(req, res) {
  try {
    let rawPath = req.originalUrl.replace(/^\/\.netlify\/functions\/api/, '/api');
    if (!rawPath.startsWith('/api')) {
      rawPath = '/api' + rawPath;
    }
    const targetUrl = `${CLOUDFLARE_BACKEND}${rawPath}`;
    const contentType = req.headers['content-type'] || '';
    const isMultipart = contentType.includes('multipart/form-data');

    const headers = {
      'Accept': 'application/json'
    };
    if (!isMultipart) {
      headers['Content-Type'] = 'application/json';
    } else {
      headers['Content-Type'] = contentType;
    }
    if (req.headers['authorization']) {
      headers['Authorization'] = req.headers['authorization'];
    }
    // Forward session cookie (mapping local HTTP dev cookie to __Host-coveset_vault for upstream HTTPS Worker)
    if (req.headers['cookie']) {
      headers['Cookie'] = req.headers['cookie'].replace(/\bcoveset_vault_dev=/g, '__Host-coveset_vault=');
    }
    // Map localhost Origin so upstream CSRF checks pass during local dev without weakening live Origin enforcement
    if (req.headers['origin'] && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(req.headers['origin'])) {
      headers['Origin'] = CLOUDFLARE_BACKEND;
    }

    const options = {
      method: req.method,
      headers
    };

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      if (isMultipart) {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        options.body = Buffer.concat(chunks);
      } else if (req.body && Object.keys(req.body).length > 0) {
        options.body = JSON.stringify(req.body);
      }
    }

    const response = await fetch(targetUrl, options);
    // Forward Set-Cookie back to localhost (rewriting __Host- + Secure so plain HTTP localhost stores the dev cookie)
    const setCookies = typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : (response.headers.get('set-cookie') ? [response.headers.get('set-cookie')] : []);
    if (setCookies.length > 0) {
      const localCookies = setCookies.map(c =>
        c
          .replace(/^__Host-coveset_vault=/, 'coveset_vault_dev=')
          .replace(/;\s*Secure\b/gi, '')
      );
      res.setHeader('Set-Cookie', localCookies);
    }
    const upstreamCt = response.headers.get('content-type') || '';
    if (upstreamCt.includes('application/json')) {
      const data = await response.json().catch(() => ({}));
      return res.status(response.status).json(data);
    }
    res.status(response.status);
    ['content-type', 'content-disposition', 'content-security-policy', 'x-content-type-options', 'x-frame-options', 'cross-origin-resource-policy', 'cache-control'].forEach((h) => {
      const v = response.headers.get(h);
      if (v) res.setHeader(h, v);
    });
    const buf = Buffer.from(await response.arrayBuffer());
    return res.send(buf);
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

// Proxy API routes (Express 5 compatible)
app.use('/api', forwardToBackend);
app.use('/.netlify/functions/api', forwardToBackend);

// Clean URLs for standalone public SEO pages
['features', 'pricing', 'about', 'privacy', 'terms', 'refund', 'guides'].forEach((page) => {
  app.get([`/${page}`, `/${page}/`], (req, res) => {
    res.sendFile(path.join(__dirname, 'public', `${page}.html`));
  });
});

['minimalist-webmail', 'coveset-vs-gmail', 'private-cloud-email-for-freelancers', 'email-retention-and-privacy'].forEach((slug) => {
  app.get([`/guides/${slug}`, `/guides/${slug}/`], (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'guides', `${slug}.html`));
  });
});

// Fallback to index.html for SPA client routing
app.use((req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/.netlify/functions')) {
    return next();
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log('================================================');
    console.log(`🚀 Mailflux Service running!`);
    console.log(`👉 Domain: freelancingaid.online`);
    console.log(`👉 Access in browser: http://localhost:${PORT}`);
    console.log(`☁️ Cloudflare Edge: ${CLOUDFLARE_BACKEND}`);
    console.log('================================================');
  });
}

module.exports = app;
