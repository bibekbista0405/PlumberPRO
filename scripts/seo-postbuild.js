// Runs after `react-scripts build`. Writes a real HTML file per public route (title, description,
// canonical, Open Graph / Twitter tags, JSON-LD) so crawlers and link previews do not depend on
// JavaScript, then generates sitemap.xml and robots.txt. Nothing here talks to the API.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const build = path.join(root, 'build');
const data = require('../src/config/seoData.json');
const SITE = String(process.env.SITE_URL || process.env.REACT_APP_SITE_URL || data.siteUrlFallback).replace(/\/+$/, '');
const usingFallback = !process.env.SITE_URL && !process.env.REACT_APP_SITE_URL;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const blogSrc = fs.readFileSync(path.join(root, 'src/data/blogPosts.js'), 'utf8').replace(/export default blogPosts;?/, 'return blogPosts;');
const blogPosts = new Function(blogSrc)();

const pages = [
  { p: '/', title: 'PlumbPro | Book a Trusted Plumber Near You', d: 'PlumbPro connects you with verified, available plumbers near you in Nepal. Search by location, compare real reviews, and book in minutes.', pr: '1.0', cf: 'weekly', home: true },
  { p: '/services', title: 'Plumbing Services & Pricing | PlumbPro', d: 'Browse plumbing services on PlumbPro: pipe repair, leak repair, drain cleaning, water tank installation and more.', pr: '0.9', cf: 'weekly' },
  { p: '/book-plumber', title: 'Book a Plumber | PlumbPro', d: 'Choose a service, pick a time and book a verified plumber near you.', pr: '0.9', cf: 'monthly' },
  { p: '/about', title: 'About PlumbPro | PlumbPro', d: 'PlumbPro is a location-aware plumbing service marketplace built in Nepal by two student developers, Anil Gupta and Bibek Bista.', pr: '0.6', cf: 'monthly' },
  { p: '/blog', title: 'Plumbing Tips & Advice Blog | PlumbPro', d: 'Practical plumbing advice, maintenance checklists, and emergency tips from the PlumbPro team, plus what plumber verification really means.', pr: '0.8', cf: 'weekly' },
  { p: '/contact', title: 'Contact PlumbPro | PlumbPro', d: 'Get in touch with the PlumbPro team: questions, feedback, or help with a booking.', pr: '0.5', cf: 'yearly' },
  { p: '/app', title: 'Get the PlumbPro app | PlumbPro', d: 'Download the latest PlumbPro Android app, or open it if it is already on your phone.', pr: '0.7', cf: 'weekly' },
  { p: '/cancellation-policy', title: 'Cancellation Policy & Service Assurance | PlumbPro', d: 'How booking cancellations, disputes and reports work on PlumbPro.', pr: '0.3', cf: 'yearly' },
  { p: '/terms', title: 'Terms of Service | PlumbPro', d: 'The terms for using PlumbPro.', pr: '0.3', cf: 'yearly' },
  { p: '/privacy', title: 'Privacy Policy | PlumbPro', d: 'How PlumbPro handles your information.', pr: '0.3', cf: 'yearly' },
  { p: '/legal', title: 'Legal | PlumbPro', d: 'Legal information for PlumbPro.', pr: '0.3', cf: 'yearly' },
  ...blogPosts.map((b) => ({ p: `/blog/${b.slug}`, title: `${b.title} | PlumbPro`, d: b.excerpt, pr: '0.7', cf: 'monthly', article: b })),
];
for (const s of data.services) for (const c of data.cities) {
  pages.push({
    p: `/plumber/${s.slug}/${c.slug}`, title: `${s.name} in ${c.name} | PlumbPro`,
    d: `${s.short} Book a verified ${s.name.toLowerCase()} plumber in ${c.name} on PlumbPro, or alert the nearest available plumbers in an emergency.`,
    pr: '0.8', cf: 'weekly', svc: { s, c },
  });
}

function jsonLd(pg) {
  const url = SITE + pg.p; const out = [];
  if (pg.home) {
    out.push({ '@context': 'https://schema.org', '@type': 'Organization', '@id': `${SITE}/#org`, name: 'PlumbPro', url: SITE, logo: `${SITE}/logo512.png` });
    out.push({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'PlumbPro', url: SITE });
  }
  if (pg.svc) {
    const { s, c } = pg.svc;
    out.push({ '@context': 'https://schema.org', '@type': 'Service', name: `${s.name} in ${c.name}`, description: s.short, serviceType: s.name, areaServed: { '@type': 'City', name: c.name }, provider: { '@type': 'Organization', name: 'PlumbPro', url: SITE } });
    out.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` }, { '@type': 'ListItem', position: 2, name: 'Services', item: `${SITE}/services` }, { '@type': 'ListItem', position: 3, name: `${s.name} in ${c.name}`, item: url }] });
  }
  if (pg.article) {
    out.push({ '@context': 'https://schema.org', '@type': 'Article', headline: pg.article.title, description: pg.article.excerpt, datePublished: pg.article.date, mainEntityOfPage: url, image: `${SITE}/og-image.jpg`, publisher: { '@type': 'Organization', name: 'PlumbPro', logo: { '@type': 'ImageObject', url: `${SITE}/logo512.png` } } });
  }
  return out;
}

const template = fs.readFileSync(path.join(build, 'index.html'), 'utf8');
function render(pg) {
  const url = SITE + pg.p;
  const head = [
    `<title>${esc(pg.title)}</title>`,
    `<meta name="description" content="${esc(pg.d)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:site_name" content="PlumbPro" />`, `<meta property="og:type" content="${pg.article ? 'article' : 'website'}" />`,
    `<meta property="og:title" content="${esc(pg.title)}" />`, `<meta property="og:description" content="${esc(pg.d)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`, `<meta property="og:image" content="${SITE}/og-image.jpg" />`,
    `<meta property="og:image:width" content="1200" />`, `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`, `<meta name="twitter:title" content="${esc(pg.title)}" />`,
    `<meta name="twitter:description" content="${esc(pg.d)}" />`, `<meta name="twitter:image" content="${SITE}/og-image.jpg" />`,
    ...jsonLd(pg).map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`),
  ].join('\n    ');
  return template
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .replace(/<meta\s+name="description"[\s\S]*?\/>/, '')
    .replace('</head>', `    ${head}\n  </head>`);
}

let written = 0;
for (const pg of pages) {
  const html = render(pg);
  if (pg.p === '/') fs.writeFileSync(path.join(build, 'index.html'), html);
  else { const dir = path.join(build, pg.p.replace(/^\//, '')); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'index.html'), html); }
  written += 1;
}
const urls = pages.map((pg) => `  <url><loc>${SITE}${pg.p === '/' ? '/' : pg.p}</loc><changefreq>${pg.cf}</changefreq><priority>${pg.pr}</priority></url>`).join('\n');
fs.writeFileSync(path.join(build, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
fs.writeFileSync(path.join(build, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /customer-dashboard\nDisallow: /plumber-dashboard\nDisallow: /admin-dashboard\nDisallow: /login\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`[seo] ${written} pages, sitemap.xml and robots.txt written for ${SITE}${usingFallback ? '  (SITE_URL not set: using the fallback domain. Set SITE_URL to your real domain.)' : ''}`);
