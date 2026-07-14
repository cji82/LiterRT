import https from 'node:https';
import http from 'node:http';
import {URL} from 'node:url';

function getHfToken() {
  return (process.env.HF_TOKEN || process.env.HUGGING_FACE_HUB_TOKEN || '').trim();
}

function requestHeaders(hostname) {
  const headers = {
    'User-Agent': 'LiteRT-js-demo/1.0',
    Accept: '*/*',
  };
  // Authorization은 huggingface.co 에만. CDN(xethub)에 붙이면 401이 난다.
  const token = getHfToken();
  if (token && /(^|\.)huggingface\.co$/i.test(hostname)) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

/**
 * Browser CORS 우회 + gated 모델용 HF_TOKEN.
 * GET/HEAD /api/hf-resolve/<owner>/<repo>/<filename...>
 */
function requestFollow(url, method, redirectsLeft = 8) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const lib = parsed.protocol === 'http:' ? http : https;
    const request = lib.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || undefined,
        path: `${parsed.pathname}${parsed.search}`,
        method,
        rejectUnauthorized: false,
        headers: requestHeaders(parsed.hostname),
      },
      (response) => {
        if (
          response.statusCode >= 300 &&
          response.statusCode < 400 &&
          response.headers.location &&
          redirectsLeft > 0
        ) {
          response.resume();
          const next = new URL(response.headers.location, url).href;
          requestFollow(next, method, redirectsLeft - 1).then(resolve).catch(reject);
          return;
        }
        resolve({response, finalUrl: url});
      },
    );
    request.on('error', reject);
    request.end();
  });
}

function parseResolvePath(urlPath) {
  const raw = (urlPath ?? '/').split('?')[0];
  const parts = raw.replace(/^\/+/, '').split('/').map(decodeURIComponent).filter(Boolean);
  if (parts.length < 3) return null;
  const owner = parts[0];
  const repo = parts[1];
  const filename = parts.slice(2).join('/');
  if (!owner || !repo || !filename || parts.some((p) => p === '..')) return null;
  return {owner, repo, filename};
}

function hfResolveHandler(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.end('Method Not Allowed');
    return;
  }

  const parsed = parseResolvePath(req.url);
  if (!parsed) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'text/plain');
    res.end('Usage: /api/hf-resolve/<owner>/<repo>/<filename>');
    return;
  }

  const remote = `https://huggingface.co/${parsed.owner}/${parsed.repo}/resolve/main/${parsed.filename
    .split('/')
    .map(encodeURIComponent)
    .join('/')}?download=true`;

  requestFollow(remote, req.method)
    .then(({response}) => {
      const status = response.statusCode ?? 502;
      res.statusCode = status;
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Length, ETag, Content-Type');
      if (response.headers['content-type']) {
        res.setHeader('Content-Type', response.headers['content-type']);
      } else {
        res.setHeader('Content-Type', 'application/octet-stream');
      }
      if (response.headers['content-length']) {
        res.setHeader('Content-Length', response.headers['content-length']);
      }
      if (response.headers.etag) {
        res.setHeader('ETag', response.headers.etag);
      }
      res.setHeader('Cache-Control', 'public, max-age=3600');

      if (status === 401 || status === 403) {
        response.resume();
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        const hasToken = Boolean(getHfToken());
        res.end(
          hasToken
            ? `HF ${status}: 토큰은 있지만 이 모델 액세스 권한이 없습니다. 모델 페이지에서 Access 동의가 되어 있는지 확인하세요.`
            : `HF ${status}: gated 모델입니다. 프로젝트 루트 .env 에 HF_TOKEN=hf_... 를 넣고 npm run:dev 를 재시작하세요.`,
        );
        return;
      }

      if (req.method === 'HEAD') {
        response.resume();
        res.end();
        return;
      }

      response.pipe(res);
    })
    .catch((error) => {
      console.error('[hf-resolve]', error.message);
      if (!res.headersSent) {
        res.statusCode = 502;
        res.setHeader('Content-Type', 'text/plain');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.end(`HF resolve proxy error: ${error.message}`);
      } else {
        res.destroy(error);
      }
    });
}

export function hfResolvePlugin() {
  return {
    name: 'hf-resolve-proxy',
    configureServer(server) {
      const token = getHfToken();
      if (token) {
        console.info(`[hf-resolve] HF_TOKEN ok (len=${token.length}) — gated downloads enabled`);
      } else {
        console.info('[hf-resolve] No HF_TOKEN — gated models will return 401. Put HF_TOKEN in .env');
      }
      server.middlewares.use('/api/hf-resolve', hfResolveHandler);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/hf-resolve', hfResolveHandler);
    },
  };
}
