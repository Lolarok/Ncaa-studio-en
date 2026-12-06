import { fetchEspnPlayerLiveShots } from '../../../../src/utils/espnClient';
import { sendJson, type VercelReq, type VercelRes } from '../../../../src/utils/vercelHttp';

export default async function handler(req: VercelReq, res: VercelRes) {
  try {
    let espnId = '';
    const param = req.query?.espnId;
    if (typeof param === 'string') {
      espnId = param;
    } else if (Array.isArray(param) && param[0]) {
      espnId = param[0];
    } else if (req.url) {
      const m = req.url.match(/\/api\/espn\/player\/([^/?#]+)\/shots/);
      if (m) espnId = decodeURIComponent(m[1]);
    }

    let forceRefresh = req.query?.refresh === '1';
    if (!forceRefresh && req.url) {
      const parsed = new URL(req.url, 'https://localhost');
      forceRefresh = parsed.searchParams.get('refresh') === '1';
    }

    const result = await fetchEspnPlayerLiveShots(espnId, forceRefresh);
    sendJson(res, 200, result);
  } catch {
    sendJson(res, 200, { shots: [], games: [], gamesScanned: 0 });
  }
}
