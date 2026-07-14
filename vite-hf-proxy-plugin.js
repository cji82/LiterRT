import https from 'node:https';
import {URL} from 'node:url';

function fetchHf(pathWithQuery, method = 'GET') {
  return new Promise((resolve, reject) => {
    const url = new URL(`https://huggingface.co/api${pathWithQuery}`);
    const request = https.request(
      {
        hostname: url.hostname,
        path: `${url.pathname}${url.search}`,
        method,
        rejectUnauthorized: false,
        headers: {'User-Agent': 'LiteRT-js-demo/1.0'},
      },
      (response) => {
        if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          const next = new URL(response.headers.location, url).pathname + new URL(response.headers.location, url).search;
          fetchHf(next.replace(/^\/api/, '') || next, method).then(resolve).catch(reject);
          return;
        }

        const chunks = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () => {
          resolve({
            status: response.statusCode ?? 500,
            body: Buffer.concat(chunks),
            contentType: response.headers['content-type'] ?? 'application/json',
          });
        });
      },
    );
    request.on('error', reject);
    request.end();
  });
}

function hfProxyHandler(req, res) {
  const apiPath = req.url ?? '/';
  fetchHf(apiPath, req.method === 'HEAD' ? 'HEAD' : 'GET')
    .then(({status, body, contentType}) => {
      res.statusCode = status;
      res.setHeader('Content-Type', contentType);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.end(body);
    })
    .catch((error) => {
      res.statusCode = 502;
      res.setHeader('Content-Type', 'text/plain');
      res.end(`HF proxy error: ${error.message}`);
    });
}

export function hfProxyPlugin() {
  return {
    name: 'hf-proxy',
    configureServer(server) {
      server.middlewares.use('/api/hf', hfProxyHandler);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/hf', hfProxyHandler);
    },
  };
}
