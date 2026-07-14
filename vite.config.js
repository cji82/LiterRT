import {defineConfig, loadEnv} from 'vite';
import {modelCachePlugin} from './vite-model-cache-plugin.js';
import {hfProxyPlugin} from './vite-hf-proxy-plugin.js';
import {hfResolvePlugin} from './vite-hf-resolve-plugin.js';

function wasmMimePlugin() {
  return {
    name: 'wasm-mime',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0].endsWith('.wasm')) {
          res.setHeader('Content-Type', 'application/wasm');
        }
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0].endsWith('.wasm')) {
          res.setHeader('Content-Type', 'application/wasm');
        }
        next();
      });
    },
  };
}

export default defineConfig(({mode}) => {
  // .env 의 HF_TOKEN 을 플러그인 process.env 로 노출
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of ['HF_TOKEN', 'HUGGING_FACE_HUB_TOKEN']) {
    if (env[key]) process.env[key] = env[key];
  }

  return {
    base: './',
    plugins: [wasmMimePlugin(), hfProxyPlugin(), hfResolvePlugin(), modelCachePlugin()],
    server: {
      port: 5173,
      open: true,
    },
    optimizeDeps: {
      include: [
        '@litert-lm/core',
        '@litertjs/core',
        '@litertjs/tfjs-interop',
        '@tensorflow/tfjs',
        '@tensorflow/tfjs-core',
        '@tensorflow/tfjs-backend-webgpu',
        'long',
      ],
      esbuildOptions: {
        define: {
          global: 'globalThis',
        },
      },
    },
    build: {
      commonjsOptions: {
        include: [/node_modules/],
      },
    },
  };
});
