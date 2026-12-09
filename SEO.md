# SEO setup (v1.7.0)

`npm run build` now runs `scripts/seo-postbuild.js` after `react-scripts build`. It writes:
- one HTML file per public route (home, services, book, about, blog and every blog post, contact, app, legal pages, and every service-and-city page) with its own `<title>`, description, canonical URL, Open Graph and Twitter tags, and JSON-LD (Organization and WebSite on the home page, Article on blog posts, Service and BreadcrumbList on service-and-city pages);
- `sitemap.xml` (45 URLs at the time of writing) and `robots.txt` (dashboards and login are disallowed).

## Set your real domain
The script uses `SITE_URL` (or `REACT_APP_SITE_URL`) from the build environment. If it is missing it falls back to `siteUrlFallback` in `src/config/seoData.json` (`https://www.plumbpro.com.np`), which is an assumption, and prints a warning. Set `SITE_URL=https://your-real-domain` in the website's Vercel project, otherwise canonical links and the sitemap point at the wrong host.

## Add or remove service and city pages
Edit `src/config/seoData.json` (`cities`, `services`), then rebuild. Pages are `/plumber/<service-slug>/<city-slug>`. The page lists real plumbers near the city centre from the API (20 km radius). Only add a city where you actually have plumbers, otherwise the page is thin content.

## After deploy
Submit `https://<your-domain>/sitemap.xml` in Google Search Console, and check one page in a link-preview debugger (Facebook Sharing Debugger or similar) to confirm the share image.
