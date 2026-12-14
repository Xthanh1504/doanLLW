// Cầu nối chạy Express API (/api/*) trên Netlify Functions kèm lưu trữ bền vững bằng Netlify Blobs
import http from 'node:http';
import { createRequire } from 'node:module';
import { getStore } from '@netlify/blobs';

const require = createRequire(import.meta.url);

let serverPromise = null;
let dbApi = null;
let appApi = null;
let seedData = null;

function syncEnvVars() {
  for (const key of ['JWT_SECRET', 'ADMIN_USERNAME', 'ADMIN_PASSWORD']) {
    if (!process.env[key]) {
      const val = typeof Netlify !== 'undefined' && Netlify?.env?.get ? Netlify.env.get(key) : undefined;
      if (val) process.env[key] = val;
    }
  }
}

async function getInternalServer() {
  if (!serverPromise) {
    serverPromise = (async () => {
      syncEnvVars();
      dbApi = require('../../db');
      appApi = require('../../app');
      seedData = require('../../data/db.json');
      const app = appApi.createApp({ serveStatic: false });
      const server = http.createServer(app);
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address();
      return { port };
    })();
  }
  return serverPromise;
}

export default async (req) => {
  syncEnvVars();
  const { port } = await getInternalServer();

  const store = getStore({ name: 'gamehub-data', consistency: 'strong' });
  await dbApi.initBlobDb(store, seedData);
  appApi.ensureInitialAdmin();
  await dbApi.flushBlobDb();

  const url = new URL(req.url);
  const headers = new Headers(req.headers);
  headers.delete('host');
  headers.delete('content-length');

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const body = hasBody ? await req.arrayBuffer() : undefined;

  try {
    const res = await fetch(`http://127.0.0.1:${port}${url.pathname}${url.search}`, {
      method: req.method,
      headers,
      body,
    });
    await dbApi.flushBlobDb();
    const resHeaders = new Headers(res.headers);
    resHeaders.delete('transfer-encoding');
    resHeaders.delete('content-length');
    const buf = await res.arrayBuffer();
    return new Response(buf, {
      status: res.status,
      headers: resHeaders,
    });
  } catch (err) {
    console.error('Lỗi Netlify Function API:', err);
    return Response.json(
      { error: 'Đã xảy ra lỗi máy chủ, vui lòng thử lại sau' },
      { status: 500 }
    );
  }
};

export const config = {
  path: '/api/*',
};
