import {
  fetchEspnScheduleGames,
  type SchedulePlayerInput,
} from '../../src/utils/espnClient';
import { readJsonBody, sendJson, type VercelReq, type VercelRes } from '../../src/utils/vercelHttp';

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST' && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const body = req.method === 'POST' ? await readJsonBody(req) : {};
    const queryDay = Array.isArray(req.query?.day) ? req.query?.day[0] : req.query?.day;
    const day = typeof body.day === 'string' ? body.day : String(queryDay || 'today');
    const refresh = Boolean(body.refresh || req.query?.refresh === '1');
    const players = Array.isArray(body.players)
      ? (body.players as SchedulePlayerInput[])
      : [];

    const result = await fetchEspnScheduleGames({ day, refresh, players });
    sendJson(res, 200, result);
  } catch (error) {
    sendJson(res, 502, {
      error: error instanceof Error ? error.message : 'Failed to load ESPN NCAA schedule',
    });
  }
}
