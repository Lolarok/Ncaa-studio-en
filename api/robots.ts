import { getVercelOrigin, sendText, type VercelReq, type VercelRes } from '../src/utils/vercelHttp';

export default function handler(req: VercelReq, res: VercelRes) {
  const origin = getVercelOrigin(req);
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
  ].join('\n');
  sendText(res, 200, 'text/plain; charset=utf-8', body);
}
