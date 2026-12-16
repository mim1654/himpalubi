const express = require('express');
const fs = require('fs');
const path = require('path');
const { apakahJalurServerDiblokir } = require('./js/himpalubi-helpers.js');

const app = express();
app.disable('x-powered-by');
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const FAVICON_PATH = path.join(__dirname, 'img', 'favicon.png');
const NOT_FOUND_PATH = path.join(__dirname, '404.html');

// X-Frame-Options dan frame-ancestors sengaja tidak dipasang agar pratinjau iframe tetap berjalan.
const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://www.instagram.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' https: data: blob:",
  "media-src 'self' https: blob:",
  "connect-src 'self' https://jqdobmeghtqhljfeorfm.supabase.co wss://jqdobmeghtqhljfeorfm.supabase.co https://cdn.jsdelivr.net https://www.instagram.com",
  "frame-src 'self' https://www.google.com https://maps.google.com https://www.instagram.com https://www.youtube.com https://www.youtube-nocookie.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const staticOptions = {
  dotfiles: 'ignore',
  extensions: ['html'],
  setHeaders(res, filePath) {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    } else if (filePath.endsWith('.js') || filePath.endsWith('.css')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
};

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Content-Security-Policy', CSP_HEADER);

  const rawPath = String(req.originalUrl || req.url || '/').split('?')[0];
  if (apakahJalurServerDiblokir(req.path) || apakahJalurServerDiblokir(rawPath)) {
    return res.status(404).sendFile(NOT_FOUND_PATH);
  }
  next();
});

app.get(['/favicon.ico', '/himpalubi/favicon.ico'], (_req, res) => {
  if (fs.existsSync(FAVICON_PATH)) {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.sendFile(FAVICON_PATH);
  }
  return res.status(204).end();
});

app.use(express.static(__dirname, staticOptions));
app.use('/himpalubi', express.static(__dirname, staticOptions));

app.use((_req, res) => {
  res.status(404).sendFile(NOT_FOUND_PATH);
});

app.use((err, _req, res, _next) => {
  const status = err && (err.status === 400 || err.statusCode === 400 || err instanceof URIError) ? 400 : 500;
  if (status === 400) {
    return res.status(400).type('text/plain').send('Permintaan tidak valid.');
  }
  console.error('Server error:', err && err.message ? err.message : 'unknown');
  return res.status(500).type('text/plain').send('Terjadi kesalahan di server.');
});

app.listen(PORT, HOST, () => {
  console.log(`HIMPALUBI static server running at http://${HOST}:${PORT}`);
});
