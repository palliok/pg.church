import { useEffect, useRef } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Scene from '../components/Scene.jsx';
import StoryFilm from '../components/StoryFilm.jsx';
import { stories } from '../data/stories.js';
import usePageTitle from '../components/usePageTitle.js';
import { t } from '../i18n.js';

export default function Story() {
  const { slug } = useParams();
  const st = stories[slug];
  usePageTitle(st && t(st.title));
  // Истории с картинами — полноэкранным «фильмом», остальные — комиксом.
  if (st?.film) return <StoryFilm key={slug} story={st} />;
  return <StoryComic slug={slug} st={st} />;
}

function StoryComic({ slug, st }) {
  const box = useRef(null);
  const bar = useRef(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    let raf = 0;
    const tick = () => {
      raf = 0;
      const h = el.clientHeight;
      el.querySelectorAll('.pn').forEach((n) => {
        const r = n.getBoundingClientRect();
        const p = Math.max(-1.3, Math.min(1.3, (r.top + r.height / 2 - h / 2) / h));
        n.style.setProperty('--p', p.toFixed(3));
        if (r.top < h * 0.85) n.classList.add('in');
      });
      if (bar.current) bar.current.style.transform = `scaleX(${el.scrollTop / Math.max(1, el.scrollHeight - h)})`;
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    el.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    tick();
    return () => {
      el.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
      cancelAnimationFrame(raf);
      document.body.style.overflow = prev;
    };
  }, [slug]);

  if (!st) return <Navigate to="/" replace />;

  return (
    <div className="st" ref={box} key={slug}>
      <div className="st-top">
        <Link to="/" className="st-x" aria-label="Закрыть">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </Link>
        <span className="st-name">{st.kicker}</span>
        <i className="st-bar" ref={bar} />
      </div>

      <div className="st-body">
        <section className="pn cover in">
          <Scene id={st.cover} />
          <div className="cv">
            <span className="tag">{st.kicker}</span>
            <h1>{st.title}</h1>
            <p>{st.lead}</p>
            <svg className="dn" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </div>
        </section>

        {st.panels.map((p, i) => (
          <section key={i} className={`pn ${i % 2 ? 'r' : 'l'}`}>
            <div className="pn-art">
              <Scene id={p.scene} />
              <span className="no">{i + 1}</span>
            </div>
            <div className="pn-cap">
              {p.tag && <small>{p.tag}</small>}
              {p.title && <h2>{p.title}</h2>}
              {[].concat(p.text).map((x) => <p key={x}>{x}</p>)}
            </div>
          </section>
        ))}

        <section className="fin">
          <Link to="/" className="fin-home">На главную</Link>
        </section>
      </div>
    </div>
  );
}
