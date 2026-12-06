import { INITIAL_ROSTER } from '../src/data/rosterData';
import { buildSitemapXml } from '../src/utils/seo';
import { getVercelOrigin, sendText, type VercelReq, type VercelRes } from '../src/utils/vercelHttp';

export default function handler(req: VercelReq, res: VercelRes) {
  const origin = getVercelOrigin(req);
  const xml = buildSitemapXml(origin, INITIAL_ROSTER);
  sendText(res, 200, 'application/xml; charset=utf-8', xml);
}
