import { sendJson, type VercelReq, type VercelRes } from '../src/utils/vercelHttp';

export default function handler(_req: VercelReq, res: VercelRes) {
  sendJson(res, 200, {
    status: 'ok',
    provider: 'ESPN Public NCAA API',
    runtime: 'vercel-serverless',
    timestamp: new Date().toISOString(),
  });
}
