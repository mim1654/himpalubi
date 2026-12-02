const express = require('express');
const path = require('path');
const { apakahJalurServerDiblokir } = require('./js/himpalubi-helpers.js');

const app = express();
app.disable('x-powered-by');
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const staticOptions = {
  dotfiles: 'ignore',
  extensions: ['html'],
};

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (apakahJalurServerDiblokir(req.path)) {
    return res.status(404).sendFile(path.join(__dirname, '404.html'));
  }
  next();
});

app.use(express.static(__dirname, staticOptions));
app.use('/himpalubi', express.static(__dirname, staticOptions));

app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, '404.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`HIMPALUBI static server running at http://${HOST}:${PORT}`);
});
