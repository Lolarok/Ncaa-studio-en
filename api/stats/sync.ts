import {
  syncEspnPlayersStats,
  type SyncPlayerInput,
} from '../../src/utils/espnClient';
import { readJsonBody, sendJson, type VercelReq, type VercelRes } from '../../src/utils/vercelHttp';

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const players = Array.isArray(body.players) ? (body.players as SyncPlayerInput[]) : [];
    const result = await syncEspnPlayersStats(players);
    sendJson(res, 200, result);
  } catch (error) {
    sendJson(res, 500, {
      error: error instanceof Error ? error.message : 'Failed to sync ESPN NCAA API',
    });
  }
}
