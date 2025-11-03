"use client";

import { useEffect, useMemo, useState } from "react";

type Track = {
  id: number;
  title?: string;
  bpm?: number;
  user?: { username?: string };
  permalink_url?: string;
};

export default function HomePage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [q, setQ] = useState("");
  const [bpmFrom, setBpmFrom] = useState("120");
  const [bpmTo, setBpmTo] = useState("125");
  const [loading, setLoading] = useState(false);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [title, setTitle] = useState("My BPM Playlist");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    // Check auth on mount
    fetch("/api/me")
      .then((r) => setAuthed(r.ok))
      .catch(() => setAuthed(false));
  }, []);

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedCount = useMemo(() => selected.size, [selected]);

  const onSearch = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (bpmFrom) params.set("bpmFrom", bpmFrom);
      if (bpmTo) params.set("bpmTo", bpmTo);
      const r = await fetch("/api/search?" + params.toString());
      if (!r.ok) throw new Error(await r.text());
      const data = await r.json();
      const col = data.collection || data || [];
      setTracks(col);
    } catch (e) {
      setMessage("Search failed");
    } finally {
      setLoading(false);
    }
  };

  const onCreate = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const body = {
        title,
        trackIds: Array.from(selected),
      };
      const r = await fetch("/api/playlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(await r.text());
      const data = await r.json();
      const url = data.permalink_url || "#";
      setMessage(`Created! Open: ${url}`);
    } catch (e) {
      setMessage("Create failed");
    } finally {
      setLoading(false);
    }
  };

  if (authed === false) {
    return (
      <div>
        <p>Sign in to search by BPM and make playlists.</p>
        <a href="/login">Connect with SoundCloud</a>
      </div>
    );
  }

  return (
    <div>
      <section style={cardStyle}>
        <div style={rowStyle}>
          <div>
            <label>BPM from</label>
            <input
              type="number"
              value={bpmFrom}
              onChange={(e) => setBpmFrom(e.target.value)}
            />
          </div>
          <div>
            <label>BPM to</label>
            <input
              type="number"
              value={bpmTo}
              onChange={(e) => setBpmTo(e.target.value)}
            />
          </div>
          <div>
            <label>Keyword</label>
            <input
              className="wide"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div>
            <label style={{ visibility: "hidden" }}>Search</label>
            <button onClick={onSearch} disabled={loading}>
              Search
            </button>
          </div>
        </div>
        {message && <div>{message}</div>}
        {loading ? (
          <p>Loading…</p>
        ) : (
          <ul
            style={{
              listStyle: "none",
              paddingLeft: 0,
              maxHeight: "50vh",
              overflow: "auto",
            }}
          >
            {tracks.map((t) => (
              <li
                key={t.id}
                style={{
                  padding: "0.5rem 0",
                  borderBottom: "1px solid #eee",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                }}
              >
                <input
                  type="checkbox"
                  checked={selected.has(t.id)}
                  onChange={() => toggle(t.id)}
                />
                <span>{t.title || "Untitled"}</span>
                <span style={{ color: "#666" }}>
                  by {t.user?.username || "Unknown"}
                </span>
                {t.bpm ? <span style={tagStyle}>{t.bpm} bpm</span> : null}
                {t.permalink_url ? (
                  <a href={t.permalink_url} target="_blank">
                    Open
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section style={cardStyle}>
        <div style={rowStyle}>
          <div>
            <label>Playlist title</label>
            <input
              className="wide"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label style={{ visibility: "hidden" }}>Create</label>
            <button
              onClick={onCreate}
              disabled={loading || selectedCount === 0}
            >
              Create Playlist ({selectedCount})
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  border: "1px solid #ddd",
  borderRadius: 8,
  padding: "1rem",
  marginBottom: "1rem",
};

const rowStyle: React.CSSProperties = {
  display: "flex",
  gap: "1rem",
  flexWrap: "wrap",
  alignItems: "end",
};

const tagStyle: React.CSSProperties = {
  background: "#f2f2f2",
  padding: "0.1rem 0.35rem",
  borderRadius: 4,
  fontSize: "0.8rem",
};
