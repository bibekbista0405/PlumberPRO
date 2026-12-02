import { assetUrl } from '../api/apiClient';

// Picks the bundled illustration (public/services/<key>.svg) that fits a service name.
// First match wins, so the more specific words come first.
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

export function serviceArtKey(name = '') {
  const hit = RULES.find(([re]) => re.test(String(name)));
  return hit ? hit[1] : 'general';
}

export function serviceArtSrc(service) {
  if (service && service.image_url) return assetUrl(service.image_url);
  return `${process.env.PUBLIC_URL || ''}/services/${serviceArtKey(service && service.name)}.svg`;
}
