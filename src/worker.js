// Cloudflare Worker entry. Files in dist/ (the page, engine, samples) are served
// straight from Cloudflare's static assets; only /api/* reaches this code.
import { onRequestPost, onRequest } from './questions.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/questions') {
      return request.method === 'POST' ? onRequestPost({ request, env }) : onRequest();
    }
    return env.ASSETS.fetch(request);
  },
};
