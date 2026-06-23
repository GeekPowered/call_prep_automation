"use client";

import { useEffect, useRef, useState, useCallback } from "react";

const RAILWAY_URL = process.env.NEXT_PUBLIC_RAILWAY_URL ?? "";

// ── Types ──────────────────────────────────────────────────────────────────

interface Client {
  name: string;
  has_brief: boolean;
  has_data: boolean;
  brief_mtime: string | null;
  data_mtime: string | null;
  running?: boolean;
}

interface PanelState {
  client: string;
  tab: "run" | "brief";
  log: string;
  running: boolean;
  brief: string | null;
  briefMeta: string | null;
  error: string | null;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function api(path: string) {
  return `${RAILWAY_URL}${path}`;
}

// ── Main page ──────────────────────────────────────────────────────────────

export default function Home() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [panel, setPanel] = useState<PanelState | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const esRef = useRef<EventSource | null>(null);

  // Fetch client list
  const loadClients = useCallback(async () => {
    try {
      const res = await fetch(api("/api/clients"));
      const data: Client[] = await res.json();
      setClients(data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClients();
    const interval = setInterval(loadClients, 30_000);
    return () => clearInterval(interval);
  }, [loadClients]);

  // Auto-scroll log
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [panel?.log]);

  // Open panel for a client — fetch existing brief first
  const openPanel = useCallback(async (client: Client) => {
    setPanel({
      client: client.name,
      tab: client.has_brief ? "brief" : "run",
      log: "",
      running: false,
      brief: null,
      briefMeta: null,
      error: null,
    });

    if (client.has_brief) {
      try {
        const res = await fetch(api(`/api/brief/${encodeURIComponent(client.name)}`));
        const data = await res.json();
        if (data.text) {
          setPanel((p) => p ? { ...p, brief: data.text, briefMeta: data.generated } : p);
        }
      } catch {
        // brief fetch failed — panel still opens
      }
    }
  }, []);

  const closePanel = useCallback(() => {
    esRef.current?.close();
    esRef.current = null;
    setPanel(null);
    loadClients();
  }, [loadClients]);

  // Run pipeline via SSE
  const runPipeline = useCallback((clientName: string) => {
    esRef.current?.close();
    setPanel((p) => p ? { ...p, running: true, log: "", error: null, tab: "run" } : p);

    const es = new EventSource(api(`/api/generate/${encodeURIComponent(clientName)}`));
    esRef.current = es;

    es.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.text) {
        setPanel((p) => p ? { ...p, log: (p.log || "") + data.text } : p);
      }
      if (data.done) {
        es.close();
        esRef.current = null;
        if (data.brief) {
          setPanel((p) =>
            p ? { ...p, running: false, brief: data.brief, briefMeta: data.generated, tab: "brief" } : p
          );
        } else if (data.error) {
          setPanel((p) => p ? { ...p, running: false, error: data.error } : p);
        } else {
          setPanel((p) => p ? { ...p, running: false } : p);
        }
        loadClients();
      }
    };

    es.onerror = () => {
      es.close();
      esRef.current = null;
      setPanel((p) => p ? { ...p, running: false, error: "Connection lost. Pipeline may still be running." } : p);
    };
  }, [loadClients]);

  const filtered = clients.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      <header className="header">
        <div>
          <h1>GPS Call Prep</h1>
          <div className="header-sub">Geek Powered Studios — {clients.length} clients</div>
        </div>
        <div className="header-actions">
          <input
            className="search-input"
            placeholder="Search clients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </header>

      <main className="main">
        {loading ? (
          <div className="grid">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="card">
                <div className="skeleton" style={{ width: "60%", marginBottom: 8 }} />
                <div className="skeleton" style={{ width: "40%", height: 10 }} />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty">No clients found.</div>
        ) : (
          <div className="grid">
            {filtered.map((c) => (
              <ClientCard
                key={c.name}
                client={c}
                onOpen={() => openPanel(c)}
                onPull={() => {
                  openPanel(c).then(() => runPipeline(c.name));
                }}
              />
            ))}
          </div>
        )}
      </main>

      {panel && (
        <div className="overlay" onClick={(e) => e.target === e.currentTarget && closePanel()}>
          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="panel-title">{panel.client}</div>
                {panel.running && (
                  <div style={{ fontSize: 11, color: "var(--gold)", marginTop: 2 }}>
                    <span className="running-dot" />
                    Running pipeline…
                  </div>
                )}
              </div>
              <button className="panel-close" onClick={closePanel}>×</button>
            </div>

            <div className="tabs">
              <button
                className={`tab ${panel.tab === "run" ? "active" : ""}`}
                onClick={() => setPanel((p) => p ? { ...p, tab: "run" } : p)}
              >
                Pipeline Log
              </button>
              <button
                className={`tab ${panel.tab === "brief" ? "active" : ""}`}
                onClick={() => setPanel((p) => p ? { ...p, tab: "brief" } : p)}
                disabled={!panel.brief}
              >
                Brief {panel.brief ? "" : "(none)"}
              </button>
            </div>

            {panel.tab === "run" && (
              <>
                <div className="log-pane" ref={logRef}>
                  {panel.log || (panel.running ? "Starting…" : "Click Pull to generate a brief.")}
                </div>
                {panel.error && (
                  <div style={{ margin: "0 16px 12px", color: "var(--error)", fontSize: 12 }}>
                    {panel.error}
                  </div>
                )}
                <div style={{ padding: "0 16px 16px", flexShrink: 0 }}>
                  <button
                    className="btn btn-primary"
                    style={{ width: "100%" }}
                    disabled={panel.running}
                    onClick={() => runPipeline(panel.client)}
                  >
                    {panel.running ? "Running…" : "Pull Now"}
                  </button>
                </div>
              </>
            )}

            {panel.tab === "brief" && panel.brief && (
              <div className="brief-area">
                {panel.briefMeta && (
                  <div className="brief-meta">Generated: {panel.briefMeta}</div>
                )}
                <div className="brief-text">{panel.brief}</div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// ── Client card ───────────────────────────────────────────────────────────

function ClientCard({
  client,
  onOpen,
  onPull,
}: {
  client: Client;
  onOpen: () => void;
  onPull: () => void;
}) {
  return (
    <div className="card">
      <div className="card-header">
        <div className="card-name">{client.name}</div>
        <span className={`badge ${client.has_brief ? "badge-fresh" : "badge-none"}`}>
          {client.has_brief ? "BRIEF READY" : "NO BRIEF"}
        </span>
      </div>

      <div className="card-meta">
        {client.brief_mtime && <span>Brief: {client.brief_mtime}</span>}
        {client.data_mtime && <span>Data: {client.data_mtime}</span>}
        {!client.brief_mtime && !client.data_mtime && <span>No data yet</span>}
      </div>

      <div className="card-actions">
        <button className="btn btn-primary" onClick={onPull}>
          Pull
        </button>
        {client.has_brief && (
          <button className="btn btn-secondary" onClick={onOpen}>
            View Brief
          </button>
        )}
      </div>
    </div>
  );
}
