import React, { useEffect, useState } from "react";
import "./App.css";

const API = "http://127.0.0.1:8000";

function App() {
  const [activePage, setActivePage] = useState("Overview");

  // COMPANY KNOWLEDGE
  const [knowledge, setKnowledge] = useState([]);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [question, setQuestion] = useState("");
  const [chatAnswer, setChatAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedFile, setSelectedFile] = useState("");

  // MARKETING
  const [events, setEvents] = useState([]);
  const [marketingContent, setMarketingContent] = useState([]);
  const [marketingTitle, setMarketingTitle] = useState("");
  const [marketingDate, setMarketingDate] = useState("");
  const [marketingDescription, setMarketingDescription] = useState("");
  const [marketingAudience, setMarketingAudience] = useState("");
  const [marketingPlatforms, setMarketingPlatforms] = useState([
    "Instagram",
    "Facebook",
    "LinkedIn",
  ]);
  const [marketingMessage, setMarketingMessage] = useState("");
  const [marketingLoading, setMarketingLoading] = useState(false);
  const [generatingEvent, setGeneratingEvent] = useState(null);
  const [demoPublishStatus, setDemoPublishStatus] = useState("Ready for demo");

  // SMART CALENDAR
  const [opportunities, setOpportunities] = useState([]);
  const [opportunitiesLoading, setOpportunitiesLoading] = useState(false);
  const [opportunitiesError, setOpportunitiesError] = useState("");

  // TREND INTELLIGENCE
  const [trends, setTrends] = useState([]);
  const [trendCountry, setTrendCountry] = useState("NP");
  const [trendLoading, setTrendLoading] = useState(false);
  const [trendError, setTrendError] = useState("");
  const [trendSource, setTrendSource] = useState("");

  // REGIONAL INTELLIGENCE
  const [researchCandidates, setResearchCandidates] = useState([]);
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchDiscovering, setResearchDiscovering] = useState(false);
  const [researchError, setResearchError] = useState("");
  const [researchRegion, setResearchRegion] = useState("All");
  const [researchMinScore, setResearchMinScore] = useState("0");
  const [researchMessage, setResearchMessage] = useState("");
  const [researchVerifying, setResearchVerifying] = useState(null);
  const [researchSyncing, setResearchSyncing] = useState(false);

  // LOAD COMPANY KNOWLEDGE
  async function loadKnowledge() {
    try {
      const response = await fetch(`${API}/api/knowledge/`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not load knowledge.");
      }

      setKnowledge(data.documents || []);
      setError("");
    } catch {
      setError("Cannot connect to backend. Please start FastAPI.");
    }
  }

  // LOAD MARKETING EVENTS
  async function loadMarketingEvents() {
    try {
      const response = await fetch(`${API}/api/marketing/events`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not load marketing events.");
      }

      setEvents(Array.isArray(data) ? data : data.events || []);
    } catch (err) {
      setMarketingMessage(err.message);
    }
  }

  // LOAD GENERATED MARKETING CONTENT
  async function loadMarketingContent() {
    try {
      const response = await fetch(`${API}/api/marketing/content`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not load marketing content.");
      }

      setMarketingContent(
        Array.isArray(data) ? data : data.content || data.items || []
      );
    } catch (err) {
      setMarketingMessage(err.message);
    }
  }

  // LOAD SMART CALENDAR OPPORTUNITIES
  async function loadCalendarOpportunities() {
    setOpportunitiesLoading(true);
    setOpportunitiesError("");

    try {
      const response = await fetch(
        `${API}/api/marketing/calendar/opportunities?days=365`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Could not load calendar opportunities."
        );
      }

      setOpportunities(
        Array.isArray(data.events) ? data.events : []
      );
    } catch (err) {
      setOpportunitiesError(
        err.message || "Unable to load calendar opportunities."
      );
    } finally {
      setOpportunitiesLoading(false);
    }
  }

  // LOAD REGIONAL RESEARCH CANDIDATES
  async function loadResearchCandidates() {
    setResearchLoading(true);
    setResearchError("");

    try {
      const params = new URLSearchParams();

      if (researchRegion !== "All") {
        params.set("region", researchRegion);
      }

      params.set("min_score", researchMinScore);

      const response = await fetch(
        `${API}/api/marketing/research/candidates?${params.toString()}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Could not load research candidates."
        );
      }

      setResearchCandidates(
        Array.isArray(data)
          ? data
          : data.candidates || data.results || []
      );
    } catch (err) {
      setResearchError(
        err.message || "Research loading failed."
      );
    } finally {
      setResearchLoading(false);
    }
  }

  // DISCOVER NEPAL AND ASIA RESEARCH
  async function discoverRegionalResearch() {
    setResearchDiscovering(true);
    setResearchError("");
    setResearchMessage("");

    try {
      const response = await fetch(
        `${API}/api/marketing/research/discover`,
        {
          method: "POST",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Regional discovery failed."
        );
      }

      setResearchMessage(
        `${data.message || "Research completed."} ` +
        `Articles found: ${data.articles_found ?? 0}. ` +
        `New candidates saved: ${data.new_candidates_saved ?? 0}.`
      );

      await loadResearchCandidates();
    } catch (err) {
      setResearchError(
        err.message || "Regional discovery failed."
      );
    } finally {
      setResearchDiscovering(false);
    }
  }

  // VERIFY A RESEARCH CANDIDATE
  async function verifyResearchCandidate(candidateId, form) {
    const eventDate = form.elements.event_date.value;
    const notes = form.elements.verification_notes.value.trim();

    if (!eventDate || !notes) {
      setResearchError(
        "Enter the confirmed event date and verification notes."
      );
      return;
    }

    if (!window.confirm(
      "Have you checked the original source and confirmed that this is a real upcoming event with this date?"
    )) {
      return;
    }

    setResearchVerifying(candidateId);
    setResearchError("");
    setResearchMessage("");

    try {
      const response = await fetch(
        `${API}/api/marketing/research/candidates/${candidateId}/verify`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            event_date: eventDate,
            confirmed: true,
            verification_notes: notes,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Candidate verification failed."
        );
      }

      setResearchMessage(
        data.message || "Candidate verified successfully."
      );

      form.reset();

      await loadResearchCandidates();
    } catch (err) {
      setResearchError(
        err.message || "Verification failed."
      );
    } finally {
      setResearchVerifying(null);
    }
  }

  // SYNC VERIFIED EVENTS TO SMART CALENDAR
  async function syncVerifiedEvents() {
    if (!window.confirm(
      "Import all verified upcoming regional events into Smart Calendar?"
    )) {
      return;
    }

    setResearchSyncing(true);
    setResearchError("");
    setResearchMessage("");

    try {
      const response = await fetch(
        `${API}/api/marketing/research/sync-verified-to-calendar`,
        {
          method: "POST",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Could not sync verified events."
        );
      }

      setResearchMessage(
        data.message ||
        `Calendar sync completed. Imported: ${data.imported ?? data.imported_count ?? 0}.`
      );

      await loadResearchCandidates();
      await loadCalendarOpportunities();
      await loadMarketingEvents();
    } catch (err) {
      setResearchError(
        err.message || "Calendar synchronization failed."
      );
    } finally {
      setResearchSyncing(false);
    }
  }

  // LOAD LIVE TRENDING TOPICS
  async function loadTrends() {
    setTrendLoading(true);
    setTrendError("");
    setTrends([]);

    try {
      const response = await fetch(
        `${API}/api/marketing/trends?geo=${trendCountry}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not load trends.");
      }

      setTrends(Array.isArray(data.trends) ? data.trends : []);
      setTrendSource(data.source || "Trend Research");
    } catch (err) {
      setTrendError(
        err.message || "Unable to retrieve current trends."
      );
    } finally {
      setTrendLoading(false);
    }
  }

  // USE A TREND TO PREPARE A CAMPAIGN
  function handleUseTrend(trend) {
    const today = new Date();

    const localDate = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");

    setMarketingTitle(`Trend Campaign: ${trend.title}`);
    setMarketingDate(localDate);

    setMarketingDescription(
      `Trending topic: ${trend.title}. ` +
      "Create a relevant, informative and engaging campaign for Technergy. " +
      "Research the topic and verify all claims before publishing."
    );

    setMarketingAudience("Technergy's business and creative audience");

    setMarketingMessage(
      "Trend added to the campaign form. Review the details before creating the event."
    );

    setActivePage("Marketing Studio");

    setTimeout(() => {
      document.getElementById("marketing-event-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);
  }

  // CREATE MARKETING EVENT
  async function handleCreateMarketingEvent(e) {
    e.preventDefault();

    if (!marketingTitle.trim() || !marketingDate) {
      setMarketingMessage("Please enter an event title and date.");
      return;
    }

    if (marketingPlatforms.length === 0) {
      setMarketingMessage("Please select at least one platform.");
      return;
    }

    setMarketingLoading(true);
    setMarketingMessage("");

    try {
      const response = await fetch(`${API}/api/marketing/events`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: marketingTitle,
          event_date: marketingDate,
          description: marketingDescription,
          target_audience: marketingAudience,
          platforms: marketingPlatforms,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not create event.");
      }

      setMarketingMessage("Marketing event created successfully!");

      setMarketingTitle("");
      setMarketingDate("");
      setMarketingDescription("");
      setMarketingAudience("");

      await loadMarketingEvents();
      await loadCalendarOpportunities();
    } catch (err) {
      setMarketingMessage(err.message);
    } finally {
      setMarketingLoading(false);
    }
  }

  // GENERATE DRAFTS FROM MARKETING CALENDAR EVENTS
  async function handleGenerateDrafts(eventId) {
    if (!eventId) {
      setMarketingMessage("Marketing event ID is missing.");
      return;
    }

    setGeneratingEvent(eventId);
    setMarketingMessage("");

    try {
      const response = await fetch(
        `${API}/api/marketing/events/${eventId}/generate-drafts`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || data.message || "Draft generation failed."
        );
      }

      await Promise.all([
        loadMarketingContent(),
        loadMarketingEvents(),
      ]);

      setMarketingMessage(
        data.message || "Marketing event drafts generated successfully!"
      );
    } catch (err) {
      console.error("Marketing draft generation error:", err);
      setMarketingMessage(
        `Generation failed: ${err.message}`
      );
    } finally {
      setGeneratingEvent(null);
    }
  }

  // GENERATE DRAFTS FROM SMART CALENDAR EVENTS
  async function handleGenerateCalendarDrafts(eventId) {
    if (!eventId) {
      setMarketingMessage("Calendar event ID is missing.");
      return;
    }

    setGeneratingEvent(eventId);
    setMarketingMessage(
      "Generating Smart Calendar campaign drafts..."
    );

    try {
      const response = await fetch(
        `${API}/api/marketing/calendar/events/${eventId}/generate-drafts`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || data.message ||
          "Calendar draft generation failed."
        );
      }

      await Promise.all([
        loadMarketingContent(),
        loadCalendarOpportunities(),
      ]);

      const contentIds = Array.isArray(data.content_ids)
        ? data.content_ids.join(", ")
        : "";

      setMarketingMessage(
        `${data.message || "Calendar drafts generated successfully!"}` +
        (contentIds ? ` Content IDs: ${contentIds}` : "")
      );
    } catch (err) {
      console.error("Smart Calendar generation error:", err);
      setMarketingMessage(
        `Generation failed: ${err.message}`
      );
    } finally {
      setGeneratingEvent(null);
    }
  }

  // SEARCH COMPANY KNOWLEDGE
  async function handleSearch(e) {
    e.preventDefault();

    const searchTerm = search.trim();

    if (!searchTerm) {
      setResults([]);
      setHasSearched(false);
      setError("Please enter a keyword to search.");
      return;
    }

    setActivePage("Search");
    setLoading(true);
    setError("");
    setResults([]);
    setHasSearched(false);

    try {
      const response = await fetch(
        `${API}/api/search/?q=${encodeURIComponent(searchTerm)}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Search failed.");
      }

      setResults(Array.isArray(data.results) ? data.results : []);
      setHasSearched(true);
    } catch (err) {
      setError(err.message || "Search failed. Check your backend.");
    } finally {
      setLoading(false);
    }
  }

  // COMPANY KNOWLEDGE CHAT
  async function handleChat(e) {
    e.preventDefault();

    const userQuestion = question.trim();

    if (!userQuestion) return;

    setLoading(true);
    setError("");
    setChatAnswer("");
    setResults([]);

    try {
      const response = await fetch(`${API}/api/chat/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: userQuestion,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Chat request failed.");
      }

      setChatAnswer(data.answer || "No answer available.");
      setResults(Array.isArray(data.sources) ? data.sources : []);
    } catch (err) {
      setChatAnswer(
        err.message || "Unable to connect to the company brain."
      );
    } finally {
      setLoading(false);
    }
  }

  // DOCUMENT UPLOAD
  async function handleUpload(e) {
    const file = e.target.files?.[0];

    if (!file) return;

    setSelectedFile(file.name);
    setChatAnswer("");
    setError("");

    if (file.size > 15 * 1024 * 1024) {
      setChatAnswer("File is too large. Maximum file size is 15 MB.");
      e.target.value = "";
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    setLoading(true);

    try {
      const response = await fetch(`${API}/api/documents/upload`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Upload failed.");
      }

      setChatAnswer(
        `${data.message || "Document uploaded successfully."}\n\n` +
        `File: ${data.original_filename}\n` +
        `Text extracted: ${data.extracted_text?.length || 0} characters\n` +
        `Knowledge ID: ${data.knowledge_id}`
      );

      setActivePage("Documents");
      await loadKnowledge();
    } catch (err) {
      setChatAnswer(err.message || "Document upload failed.");
      setActivePage("Documents");
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  }

  // DEMO PUBLISHING SIMULATION
  function simulatePublishing() {
    setDemoPublishStatus("Demo publishing completed successfully");
  }

  const menu = [
    { name: "Overview", icon: "◉" },
    { name: "Knowledge", icon: "▤" },
    { name: "Documents", icon: "▧" },
    { name: "Search", icon: "⌕" },
    { name: "AI Chat", icon: "✧" },
    { name: "Marketing Studio", icon: "✦" },
    { name: "Regional Intelligence", icon: "◎" },
  ];

  useEffect(() => {
    loadKnowledge();
    loadMarketingEvents();
    loadMarketingContent();
    loadCalendarOpportunities();
    loadResearchCandidates();
  }, []);

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">N</div>
          <div>
            <h2>NEXORA</h2>
            <span>TECHNERGY INTELLIGENCE</span>
          </div>
        </div>

        <p className="nav-label">WORKSPACE</p>

        <nav>
          {menu.map((item) => (
            <button
              key={item.name}
              className={
                activePage === item.name
                  ? "nav-item active"
                  : "nav-item"
              }
              onClick={() => {
                setActivePage(item.name);
                setError("");

                if (item.name === "Regional Intelligence") {
                  loadResearchCandidates();
                }

                if (item.name === "Marketing Studio") {
                  loadCalendarOpportunities();
                }
              }}
            >
              <span>{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="status-dot" />
          <span>Company Brain Workspace</span>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <span className="breadcrumb">TECHNERGY / WORKSPACE</span>
            <h1>{activePage}</h1>
          </div>

          <div className="top-status">◉ LOCAL WORKSPACE</div>
        </header>

        {error && <div className="error">{error}</div>}

        {/* OVERVIEW */}
        {activePage === "Overview" && (
          <section>
            <div className="welcome">
              <span className="eyebrow">YOUR COMPANY KNOWLEDGE HUB</span>
              <h2>Welcome to Nexora.</h2>
              <p>
                One workspace for your company's knowledge,
                documents and information.
              </p>

              <button onClick={() => setActivePage("Knowledge")}>
                Explore Knowledge →
              </button>
            </div>

            <div className="stats">
              <div className="stat-card">
                <span>KNOWLEDGE RECORDS</span>
                <h2>{knowledge.length}</h2>
                <p>Stored database entries</p>
              </div>

              <div className="stat-card">
                <span>WORKSPACE</span>
                <h2>Active</h2>
                <p>Local company environment</p>
              </div>

              <div className="stat-card">
                <span>INTELLIGENCE</span>
                <h2>Basic</h2>
                <p>Keyword-based retrieval</p>
              </div>
            </div>

            <div className="section-heading">
              <div>
                <span className="eyebrow">YOUR WORKSPACE</span>
                <h2>Quick access</h2>
              </div>
            </div>

            <div className="quick-grid">
              {menu.slice(1).map((item) => (
                <button
                  className="quick-card"
                  key={item.name}
                  onClick={() => setActivePage(item.name)}
                >
                  <span>{item.icon}</span>
                  <h3>{item.name}</h3>
                  <p>Open {item.name.toLowerCase()} workspace</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* KNOWLEDGE */}
        {activePage === "Knowledge" && (
          <section className="content-card">
            <div className="section-heading">
              <div>
                <span className="eyebrow">COMPANY DATABASE</span>
                <h2>Knowledge Library</h2>
              </div>

              <button className="secondary" onClick={loadKnowledge}>
                Refresh
              </button>
            </div>

            {knowledge.length === 0 ? (
              <p>No knowledge records found yet.</p>
            ) : (
              knowledge.map((item) => (
                <article className="knowledge-item" key={item.id}>
                  <div>
                    <span className="category">{item.category}</span>
                    <h3>{item.title}</h3>
                    <MarkdownContent content={item.content} />

                    {item.source_url && (
                      <a
                        href={item.source_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View source →
                      </a>
                    )}
                  </div>
                </article>
              ))
            )}
          </section>
        )}

        {/* DOCUMENTS */}
        {activePage === "Documents" && (
          <section className="content-card">
            <span className="eyebrow">DOCUMENT MANAGEMENT</span>
            <h2>Upload company documents</h2>
            <p>Upload PDF, DOCX, TXT or Markdown files.</p>

            <label className="upload-area">
              <span className="upload-icon">↑</span>
              <strong>Choose a document</strong>
              <span>Maximum file size: 15 MB</span>

              <input
                type="file"
                accept=".pdf,.docx,.txt,.md"
                onChange={handleUpload}
                disabled={loading}
              />

              <span className="selected-file">
                {selectedFile
                  ? `Selected file: ${selectedFile}`
                  : "No file selected"}
              </span>
            </label>

            {loading && <p>Uploading document...</p>}

            {chatAnswer && (
              <div className="answer">
                <MarkdownContent content={chatAnswer} />
              </div>
            )}

            <p className="notice">
              Uploaded documents are automatically saved to
              your searchable company knowledge library.
            </p>
          </section>
        )}

        {/* SEARCH */}
        {activePage === "Search" && (
          <section className="content-card">
            <span className="eyebrow">KNOWLEDGE DISCOVERY</span>
            <h2>Search your company brain</h2>

            <form className="search-form" onSubmit={handleSearch}>
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setResults([]);
                  setHasSearched(false);
                  setError("");
                }}
                placeholder="Search company information..."
              />

              <button type="submit" disabled={loading}>
                {loading ? "Searching..." : "Search"}
              </button>
            </form>

            {loading && <p>Searching company knowledge...</p>}

            {!loading && (
              <ResultList results={results} hasSearched={hasSearched} />
            )}
          </section>
        )}

        {/* AI CHAT */}
        {activePage === "AI Chat" && (
          <section className="content-card">
            <span className="eyebrow">COMPANY KNOWLEDGE ASSISTANT</span>
            <h2>Ask your company brain</h2>

            <p>
              Ask questions about information stored in your
              company database.
            </p>

            <form className="search-form" onSubmit={handleChat}>
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask something about Technergy..."
              />

              <button type="submit" disabled={loading}>
                {loading ? "Thinking..." : "Ask"}
              </button>
            </form>

            {loading && <p>Searching company knowledge...</p>}

            {chatAnswer && (
              <div className="answer">
                <MarkdownContent content={chatAnswer} />
              </div>
            )}

            <ResultList results={results} hasSearched={false} />

            <p className="notice">
              Current version uses keyword-based retrieval,
              not a generative AI model.
            </p>
          </section>
        )}

        {/* MARKETING STUDIO */}
        {activePage === "Marketing Studio" && (
          <section className="content-card">
            <span className="eyebrow">MARKETING AUTOMATION WORKSPACE</span>

            <h2>Marketing Studio</h2>

            <p>
              Research trends, discover campaign opportunities,
              plan campaigns and organize content for Instagram,
              Facebook and LinkedIn.
            </p>

            {/* TREND INTELLIGENCE */}
            <div className="media-preview">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">LIVE TREND RESEARCH</span>
                  <h2>Trend Intelligence</h2>
                  <p>
                    Discover current topics and choose relevant
                    ones for Technergy campaigns.
                  </p>
                </div>
              </div>

              <div className="platform-preview">
                <label>
                  Trend country:{" "}
                  <select
                    value={trendCountry}
                    onChange={(e) => setTrendCountry(e.target.value)}
                  >
                    <option value="NP">Nepal</option>
                    <option value="IN">India</option>
                    <option value="US">United States</option>
                  </select>
                </label>

                <button
                  type="button"
                  onClick={loadTrends}
                  disabled={trendLoading}
                >
                  {trendLoading ? "Researching..." : "↻ Find Current Trends"}
                </button>
              </div>

              {trendError && <p className="error">{trendError}</p>}

              {trends.length > 0 && (
                <>
                  <p className="notice">
                    Source: {trendSource} · {trends.length} trend results.
                    Review relevance and verify information before publishing.
                  </p>

                  {trends.map((trend) => (
                    <article
                      className="knowledge-item"
                      key={`${trend.rank}-${trend.title}`}
                    >
                      <span className="category">TREND #{trend.rank}</span>
                      <h3>{trend.title}</h3>

                      <p>
                        <strong>Approximate traffic:</strong>{" "}
                        {trend.approx_traffic || "Not available"}
                      </p>

                      {trend.published && (
                        <p>
                          <strong>Published:</strong> {trend.published}
                        </p>
                      )}

                      {trend.news?.length > 0 && (
                        <div>
                          <strong>Related news:</strong>

                          {trend.news.map((news, index) => (
                            <p key={index}>
                              {news.url ? (
                                <a
                                  href={news.url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {news.title || "Read related article"}
                                </a>
                              ) : (
                                news.title || "Related article"
                              )}

                              {news.source && ` · ${news.source}`}
                            </p>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => handleUseTrend(trend)}
                      >
                        ✦ Use This Trend for a Campaign
                      </button>
                    </article>
                  ))}
                </>
              )}

              {trends.length === 0 &&
                !trendLoading &&
                !trendError && (
                  <p className="notice">
                    Select a country and click Find Current Trends
                    to retrieve live topics.
                  </p>
                )}
            </div>

            {/* SMART CALENDAR */}
            <div className="media-preview">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">AUTOMATED EVENT DISCOVERY</span>
                  <h2>Smart Calendar Intelligence</h2>
                  <p>
                    Discover upcoming events and identify opportunities
                    for Technergy campaigns.
                  </p>
                </div>

                <button
                  type="button"
                  className="secondary"
                  onClick={loadCalendarOpportunities}
                  disabled={opportunitiesLoading}
                >
                  {opportunitiesLoading ? "Loading..." : "↻ Refresh Calendar"}
                </button>
              </div>

              {opportunitiesError && (
                <p className="error">{opportunitiesError}</p>
              )}

              {opportunitiesLoading && (
                <p>Checking upcoming calendar opportunities...</p>
              )}

              {!opportunitiesLoading && opportunities.length === 0 && (
                <p className="notice">
                  No upcoming opportunities found.
                </p>
              )}

              {!opportunitiesLoading && opportunities.length > 0 && (
                <>
                  <p className="notice">
                    {opportunities.length} upcoming opportunities found.
                    Verify event sources before approval.
                  </p>

                  {opportunities.map((event) => (
                    <article className="knowledge-item" key={event.id}>
                      <span className="category">
                        {event.discovery_type || "Event"}
                      </span>

                      <h3>{event.title}</h3>

                      <p>
                        <strong>Event date:</strong> {event.event_date}
                      </p>

                      <p>{event.description}</p>

                      <p>
                        <strong>Relevance score:</strong>{" "}
                        {event.relevance_score ?? "Not scored"}
                      </p>

                      <p>
                        <strong>Verification:</strong>{" "}
                        {event.verification_status || "Not checked"}
                      </p>

                      {event.source_name && (
                        <p>
                          <strong>Source:</strong> {event.source_name}
                        </p>
                      )}

                      <p>
                        <strong>Campaign drafts:</strong>{" "}
                        {event.campaign_generated
                          ? "Already generated"
                          : "Not generated"}
                      </p>

                      {/* FIXED: SMART CALENDAR USES ITS OWN ENDPOINT */}
                      <button
                        type="button"
                        onClick={() => handleGenerateCalendarDrafts(event.id)}
                        disabled={generatingEvent === event.id}
                      >
                        {generatingEvent === event.id
                          ? "Generating..."
                          : "✦ Generate Campaign Drafts"}
                      </button>

                      {event.verification_notes && (
                        <p className="notice">
                          {event.verification_notes}
                        </p>
                      )}
                    </article>
                  ))}
                </>
              )}
            </div>

            {/* CAMPAIGN IMAGE AND VIDEO PREVIEW */}
            <div className="media-preview">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">CAMPAIGN CREATIVE</span>
                  <h2>Technergy Campaign Preview</h2>
                </div>
                <span className="category">DEMO MODE</span>
              </div>

              <div className="media-grid">
                <div className="media-panel">
                  <h3>Campaign Image</h3>

                  <img
                    src="/demo-assets/campaign-image.svg"
                    alt="Technergy campaign artwork"
                  />

                  <p>Local campaign image preview</p>
                </div>

                <div className="media-panel">
                  <h3>20-Second Campaign Video</h3>

                  <video
                    controls
                    preload="metadata"
                    src="/demo-assets/technergy-demo-video.webm"
                  >
                    Your browser does not support video playback.
                  </video>

                  <p>Locally created animated sample video</p>
                </div>
              </div>

              {/* SOCIAL PUBLISHING DEMO */}
              <div className="demo-publishing">
                <span className="eyebrow">SOCIAL MEDIA WORKFLOW</span>
                <h3>Publishing Simulation</h3>

                <div className="platform-preview">
                  <span>Instagram</span>
                  <span>Facebook</span>
                  <span>LinkedIn</span>
                </div>

                <p>
                  Status: <strong>{demoPublishStatus}</strong>
                </p>

                <button type="button" onClick={simulatePublishing}>
                  Simulate Publishing
                </button>

                <p className="notice">
                  Demo only. This button simulates the publishing
                  workflow and does not post to real social media accounts.
                </p>
              </div>
            </div>

            {/* CREATE CAMPAIGN */}
            <div className="section-heading">
              <h2>Create a marketing event</h2>
            </div>

            <form
              id="marketing-event-form"
              className="marketing-form"
              onSubmit={handleCreateMarketingEvent}
            >
              <input
                value={marketingTitle}
                onChange={(e) => setMarketingTitle(e.target.value)}
                placeholder="Event or campaign name"
                required
              />

              <input
                type="date"
                value={marketingDate}
                onChange={(e) => setMarketingDate(e.target.value)}
                required
              />

              <textarea
                value={marketingDescription}
                onChange={(e) => setMarketingDescription(e.target.value)}
                placeholder="Describe the event or campaign..."
              />

              <input
                value={marketingAudience}
                onChange={(e) => setMarketingAudience(e.target.value)}
                placeholder="Target audience"
              />

              <p><strong>Publishing platforms</strong></p>

              {["Instagram", "Facebook", "LinkedIn"].map((platform) => (
                <label key={platform} className="platform-option">
                  <input
                    type="checkbox"
                    checked={marketingPlatforms.includes(platform)}
                    onChange={(e) => {
                      setMarketingPlatforms((current) =>
                        e.target.checked
                          ? [...current, platform]
                          : current.filter((item) => item !== platform)
                      );
                    }}
                  />
                  {platform}
                </label>
              ))}

              <button type="submit" disabled={marketingLoading}>
                {marketingLoading ? "Creating..." : "Create Event"}
              </button>
            </form>

            {marketingMessage && (
              <p className="notice">{marketingMessage}</p>
            )}

            {/* MARKETING CALENDAR */}
            <div className="section-heading">
              <h2>Marketing Calendar</h2>

              <button
                type="button"
                className="secondary"
                onClick={loadMarketingEvents}
              >
                Refresh
              </button>
            </div>

            {events.length === 0 ? (
              <p>No marketing events yet. Create your first event above.</p>
            ) : (
              events.map((event) => (
                <article className="knowledge-item" key={event.id}>
                  <span className="category">
                    {event.status || "planned"}
                  </span>

                  <h3>{event.title}</h3>

                  <p><strong>Date:</strong> {event.event_date}</p>
                  <p>{event.description}</p>

                  <p>
                    <strong>Audience:</strong> {event.target_audience}
                  </p>

                  <button
                    type="button"
                    onClick={() => handleGenerateDrafts(event.id)}
                    disabled={generatingEvent === event.id}
                  >
                    {generatingEvent === event.id
                      ? "Generating..."
                      : "✦ Generate Drafts"}
                  </button>

                  {marketingContent
                    .filter(
                      (item) => Number(item.event_id) === Number(event.id)
                    )
                    .map((item) => (
                      <div className="content-card" key={item.id}>
                        <span className="category">
                          {item.platform} · {item.content_type || "Post"} · {item.status || "draft"}
                        </span>

                        <h3>{item.platform} Content Draft</h3>

                        <p><strong>Caption</strong></p>
                        <p>{item.caption}</p>

                        <p><strong>Hashtags</strong></p>
                        <p>{item.hashtags}</p>

                        <p><strong>Image Prompt</strong></p>
                        <p>{item.image_prompt}</p>

                        <p><strong>Video Prompt</strong></p>
                        <p>{item.video_prompt}</p>

                        <p>
                          <strong>Requested video duration:</strong>{" "}
                          {item.video_duration || 20} seconds
                        </p>

                        <p className="notice">
                          These are template-based text drafts.
                          Actual AI image/video generation and real
                          social publishing are not connected yet.
                        </p>
                      </div>
                    ))}
                </article>
              ))
            )}
          </section>
        )}

        {/* REGIONAL INTELLIGENCE */}
        {activePage === "Regional Intelligence" && (
          <section className="content-card">
            <span className="eyebrow">NEPAL · SOUTH ASIA · ASIA</span>

            <h2>Regional Intelligence</h2>

            <p>
              Discover regional news and opportunities relevant to
              Technergy's business, technology, marketing and creative services.
            </p>

            {/* REGIONAL DISCOVERY */}
            <div className="media-preview">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">AUTOMATED RESEARCH</span>
                  <h2>Regional Discovery</h2>
                  <p>
                    Search for new opportunities across Nepal,
                    South Asia and Asia.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={discoverRegionalResearch}
                  disabled={researchDiscovering}
                >
                  {researchDiscovering
                    ? "Discovering..."
                    : "↻ Discover Nepal & Asia"}
                </button>
              </div>

              {researchMessage && (
                <p className="notice">{researchMessage}</p>
              )}

              {researchError && (
                <p className="error">{researchError}</p>
              )}
            </div>

            {/* VERIFIED EVENT SYNC */}
            <div className="media-preview">
              <span className="eyebrow">HUMAN-APPROVED CALENDAR IMPORT</span>
              <h2>Verified Event Synchronization</h2>

              <p>
                Only candidates manually verified with an event date
                and verification notes can be imported into Smart Calendar.
              </p>

              <button
                type="button"
                onClick={syncVerifiedEvents}
                disabled={researchSyncing}
              >
                {researchSyncing
                  ? "Syncing..."
                  : "↻ Sync Verified Events to Smart Calendar"}
              </button>
            </div>

            {/* RESEARCH DATABASE */}
            <div className="section-heading">
              <div>
                <span className="eyebrow">RESEARCH DATABASE</span>
                <h2>Discovered Candidates</h2>
              </div>

              <button
                type="button"
                className="secondary"
                onClick={loadResearchCandidates}
                disabled={researchLoading}
              >
                {researchLoading ? "Loading..." : "Refresh"}
              </button>
            </div>

            <div className="platform-preview">
              <label>
                Region:{" "}
                <select
                  value={researchRegion}
                  onChange={(e) => setResearchRegion(e.target.value)}
                >
                  <option value="All">All regions</option>
                  <option value="Nepal">Nepal</option>
                  <option value="South Asia">South Asia</option>
                  <option value="Asia">Asia</option>
                </select>
              </label>

              <label>
                Minimum relevance:{" "}
                <select
                  value={researchMinScore}
                  onChange={(e) => setResearchMinScore(e.target.value)}
                >
                  <option value="0">All scores</option>
                  <option value="2">2+</option>
                  <option value="3">3+</option>
                  <option value="4">4+</option>
                </select>
              </label>

              <button
                type="button"
                onClick={loadResearchCandidates}
                disabled={researchLoading}
              >
                Apply Filters
              </button>
            </div>

            <p className="notice">
              {researchCandidates.length} candidates currently displayed.
              News articles are research candidates, not confirmed events.
              Check the original source and confirm an actual event date
              before verification.
            </p>

            {researchLoading && <p>Loading research candidates...</p>}

            {!researchLoading && researchCandidates.length === 0 && (
              <p>No candidates found for these filters.</p>
            )}

            {!researchLoading &&
              researchCandidates.map((candidate) => (
                <article className="knowledge-item" key={candidate.id}>
                  <span className="category">
                    {candidate.region || "Regional research"}
                  </span>

                  <h3>{candidate.title}</h3>

                  <p>{candidate.description}</p>

                  <p>
                    <strong>Relevance score:</strong>{" "}
                    {candidate.relevance_score ?? "Not scored"}
                  </p>

                  {candidate.relevance_categories && (
                    <p>
                      <strong>Categories:</strong>{" "}
                      {Array.isArray(candidate.relevance_categories)
                        ? candidate.relevance_categories.join(", ")
                        : candidate.relevance_categories}
                    </p>
                  )}

                  {candidate.published_at && (
                    <p>
                      <strong>Article published:</strong>{" "}
                      {candidate.published_at}
                    </p>
                  )}

                  <p>
                    <strong>Review status:</strong>{" "}
                    {candidate.review_status || "Pending review"}
                  </p>

                  {candidate.event_verified === 1 && candidate.event_date && (
                    <p>
                      <strong>Verified event date:</strong>{" "}
                      {candidate.event_date}
                    </p>
                  )}

                  {candidate.source_name && (
                    <p>
                      <strong>Source:</strong> {candidate.source_name}
                    </p>
                  )}

                  {candidate.source_url && (
                    <p>
                      <a
                        href={candidate.source_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Read original source →
                      </a>
                    </p>
                  )}

                  <div className="verification-panel">
                    <h4>Manually verify this candidate</h4>

                    {candidate.event_verified === 1 ? (
                      <p className="notice">
                        This candidate is marked as verified.
                        Event date: {candidate.event_date}
                      </p>
                    ) : (
                      <>
                        <p>
                          Use this form only if the original source
                          confirms a real upcoming event and its date.
                          The article publication date is not the event date.
                        </p>

                        <form
                          className="marketing-form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            verifyResearchCandidate(candidate.id, e.currentTarget);
                          }}
                        >
                          <label>
                            Confirmed event date
                            <input
                              type="date"
                              name="event_date"
                              required
                            />
                          </label>

                          <label>
                            Verification notes
                            <textarea
                              name="verification_notes"
                              placeholder="Explain what you checked and how the event date was confirmed."
                              required
                              maxLength={2000}
                            />
                          </label>

                          <button
                            type="submit"
                            disabled={researchVerifying === candidate.id}
                          >
                            {researchVerifying === candidate.id
                              ? "Verifying..."
                              : "✓ Verify Candidate"}
                          </button>
                        </form>
                      </>
                    )}
                  </div>
                </article>
              ))}
          </section>
        )}

        <footer>
          NEXORA · TECHNERGY COMPANY BRAIN · LOCAL VERSION
        </footer>
      </main>
    </div>
  );
}

// SEARCH AND CHAT RESULTS
function ResultList({ results, hasSearched }) {
  if (!results || results.length === 0) {
    if (hasSearched) {
      return (
        <p className="notice">
          No matching information found. Try another keyword.
        </p>
      );
    }

    return null;
  }

  return (
    <div className="results">
      <h3>Sources ({results.length})</h3>

      {results.map((item, index) => (
        <article className="knowledge-item" key={item.id ?? index}>
          <span className="category">
            {item.category || "Company Information"}
          </span>

          <h3>{item.title || "Untitled document"}</h3>

          {item.content && (
            <MarkdownContent content={item.content} />
          )}

          {item.source_url && (
            <a
              href={item.source_url}
              target="_blank"
              rel="noreferrer"
            >
              View source →
            </a>
          )}
        </article>
      ))}
    </div>
  );
}

// MARKDOWN DOCUMENT FORMATTER
function MarkdownContent({ content }) {
  if (!content) return null;

  function renderInline(text) {
    const pattern =
      /(\*\*.*?\*\*|\[.*?\]\(https?:\/\/.*?\)|https?:\/\/[^\s]+)/g;

    return text.split(pattern).map((part, index) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={index}>
            {part.slice(2, -2)}
          </strong>
        );
      }

      const markdownLink = part.match(
        /^\[(.*?)\]\((https?:\/\/.*?)\)$/
      );

      if (markdownLink) {
        return (
          <a
            key={index}
            href={markdownLink[2]}
            target="_blank"
            rel="noreferrer"
          >
            {markdownLink[1]}
          </a>
        );
      }

      if (/^https?:\/\//.test(part)) {
        return (
          <a
            key={index}
            href={part}
            target="_blank"
            rel="noreferrer"
          >
            {part}
          </a>
        );
      }

      return part;
    });
  }

  const lines = content.split(/\r?\n/);
  const elements = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index].trim();

    if (!line) {
      index++;
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);

    if (heading) {
      const level = heading[1].length;

      elements.push(
        React.createElement(
          `h${level}`,
          {
            key: `heading-${index}`,
            className: "markdown-heading",
          },
          renderInline(heading[2])
        )
      );

      index++;
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items = [];

      while (
        index < lines.length &&
        /^[-*]\s+/.test(lines[index].trim())
      ) {
        items.push(
          lines[index].trim().replace(/^[-*]\s+/, "")
        );
        index++;
      }

      elements.push(
        <ul key={`ul-${index}`} className="markdown-list">
          {items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>
      );

      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items = [];

      while (
        index < lines.length &&
        /^\d+\.\s+/.test(lines[index].trim())
      ) {
        items.push(
          lines[index].trim().replace(/^\d+\.\s+/, "")
        );
        index++;
      }

      elements.push(
        <ol key={`ol-${index}`} className="markdown-list">
          {items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ol>
      );

      continue;
    }

    const paragraph = [];

    while (
      index < lines.length &&
      lines[index].trim() &&
      !/^#{1,6}\s+/.test(lines[index].trim()) &&
      !/^[-*]\s+/.test(lines[index].trim()) &&
      !/^\d+\.\s+/.test(lines[index].trim())
    ) {
      paragraph.push(lines[index].trim());
      index++;
    }

    elements.push(
      <p key={`p-${index}`} className="markdown-paragraph">
        {renderInline(paragraph.join(" "))}
      </p>
    );
  }

  return (
    <div className="markdown-content">
      {elements}
    </div>
  );
}

export default App;