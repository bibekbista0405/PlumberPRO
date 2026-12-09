import React, { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import data from '../config/seoData.json';
import { searchPlumbers } from '../api/plumberApi';
import { assetUrl } from '../api/apiClient';
import { useSEO } from '../hooks/useSEO';
import '../styles/ServiceCity.css';

// Structured data for these pages is written into the HTML at build time (scripts/seo-postbuild.js).
export default function ServiceCity() {
  const { service: serviceSlug, city: citySlug } = useParams();
  const service = data.services.find((s) => s.slug === serviceSlug);
  const city = data.cities.find((c) => c.slug === citySlug);
  const [plumbers, setPlumbers] = useState(null);

  const path = `/plumber/${serviceSlug}/${citySlug}`;
  useSEO({
    title: service && city ? `${service.name} in ${city.name}` : undefined,
    description: service && city ? `${service.short} Book a verified ${service.name.toLowerCase()} plumber in ${city.name} on PlumbPro, or alert the nearest available plumbers in an emergency.` : undefined,
    path,
  });

  useEffect(() => {
    if (!city) return undefined;
    let alive = true;
    searchPlumbers({ lat: city.lat, lng: city.lng, radius: 20, area: [city.name] })
      .then((d) => { if (alive) setPlumbers(d.plumbers || []); }).catch(() => { if (alive) setPlumbers([]); });
    return () => { alive = false; };
  }, [city]);

  if (!service || !city) return <Navigate to="/services" replace />;
  const others = data.cities.filter((c) => c.slug !== city.slug);
  const isEmergency = service.slug === 'emergency-plumbing';

  return (
    <main className="sc-page">
      <nav aria-label="Breadcrumb" className="sc-crumbs"><Link to="/">Home</Link> / <Link to="/services">Services</Link> / <span>{service.name} in {city.name}</span></nav>
      <h1>{service.name} in {city.name}</h1>
      <p className="sc-lead">{service.short} PlumbPro lists plumbers who serve {city.name}{city.areas.length ? `, including areas such as ${city.areas.join(', ')}` : ''}. Compare profiles and reviews, then book a time or send an emergency request.</p>
      <div className="sc-cta">
        <Link to="/book-plumber" className="btn-primary">Book a plumber</Link>
        <Link to="/customer-dashboard?emergency=1" className="btn-secondary">{isEmergency ? 'Alert nearby plumbers now' : 'Emergency? Alert nearby plumbers'}</Link>
      </div>

      <section aria-labelledby="sc-avail"><h2 id="sc-avail">Plumbers available near {city.name}</h2>
        {plumbers === null ? <p>Loading plumbers…</p> : plumbers.length ? (
          <ul className="sc-list">
            {plumbers.slice(0, 8).map((p) => (
              <li key={p.id}><Link to={`/plumbers/${p.id}`} className="sc-card">
                {p.photo_url ? <img src={assetUrl(p.photo_url)} alt="" width="48" height="48" loading="lazy" decoding="async" /> : <span className="sc-ph" aria-hidden="true">{(p.name || '?').slice(0, 1)}</span>}
                <span><b>{p.name}{p.verified ? ' ✓' : ''}</b><small>{p.profession}{p.location_name ? ` · ${p.location_name}` : ''}</small></span>
              </Link></li>))}
          </ul>
        ) : <p>No plumber is listed here at the moment. Send a request anyway and PlumbPro will match you with an available plumber.</p>}
      </section>

      <section aria-labelledby="sc-signs"><h2 id="sc-signs">When to book {service.name.toLowerCase()}</h2>
        <ul>{service.signs.map((s) => <li key={s}>{s}</li>)}</ul>
        <p className="sc-tip"><b>Before you book:</b> {service.tip}</p>
      </section>

      <section aria-labelledby="sc-faq"><h2 id="sc-faq">Questions</h2>
        <details><summary>How do I book a plumber in {city.name}?</summary><p>Choose the service, pick a time, add your address and send the request. You can also choose a specific plumber from their profile.</p></details>
        <details><summary>What if it is an emergency?</summary><p>Use the Emergency button. It alerts the nearest available plumbers and the first to accept is assigned. Once they are on the way you can follow their position and ETA.</p></details>
        <details><summary>Are the plumbers verified?</summary><p>Plumbers carry a verified mark once PlumbPro has checked their profile. See the <Link to="/blog/what-plumber-verification-actually-means">verification guide</Link> for what that covers.</p></details>
      </section>

      <p className="sc-other">Also serving: {others.map((c, i) => <React.Fragment key={c.slug}>{i ? ', ' : ''}<Link to={`/plumber/${service.slug}/${c.slug}`}>{service.name} in {c.name}</Link></React.Fragment>)}</p>
    </main>
  );
}
