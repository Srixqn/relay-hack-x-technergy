import React, { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, Building2, CheckCircle2, Clock3, ExternalLink, Globe2, LoaderCircle, MessageCircle, Palette, RefreshCw, Search, Share2, Sparkles, ThumbsUp } from 'lucide-react';
import { sampleActivity } from './sampleData';

const REGIONS = [
  ['GLOBAL', 'Global'], ['NP', 'Nepal'], ['IN', 'India'], ['US', 'United States'],
  ['GB', 'United Kingdom'], ['CA', 'Canada'], ['AU', 'Australia'], ['DE', 'Germany'],
];

const number = (value) => new Intl.NumberFormat().format(Number(value) || 0);
const dateLabel = (value) => {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Date unavailable';
};

export default function App() {
  const [tab, setTab] = useState('identity');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [profile, setProfile] = useState(null);
  const [websiteLoading, setWebsiteLoading] = useState(false);
  const [websiteError, setWebsiteError] = useState('');
  const [geo, setGeo] = useState('NP');
  const [activity, setActivity] = useState(sampleActivity);
  const [activityMode, setActivityMode] = useState('sample');
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState('');
  const [apifyConfigured, setApifyConfigured] = useState(false);

  useEffect(() => {
    fetch('/api/brand-research/activity/status', { cache: 'no-store' })
      .then((response) => response.json())
      .then((status) => setApifyConfigured(Boolean(status.configured)))
      .catch(() => {});
  }, []);

  const analyzeWebsite = async (event) => {
    event.preventDefault();
    setWebsiteLoading(true);
    setWebsiteError('');
    setProfile(null);
    try {
      const response = await fetch('/api/brand-research/website', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: websiteUrl }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not inspect this website.');
      setProfile(result.profile);
    } catch (error) {
      setWebsiteError(error.message || 'Could not inspect this website.');
    } finally {
      setWebsiteLoading(false);
    }
  };

  const runActivityScan = async () => {
    setActivityLoading(true);
    setActivityError('');
    try {
      const response = await fetch('/api/brand-research/activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ geo }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not scan public posts.');
      setActivity(result);
      setActivityMode(result.cached ? 'cached' : 'live');
    } catch (error) {
      setActivityError(error.message || 'Could not scan public posts.');
    } finally {
      setActivityLoading(false);
    }
  };

  const loadSample = () => {
    setActivity(sampleActivity);
    setActivityMode('sample');
    setActivityError('');
  };

  const totalPages = new Set((activity.topics || []).flatMap((topic) => (topic.examples || []).map((post) => post.authorId || post.author))).size;
  const totalPosts = Number.isFinite(activity.returnedPostCount)
    ? activity.returnedPostCount
    : (activity.topics || []).reduce((sum, topic) => sum + (topic.postCount || 0), 0);

  return <main className="app-shell">
    <header className="header">
      <div className="identity"><div className="logo"><Activity size={20} /></div><div><p className="overline">Relay Hack X Technergy · Team Crackers</p><h1>Brand Research</h1></div></div>
      <span className="status-pill"><span className="status-dot" />{activityMode === 'sample' ? 'Sample data' : activityMode === 'cached' ? 'Cached scan' : 'Live public scan'}</span>
    </header>

    <section className="hero">
      <div><p className="overline mint">Brand identity + market activity</p><h2>Understand the brand. See the evidence.</h2><p className="hero-copy">Inspect a brand’s website for visible identity clues, and check whether public Facebook Pages are posting about emerging topics.</p></div>
      <div className="source-flow"><span><Globe2 size={14} />Brand website</span><b>→</b><span><Search size={14} />Public post evidence</span></div>
    </section>

    <nav className="tabs" aria-label="Brand research sections">
      <button className={tab === 'identity' ? 'active' : ''} onClick={() => setTab('identity')}><Palette size={15} />Brand identity</button>
      <button className={tab === 'activity' ? 'active' : ''} onClick={() => setTab('activity')}><Activity size={15} />Brand activity</button>
    </nav>

    {tab === 'identity' && <section className="panel">
      <div className="panel-title"><div><p className="overline mint">Your brand reference</p><h2>Inspect a website</h2><p className="muted">We read public page metadata and visible CSS colors. These are observed values, not an AI-generated palette.</p></div><span className="soft-icon"><Globe2 size={18} /></span></div>
      <form className="url-form" onSubmit={analyzeWebsite}>
        <label className="field"><span>Brand website URL</span><input type="url" value={websiteUrl} onChange={(event) => setWebsiteUrl(event.target.value)} placeholder="https://example.com" required maxLength={2000} /></label>
        <button className="primary" disabled={websiteLoading || !websiteUrl.trim()}>{websiteLoading ? <><LoaderCircle className="spin" size={15} />Inspecting…</> : <><Search size={15} />Inspect website</>}</button>
      </form>
      {websiteError && <p className="error" role="alert">{websiteError}</p>}
      {websiteLoading && <div className="loading-line"><LoaderCircle className="spin" size={17} />Reading public page metadata and stylesheets…</div>}
      {!profile && !websiteLoading && !websiteError && <div className="empty"><Sparkles size={20} /><strong>Add a brand link to get started</strong><span>The subsystem will show what it could actually observe from the website.</span></div>}
      {profile && <article className="profile-card">
        <div className="profile-top">{profile.imageUrl && <img className="site-image" src={profile.imageUrl} alt="" referrerPolicy="no-referrer" />}<div className="profile-heading"><p className="overline mint">Observed website identity</p><h3>{profile.title || new URL(profile.sourceUrl).hostname}</h3><a href={profile.sourceUrl} target="_blank" rel="noreferrer">{new URL(profile.sourceUrl).hostname}<ExternalLink size={12} /></a></div><CheckCircle2 className="verified" size={18} /></div>
        {profile.description && <p className="description">{profile.description}</p>}
        <div className="profile-grid">
          <div className="profile-block"><span className="label">Theme color</span>{profile.themeColor ? <span className="theme-swatch"><i style={{ background: profile.themeColor }} />{profile.themeColor}</span> : <span className="muted small">Not found in page metadata</span>}</div>
          <div className="profile-block"><span className="label">Stylesheets read</span><strong>{number(profile.stylesheetsRead)}</strong></div>
        </div>
        <div className="profile-block"><span className="label">Observed CSS colors</span>{profile.observedColors?.length ? <div className="swatches">{profile.observedColors.map((color) => <span key={color.hex} title={color.hex}><i style={{ background: color.hex }} /><b>{color.hex}</b><small>{color.occurrences}×</small></span>)}</div> : <p className="muted small">No colors were found in the page HTML or stylesheets.</p>}</div>
        {profile.pageSummaryText && <details className="page-text"><summary>View extracted page text</summary><p>{profile.pageSummaryText}</p></details>}
        <p className="disclaimer">This is a source-based inspection. Dynamic styles and image-only branding can be missed; no AI palette suggestion is included yet.</p>
      </article>}
    </section>}

    {tab === 'activity' && <section className="panel">
      <div className="panel-title"><div><p className="overline mint">Evidence, not a guess</p><h2>What are brands posting about?</h2><p className="muted">Google Trends suggests topics; public Facebook Page posts provide activity evidence.</p></div><span className="soft-icon"><Building2 size={18} /></span></div>
      <div className="activity-controls">
        <label className="field"><span>Region</span><select value={geo} onChange={(event) => setGeo(event.target.value)}>{REGIONS.map(([code, label]) => <option value={code} key={code}>{label}</option>)}</select></label>
        <div className="button-row"><button className="secondary" onClick={loadSample}><Activity size={15} />Show sample</button><button className="primary" onClick={runActivityScan} disabled={activityLoading || !apifyConfigured} title={!apifyConfigured ? 'Add APIFY_API_TOKEN to brand-research/.env.local' : ''}>{activityLoading ? <><LoaderCircle className="spin" size={15} />Searching…</> : <><RefreshCw size={15} />Find live activity</>}</button></div>
      </div>
      {!apifyConfigured && <p className="notice">Live scan needs APIFY_API_TOKEN in brand-research/.env.local. The sample view works without credentials.</p>}
      {activityError && <p className="error" role="alert">{activityError}</p>}
      {activityLoading && <div className="loading-line"><LoaderCircle className="spin" size={17} />Searching recent public posts for current topics…</div>}
      {!activityLoading && <div className="summary-row">
        <div><span>Topics returned</span><strong>{number(activity.topics?.length)}</strong></div>
        <div><span>Pages shown</span><strong>{number(totalPages)}</strong></div>
        <div><span>Posts returned</span><strong>{number(totalPosts)}</strong></div>
        <div><span>Region</span><strong>{REGIONS.find(([code]) => code === (activity.geo || geo))?.[1] || activity.geo || geo}</strong></div>
      </div>}
      {!activityLoading && <div className="topic-list">
        <div className="list-heading"><h3>Topic evidence</h3><span>{activity.source}</span></div>
        {(activity.topics || []).map((topic, index) => <article className="topic-card" key={topic.id || topic.query}>
          <div className="topic-head"><div className="topic-name"><span className="rank">#{String(index + 1).padStart(2, '0')}</span><div><p className="overline">{topic.traffic || 'Candidate topic'}</p><h4>{topic.query}</h4></div></div><span className={'evidence-badge ' + (topic.postCount ? 'found' : '')}>{topic.postCount ? 'Observed' : 'No evidence found'}</span></div>
          <div className="topic-stats"><span><Building2 size={13} />{number(topic.brandCount)} Pages</span><span><Clock3 size={13} />{number(topic.recentPostCount)} posts · 48h</span><span><Activity size={13} />{number(topic.interactions)} interactions</span></div>
          {!!topic.examples?.length && <div className="examples">{topic.examples.map((post) => <div className="example" key={post.id}><div className="example-meta"><strong>{post.author}</strong><time>{dateLabel(post.createdAt)}</time></div><p>{post.text || 'Public post with no text returned.'}</p><div className="example-foot"><span>{post.postType}</span><div><span><ThumbsUp size={11} />{number(post.reactions)}</span><span><MessageCircle size={11} />{number(post.comments)}</span><span><Share2 size={11} />{number(post.shares)}</span></div>{post.url && <a href={post.url} target="_blank" rel="noreferrer" aria-label="Open source post"><ArrowUpRight size={15} /></a>}</div></div>)}</div>}
        </article>)}
        {!activity.topics?.length && <div className="empty"><Search size={20} /><strong>No topics with post evidence</strong><span>Try another region or run a scan later.</span></div>}
      </div>}
      <p className="disclaimer">A search topic is not considered a brand trend unless public Page posts are returned. Search coverage is partial; the counts describe observed results, not every brand, reach, or virality. {activity.cached && 'This result came from the ten-minute cache.'}</p>
    </section>}

    <footer className="footer">Team Crackers · Brand Research · <span>{activityMode === 'sample' ? 'Fictional example data' : activity.source || 'Live source data'}</span></footer>
  </main>;
}
