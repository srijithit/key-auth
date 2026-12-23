import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { SiteHeader } from '../components/landing/HeroSection';
import { SiteFooter } from '../components/landing/VoicesPricingFaq';
import { apiFetch } from '../lib/api';

export function BlogListPage() {
  const [posts, setPosts] = useState([]);

  useEffect(() => {
    apiFetch('/api/public/blog').then((r) => setPosts(r.posts || [])).catch(() => {});
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <SiteHeader />
      <main className="ac-wrap" style={{ paddingTop: 68, paddingBottom: 100 }}>
        <span className="eyebrow">ADAM CORP JOURNAL</span>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(34px, 4vw, 52px)', fontWeight: 500, letterSpacing: '-0.04em', margin: '12px 0 48px' }}>
          Engineering &amp; Product Notes
        </h1>
        <div className="ac-blog-grid">
          {posts.map((post, idx) => (
            <Link key={post.slug} to={`/blog/${post.slug}`} className="ac-blog-card">
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 22 }}>
                  <span className="ac-blog-index">0{idx + 1}</span>
                  <ArrowUpRight size={15} color="#636d7e" />
                </div>
                <span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.4px', color: '#8badff' }}>
                  {post.category} · {post.read_time}
                </span>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 21, fontWeight: 500, margin: '12px 0 10px', color: '#fff', lineHeight: 1.3 }}>
                  {post.title}
                </h2>
                <p style={{ margin: 0, color: '#8d94a3', fontSize: 13.5 }}>{post.excerpt}</p>
              </div>
              <span className="ac-text-link" style={{ fontSize: 12.5, marginTop: 24 }}>
                Read article <ArrowUpRight size={13} />
              </span>
            </Link>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function BlogArticlePage() {
  const { slug } = useParams();
  const [post, setPost] = useState(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    setMissing(false);
    apiFetch(`/api/public/blog/${slug}`)
      .then((r) => setPost(r.post))
      .catch(() => setMissing(true));
  }, [slug]);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <SiteHeader />
      <main className="ac-wrap" style={{ paddingTop: 56, paddingBottom: 100, maxWidth: 820 }}>
        <Link to="/blog" className="ac-text-link" style={{ fontSize: 12.5, color: '#8f96a3', marginBottom: 28 }}>
          <ArrowLeft size={14} /> Back to Blog
        </Link>
        {missing && <div className="ac-panel" style={{ padding: 32 }}>Article not found.</div>}
        {post && (
          <article>
            <span className="mono" style={{ fontSize: 10, letterSpacing: '1.5px', color: '#8badff' }}>
              {post.category} · {post.read_time} · {post.published_at}
            </span>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(30px, 4vw, 44px)', fontWeight: 500, letterSpacing: '-0.03em', lineHeight: 1.15, margin: '14px 0 18px' }}>
              {post.title}
            </h1>
            <div style={{ color: '#8f96a3', fontSize: 13.5, paddingBottom: 28, borderBottom: '1px solid #22262e', marginBottom: 32 }}>
              By {post.author}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, color: '#cfd5e0', fontSize: 15, lineHeight: 1.75 }}>
              {renderMarkdownBlocks(post.content)}
            </div>
          </article>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

// Lightweight safe renderer for blog markdown (no dangerouslySetInnerHTML)
function renderMarkdownBlocks(md = '') {
  const blocks = [];
  const lines = md.split('\n');
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith('```')) {
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      blocks.push(
        <pre key={`code-${i}`} className="mono" style={{ background: '#0e1117', border: '1px solid #242a35', borderRadius: 9, padding: 18, fontSize: 12.5, overflowX: 'auto', color: '#b7c6e4' }}>
          {codeLines.join('\n')}
        </pre>
      );
    } else if (line.startsWith('## ')) {
      blocks.push(
        <h2 key={`h-${i}`} style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 600, color: '#fff', margin: '18px 0 4px' }}>
          {line.slice(3)}
        </h2>
      );
    } else if (line.startsWith('- ') || /^\d+\.\s/.test(line)) {
      blocks.push(
        <div key={`li-${i}`} style={{ paddingLeft: 18, color: '#d0d6e1' }}>
          • {line.replace(/^(-|\d+\.)\s+/, '').replace(/\*\*/g, '')}
        </div>
      );
    } else if (line.trim()) {
      blocks.push(<p key={`p-${i}`} style={{ margin: 0 }}>{line.replace(/\*\*/g, '')}</p>);
    }
    i++;
  }
  return blocks;
}
