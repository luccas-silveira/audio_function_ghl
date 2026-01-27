#!/usr/bin/env node

/**
 * Config API para Audio Function GHL
 *
 * Persiste configurações de locations (locationId, name, pitToken)
 * para que todos os usuários da conta compartilhem as mesmas configs.
 *
 * Endpoints:
 *   GET  /api/config          - Retorna todas as locations configuradas
 *   POST /api/config          - Adiciona/atualiza uma location
 *   DELETE /api/config/:id    - Remove uma location
 *   GET  /health              - Health check
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.CONFIG_PORT || 3012;
const CONFIG_FILE = path.join(__dirname, 'data', 'locations.json');

// Garantir que o diretório data existe
const dataDir = path.dirname(CONFIG_FILE);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Carregar configs do arquivo
function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const data = fs.readFileSync(CONFIG_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Erro ao carregar config:', err.message);
  }
  return {};
}

// Salvar configs no arquivo
function saveConfig(config) {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('Erro ao salvar config:', err.message);
    return false;
  }
}

// Parse JSON body
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

// CORS headers
function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res, status, data) {
  setCors(res);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  setCors(res);

  // Preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Health check
  if (req.method === 'GET' && req.url === '/health') {
    sendJson(res, 200, { status: 'ok', service: 'audio-config-api' });
    return;
  }

  // GET /api/config
  if (req.method === 'GET' && req.url === '/api/config') {
    const config = loadConfig();
    sendJson(res, 200, config);
    return;
  }

  // POST /api/config
  if (req.method === 'POST' && req.url === '/api/config') {
    try {
      const body = await parseBody(req);
      const { locationId, name, pitToken } = body;

      if (!locationId || !name || !pitToken) {
        sendJson(res, 400, { error: 'Campos obrigatórios: locationId, name, pitToken' });
        return;
      }

      // Validação básica
      if (typeof locationId !== 'string' || locationId.length < 5) {
        sendJson(res, 400, { error: 'locationId inválido' });
        return;
      }
      if (!pitToken.startsWith('pit-')) {
        sendJson(res, 400, { error: 'pitToken deve começar com "pit-"' });
        return;
      }

      const config = loadConfig();
      config[locationId] = { name, pitToken };

      if (saveConfig(config)) {
        sendJson(res, 200, { success: true, message: `Location "${name}" cadastrada com sucesso` });
      } else {
        sendJson(res, 500, { error: 'Falha ao salvar configuração' });
      }
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  // DELETE /api/config/:id
  if (req.method === 'DELETE' && req.url.startsWith('/api/config/')) {
    const locationId = decodeURIComponent(req.url.replace('/api/config/', ''));
    if (!locationId) {
      sendJson(res, 400, { error: 'locationId obrigatório' });
      return;
    }

    const config = loadConfig();
    if (!config[locationId]) {
      sendJson(res, 404, { error: 'Location não encontrada' });
      return;
    }

    delete config[locationId];
    if (saveConfig(config)) {
      sendJson(res, 200, { success: true, message: 'Location removida' });
    } else {
      sendJson(res, 500, { error: 'Falha ao salvar' });
    }
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Audio Config API rodando em http://127.0.0.1:${PORT}`);
});
