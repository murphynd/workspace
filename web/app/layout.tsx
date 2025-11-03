import type { ReactNode } from "react";
export const metadata = {
  title: "SoundCloud BPM Builder",
  description: "Search tracks by BPM and create playlists",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily:
            "system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif",
          margin: "2rem",
        }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "1rem",
          }}
        >
          <h1 style={{ margin: 0 }}>SoundCloud BPM Playlist Builder</h1>
          <AuthBar />
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}

async function getMe() {
  try {
    const r = await fetch("http://localhost:3001/api/me", {
      cache: "no-store",
    });
    if (!r.ok) return null;
    return r.json();
  } catch {
    return null;
  }
}

async function AuthBar() {
  const me = await getMe();
  if (!me) {
    return <a href="/login">Connect with SoundCloud</a>;
  }
  return (
    <form action="/logout" method="post" style={{ margin: 0 }}>
      <span style={{ marginRight: 12 }}>Signed in as {me.username}</span>
      <button type="submit">Sign out</button>
    </form>
  );
}
