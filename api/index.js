import { handleApi } from '../lib/api.js';

export default function handler(req, res) {
  const url = new URL(req.url || '/', `https://${req.headers.host || 'localhost'}`);
  return handleApi(req, res, url);
}
