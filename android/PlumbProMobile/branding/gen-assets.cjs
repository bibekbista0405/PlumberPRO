// Regenerates the Android launcher icons, monochrome icon, status-bar icon source and native splash images.
// Needs Playwright (npm i -D playwright). Run from android/PlumbProMobile:  node branding/gen-assets.cjs
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const RES = path.resolve(__dirname, '../android/app/src/main/res');

const PIPE1 = 'M12 28 V15.5 a5.5 5.5 0 0 1 5.5 -5.5 H24';
const PIPE2 = 'M24 10 V19 a4 4 0 0 1 -4 4 H16';
const mark = (o = {}) => `
  <path d="${PIPE1}" fill="none" stroke="${o.pipe || '#fff'}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${PIPE2}" fill="none" stroke="${o.pipe || '#fff'}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" opacity="${o.second ?? .6}"/>
  <circle cx="27.5" cy="26.5" r="3.6" fill="${o.drop || '#e2a06c'}"/>`;
const centered = (cx, cy, scale, o) => `<g transform="translate(${cx} ${cy}) scale(${scale}) translate(-20.5 -19.1)">${mark(o)}</g>`;
const GRAD = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a3f37"/><stop offset=".55" stop-color="#0f6659"/><stop offset="1" stop-color="#13897a"/></linearGradient></defs>`;

const svgPage = (w, h, inner, bg = 'transparent') => `<html><body style="margin:0;background:${bg}"><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg></body></html>`;

(async () => {
  const b = await chromium.launch(); const page = await b.newPage();
  const shot = async (file, w, h, inner) => {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(svgPage(w, h, inner));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.screenshot({ path: file, omitBackground: true });
  };
  const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(dens)) {
    const fg = 108 * k; const lg = 48 * k;
    // adaptive foreground (108dp canvas, mark kept inside the 66dp safe zone)
    await shot(`${RES}/mipmap-${d}/ic_launcher_foreground.png`, fg, fg, `<g transform="scale(${k})">${centered(54, 54, 2.2)}</g>`);
    // themed (monochrome) icon
    await shot(`${RES}/mipmap-${d}/ic_launcher_monochrome.png`, fg, fg, `<g transform="scale(${k})">${centered(54, 54, 2.2, { pipe: '#fff', drop: '#fff', second: .7 })}</g>`);
    // legacy square + round
    const sq = `${GRAD}<rect width="${lg}" height="${lg}" rx="${lg * .22}" fill="url(#g)"/><g transform="scale(${lg / 108})">${centered(54, 54, 2.45)}</g>`;
    await shot(`${RES}/mipmap-${d}/ic_launcher.png`, lg, lg, sq);
    const rd = `${GRAD}<circle cx="${lg / 2}" cy="${lg / 2}" r="${lg / 2}" fill="url(#g)"/><g transform="scale(${lg / 108})">${centered(54, 54, 2.2)}</g>`;
    await shot(`${RES}/mipmap-${d}/ic_launcher_round.png`, lg, lg, rd);
  }
  // splash images: transparent canvas with the logo centred (the flat splash colour fills the rest)
  const sizes = { 'drawable': [480, 320], 'drawable-port-mdpi': [320, 480], 'drawable-port-hdpi': [480, 800], 'drawable-port-xhdpi': [720, 1280], 'drawable-port-xxhdpi': [960, 1600], 'drawable-port-xxxhdpi': [1280, 1920],
    'drawable-land-mdpi': [480, 320], 'drawable-land-hdpi': [800, 480], 'drawable-land-xhdpi': [1280, 720], 'drawable-land-xxhdpi': [1600, 960], 'drawable-land-xxxhdpi': [1920, 1280] };
  for (const [dir, [w, h]] of Object.entries(sizes)) {
    const s = Math.min(w, h) * 0.3; const k = s / 40;
    await shot(`${RES}/${dir}/splash.png`, w, h,
      `<g transform="translate(${w / 2 - s / 2} ${h / 2 - s / 2}) scale(${k})"><rect width="40" height="40" rx="11" fill="#ffffff" fill-opacity=".14"/>${mark()}</g>`);
  }
  // 512px store icon + web favicon source for convenience
  await shot(path.resolve(__dirname, 'play-store-icon-512.png'), 512, 512, `${GRAD}<rect width="512" height="512" rx="112" fill="url(#g)"/><g transform="scale(${512 / 108})">${centered(54, 54, 2.45)}</g>`);
  await b.close();
  console.log('assets written');
})();
