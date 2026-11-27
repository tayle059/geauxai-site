import Link from 'next/link';
import { FOUNDER } from '@/lib/founder';
import TextUs from '@/components/TextUs';

function Portrait({ className, sizes }: { className: string; sizes: string }) {
  const p = FOUNDER.photo;
  return (
    <picture className={className}>
      <source srcSet={p.webp} type="image/webp" sizes={sizes} />
      <img src={p.jpg} alt={`${FOUNDER.name}, founder of Geaux AI`} width={p.width} height={p.height} loading="lazy" decoding="async" />
    </picture>
  );
}

/** Full founder introduction for the About page. */
export function FounderSection() {
  return (
    <section className="section founder" id="founder" aria-labelledby="founder-title">
      <div className="container founder-grid">
        <figure className="founder-figure">
          <Portrait className="founder-photo" sizes="(min-width: 960px) 440px, 90vw" />
          <figcaption>
            <strong>{FOUNDER.name}</strong>
            <span>{FOUNDER.role}</span>
          </figcaption>
        </figure>
        <div className="founder-copy">
          <span className="eyebrow">Meet your consultant</span>
          <h2 id="founder-title">Hi, I’m <em>{FOUNDER.name}.</em></h2>
          <p className="founder-role">{FOUNDER.role} · {FOUNDER.place}</p>
          {FOUNDER.story.map((s, i) => (
            <p key={i} className={i === 0 ? 'lead' : undefined}>{s}</p>
          ))}
          <h3>Why local businesses choose me</h3>
          <ul className="founder-promises">
            {FOUNDER.promises.map((p) => (
              <li key={p.title}><strong>{p.title}.</strong> {p.text}</li>
            ))}
          </ul>
          <p className="founder-sign">— {FOUNDER.first}</p>
          <div className="btn-row">
            <Link className="btn btn-primary btn-glow" href="/contact">Book a free consultation</Link>
            <TextUs label="Text me" />
          </div>
        </div>
      </div>
    </section>
  );
}

/** Short "who you'll work with" card for the home page. */
export function FounderTeaser() {
  return (
    <section className="section founder-teaser-wrap" aria-labelledby="meet-title">
      <div className="container">
        <div className="card founder-teaser">
          <Portrait className="founder-teaser-photo" sizes="200px" />
          <div className="founder-teaser-copy">
            <span className="eyebrow">Who you’ll work with</span>
            <h2 id="meet-title">Meet <em>{FOUNDER.name}</em></h2>
            <p className="founder-role">{FOUNDER.role}</p>
            <p>{FOUNDER.teaser}</p>
            <div className="btn-row">
              <Link className="btn btn-secondary" href="/about#founder">Read my story</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
