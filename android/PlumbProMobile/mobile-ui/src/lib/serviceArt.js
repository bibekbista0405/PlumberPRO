import { assetUrl } from './api';

// Bundled illustrations ship inside the app, so service cards look right offline.
const art = import.meta.glob('../assets/services/*.svg', { eager: true, query: '?url', import: 'default' });
const byKey = {};
for (const [path, url] of Object.entries(art)) byKey[path.split('/').pop().replace('.svg', '')] = url;

const RULES = [
  [/emergency|urgent|burst|24\s*\/?\s*7/i, 'emergency'],
  [/leak|seep|drip/i, 'leak'],
  [/drain|clog|block|sewer|septic/i, 'drain'],
  [/heater|geyser|boiler|hot\s*water/i, 'heater'],
  [/tank|pump|storage|overhead/i, 'tank'],
  [/bath|shower|toilet|commode|wc|basin/i, 'bathroom'],
  [/kitchen|sink|tap|faucet/i, 'kitchen'],
  [/pipe|pipeline|fitting|plumbing/i, 'pipe'],
];
export const serviceArtKey = (name = '') => (RULES.find(([re]) => re.test(String(name))) || [0, 'general'])[1];
export const serviceArtSrc = (s) => (s && s.image_url ? assetUrl(s.image_url) : byKey[serviceArtKey(s && s.name)] || byKey.general);
