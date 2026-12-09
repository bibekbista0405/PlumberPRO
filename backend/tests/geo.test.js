const { haversineKm, etaMinutes, parseCoord, hasFix } = require('../src/utils/geo');

describe('geo helpers', () => {
  test('haversine: Kathmandu (Ratna Park) to Patan Durbar is about 4-5 km', () => {
    const km = haversineKm(27.7061, 85.3146, 27.6727, 85.3250);
    expect(km).toBeGreaterThan(3.5); expect(km).toBeLessThan(4.5);
  });
  test('haversine: same point is 0 and is symmetric', () => {
    expect(haversineKm(27.7, 85.3, 27.7, 85.3)).toBe(0);
    expect(haversineKm(27.7, 85.3, 27.8, 85.4)).toBeCloseTo(haversineKm(27.8, 85.4, 27.7, 85.3), 9);
  });
  test('parseCoord rejects junk and out-of-range values', () => {
    expect(parseCoord('27.7', 'lat')).toBe(27.7);
    for (const v of ['', null, undefined, 'abc', NaN, 91, -91]) expect(parseCoord(v, 'lat')).toBeNull();
    expect(parseCoord(181, 'lng')).toBeNull();
    expect(parseCoord(85.3, 'lng')).toBe(85.3);
  });
  test('hasFix treats missing and (0,0) as no fix', () => {
    expect(hasFix(null, 85)).toBe(false); expect(hasFix(0, 0)).toBe(false); expect(hasFix(27.7, 85.3)).toBe(true);
  });
  test('etaMinutes: default speed, measured speed, clamps and bad input', () => {
    expect(etaMinutes(5)).toBe(16);            // 5*1.35/25h = 16.2 min
    expect(etaMinutes(5, 0.5)).toBe(16);       // below 5 km/h is ignored
    expect(etaMinutes(5, 10)).toBe(11);        // 36 km/h
    expect(etaMinutes(0)).toBe(1);             // never 0 while on the way
    expect(etaMinutes(-1)).toBeNull(); expect(etaMinutes(NaN)).toBeNull();
    expect(etaMinutes(10, 100)).toBe(14);      // speed capped at 60 km/h
  });
});
