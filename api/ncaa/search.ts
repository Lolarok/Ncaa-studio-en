import { searchEspnNcaaPlayers } from '../../src/utils/espnClient';
import { sendJson, type VercelReq, type VercelRes } from '../../src/utils/vercelHttp';

export default async function handler(req: VercelReq, res: VercelRes) {
  try {
    let rawQuery = '';
    const qParam = req.query?.q;
    if (typeof qParam === 'string') {
      rawQuery = qParam;
    } else if (Array.isArray(qParam) && qParam[0]) {
      rawQuery = qParam[0];
    } else if (req.url) {
      const parsed = new URL(req.url, 'https://localhost');
      rawQuery = parsed.searchParams.get('q') || '';
    }

    const result = await searchEspnNcaaPlayers(rawQuery);
    sendJson(res, 200, result);
  } catch (error) {
    sendJson(res, 500, {
      error: error instanceof Error ? error.message : 'Failed to search ESPN NCAA API',
    });
  }
}
