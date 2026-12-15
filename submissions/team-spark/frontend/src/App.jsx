
import { useState } from "react";
import "./App.css";

const platforms = ["Instagram", "Facebook", "LinkedIn", "TikTok"];
const statuses = ["Draft", "Scheduled", "Published"];

const initialPosts = [
  { id: 1, title: "Summer collection launch", platform: "Instagram", date: "2026-12-15", status: "Scheduled", caption: "Discover our latest collection!" },
  { id: 2, title: "Brand awareness campaign", platform: "Facebook", date: "2026-12-18", status: "Draft", caption: "Let's build brand awareness." },
  { id: 3, title: "Industry insights", platform: "LinkedIn", date: "2026-12-22", status: "Published", caption: "Our latest industry insights." },
];

function App() {
  const [posts, setPosts] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("agencyflow-posts")) || initialPosts;
    } catch {
      return initialPosts;
    }
  });

  const [currentDate, setCurrentDate] = useState(new Date(2026, 11, 15));
  const [showForm, setShowForm] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [form, setForm] = useState({
    title: "", platform: "Instagram", date: "2026-12-15",
    status: "Draft", caption: ""
  });

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startDay = (firstDay.getDay() + 6) % 7;
  const monthName = currentDate.toLocaleString("en", { month: "long" });

  function savePosts(updated) {
    setPosts(updated);
    localStorage.setItem("agencyflow-posts", JSON.stringify(updated));
  }

  function openForm(date) {
    setSelectedDate(date);
    setForm({ title: "", platform: "Instagram", date, status: "Draft", caption: "" });
    setShowForm(true);
  }

  function addPost(e) {
    e.preventDefault();
    if (!form.title.trim() || !form.date) return;
    savePosts([...posts, { ...form, id: Date.now() }]);
    setShowForm(false);
  }

  function changeStatus(id, status) {
    savePosts(posts.map(p => p.id === id ? { ...p, status } : p));
  }

  function deletePost(id) {
    savePosts(posts.filter(p => p.id !== id));
  }

  const dateString = (day) =>
    `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const monthPosts = posts.filter(p => p.date.startsWith(
    `${year}-${String(month + 1).padStart(2, "0")}`
  ));

  const counts = {
    total: posts.length,
    scheduled: posts.filter(p => p.status === "Scheduled").length,
    published: posts.filter(p => p.status === "Published").length,
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><span className="brand-icon">S</span> SPARK</div>
        <p className="side-label">WORKSPACE</p>
        <div className="nav-item active">▦ <span>Content Calendar</span></div>
        <div className="nav-item">▤ <span>Content Library</span></div>
        <div className="nav-item">◉ <span>Campaigns</span></div>
        <div className="nav-item">◷ <span>Analytics</span></div>
        <div className="sidebar-bottom">
          <div className="avatar">SP</div>
          <div><strong>Team SPARK</strong><small>Agency workspace</small></div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <span>Workspace / <strong>Content Calendar</strong></span>
          <div className="top-right"><span>● All systems ready</span><div className="avatar">SP</div></div>
        </header>

        <section className="content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">CONTENT MANAGEMENT</p>
              <h1>Content Calendar</h1>
              <p className="subtitle">Plan, organize and manage your social media content.</p>
            </div>
            <button className="primary-btn" onClick={() => openForm(dateString(15))}>＋ Create post</button>
          </div>

          <div className="stats">
            <div className="stat-card"><span>Total posts</span><strong>{counts.total}</strong><small>Across all dates</small></div>
            <div className="stat-card"><span>Scheduled</span><strong>{counts.scheduled}</strong><small>Ready for publishing</small></div>
            <div className="stat-card"><span>Published</span><strong>{counts.published}</strong><small>Successfully published</small></div>
          </div>

          <section className="calendar-panel">
            <div className="calendar-toolbar">
              <div>
                <h2>{monthName} {year}</h2>
                <p>{monthPosts.length} posts this month</p>
              </div>
              <div className="calendar-actions">
                <button className="today-btn" onClick={() => setCurrentDate(new Date())}>Today</button>
                <button className="arrow-btn" onClick={() => setCurrentDate(new Date(year, month - 1, 1))}>‹</button>
                <button className="arrow-btn" onClick={() => setCurrentDate(new Date(year, month + 1, 1))}>›</button>
              </div>
            </div>

            <div className="calendar-grid">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d =>
                <div className="weekday" key={d}>{d}</div>
              )}

              {Array.from({ length: startDay }, (_, i) =>
                <div className="day empty" key={`empty-${i}`} />
              )}

              {Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1;
                const date = dateString(day);
                const dayPosts = posts.filter(p => p.date === date);
                const today = new Date();
                const isToday = today.getFullYear() === year &&
                  today.getMonth() === month && today.getDate() === day;

                return (
                  <div className={`day ${isToday ? "today" : ""}`} key={date}>
                    <div className="day-heading">
                      <span className="day-number">{day}</span>
                      <button className="add-day" onClick={() => openForm(date)}>+</button>
                    </div>
                    {dayPosts.map(post =>
                      <div className={`post-chip ${post.status.toLowerCase()}`} key={post.id}>
                        <strong>{post.platform}</strong>
                        <span>{post.title}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="posts-section">
            <div className="section-heading">
              <div><h2>All content</h2><p>Manage your planned posts</p></div>
            </div>
            {posts.length === 0 ? <p className="empty-message">No posts yet. Create your first post!</p> :
              <div className="post-list">
                {[...posts].sort((a,b) => a.date.localeCompare(b.date)).map(post =>
                  <div className="post-row" key={post.id}>
                    <div className="post-platform">{post.platform.slice(0, 1)}</div>
                    <div className="post-info">
                      <strong>{post.title}</strong>
                      <small>{post.platform} · {post.date}</small>
                    </div>
                    <select value={post.status} onChange={e => changeStatus(post.id, e.target.value)}>
                      {statuses.map(s => <option key={s}>{s}</option>)}
                    </select>
                    <button className="delete-btn" onClick={() => deletePost(post.id)}>Delete</button>
                  </div>
                )}
              </div>
            }
          </section>
        </section>
      </main>

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <form className="modal" onSubmit={addPost} onClick={e => e.stopPropagation()}>
            <div className="modal-heading">
              <div><h2>Create content post</h2><p>Add a post to your calendar.</p></div>
              <button type="button" className="close-btn" onClick={() => setShowForm(false)}>×</button>
            </div>

            <label>Post title</label>
            <input required placeholder="e.g. Summer campaign launch"
              value={form.title} onChange={e => setForm({...form, title: e.target.value})} />

            <label>Social media platform</label>
            <select value={form.platform} onChange={e => setForm({...form, platform: e.target.value})}>
              {platforms.map(p => <option key={p}>{p}</option>)}
            </select>

            <label>Publication date</label>
            <input required type="date" value={form.date}
              onChange={e => setForm({...form, date: e.target.value})} />

            <label>Status</label>
            <select value={form.status} onChange={e => setForm({...form, status: e.target.value})}>
              {statuses.map(s => <option key={s}>{s}</option>)}
            </select>

            <label>Caption / content</label>
            <textarea placeholder="Write your post caption..."
              value={form.caption} onChange={e => setForm({...form, caption: e.target.value})} />

            <button className="primary-btn submit-btn" type="submit">Save post</button>
          </form>
        </div>
      )}
    </div>
  );
}

export default App;
