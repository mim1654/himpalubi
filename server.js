const express = require('express');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const staticOptions = {
  dotfiles: 'ignore',
  extensions: ['html'],
};

// Block direct HTTP access to internal/non-public directories
app.use((req, res, next) => {
  const blockedPrefixes = ['/sql/', '/scripts/', '/supabase/', '/templates/', '/node_modules/'];
  if (blockedPrefixes.some((prefix) => req.path.startsWith(prefix))) {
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
