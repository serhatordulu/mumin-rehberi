import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  applySecurityAndCorsHeaders,
  checkRateLimit,
  getLiveMarketRatesPayload,
  sendJson,
} from '../_lib/backendCore.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    if (applySecurityAndCorsHeaders(req, res)) {
      return;
    }

    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET, OPTIONS');
      sendJson(res, 405, { error: 'Yalnızca GET yöntemi desteklenmektedir.' });
      return;
    }

    if (!checkRateLimit(req, res, 'market', 60, 60 * 1000)) {
      return;
    }

    const payload = await getLiveMarketRatesPayload();
    if (payload) {
      res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
      sendJson(res, 200, payload);
      return;
    }

    sendJson(res, 503, {
      error: 'Canlı piyasa kurları şu anda alınamıyor. Lütfen manuel fiyat girin.',
    });
  } catch (unhandled) {
    console.error('Unhandled /api/market/rates error:', unhandled);
    if (!res.writableEnded) {
      sendJson(res, 503, {
        error: 'Canlı piyasa kurları şu anda alınamıyor. Lütfen manuel fiyat girin.',
      });
    }
  }
}
