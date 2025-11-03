import express, { Request, Response, NextFunction } from "express";
import axios from "axios";
import dotenv from "dotenv";
import crypto from "crypto";
import cookieSession from "cookie-session";
import path from "path";

dotenv.config();

// Config
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;
const SC_CLIENT_ID = process.env.SOUNDCLOUD_CLIENT_ID || "";
const SC_CLIENT_SECRET = process.env.SOUNDCLOUD_CLIENT_SECRET || "";
const SESSION_SECRET = process.env.SESSION_SECRET || "dev-secret-change-me";

if (!SC_CLIENT_ID || !SC_CLIENT_SECRET) {
  // eslint-disable-next-line no-console
  console.warn(
    "SOUNDCLOUD_CLIENT_ID and SOUNDCLOUD_CLIENT_SECRET are required. See README.md"
  );
}

type TokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
};

// Removed problematic module augmentation

// Type-safe session accessor
type AppSession = {
  sc_state?: string;
  sc_code_verifier?: string;
  sc_token?: TokenResponse;
};

function getSession(req: Request): AppSession {
  // cookie-session sets req.session to an object; assert for TS
  return (req.session as unknown as AppSession) || ({} as AppSession);
}

const app = express();

app.use(
  cookieSession({
    name: "session",
    keys: [SESSION_SECRET],
    sameSite: "lax",
    httpOnly: true,
    secure: false, // set true if behind HTTPS
    maxAge: 24 * 60 * 60 * 1000,
  })
);

app.use(express.json());

// Serve static frontend
app.use(express.static(path.join(__dirname, "..", "public")));

// Helpers: PKCE
function base64url(input: Buffer) {
  return input
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function generateCodeVerifier(): string {
  return base64url(crypto.randomBytes(32));
}

function generateCodeChallenge(verifier: string): string {
  const hash = crypto.createHash("sha256").update(verifier).digest();
  return base64url(hash);
}

function generateState(): string {
  return base64url(crypto.randomBytes(16));
}

// Auth start
app.get("/login", (req: Request, res: Response) => {
  const state = generateState();
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = generateCodeChallenge(codeVerifier);

  const sess = getSession(req);
  sess.sc_state = state;
  sess.sc_code_verifier = codeVerifier;

  const params = new URLSearchParams({
    client_id: SC_CLIENT_ID,
    redirect_uri: `${BASE_URL}/oauth/callback`,
    response_type: "code",
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    state,
    display: "popup",
  });

  const authUrl = `https://secure.soundcloud.com/authorize?${params.toString()}`;
  res.redirect(authUrl);
});

// OAuth callback
app.get("/oauth/callback", async (req: Request, res: Response) => {
  try {
    const { code, state } = req.query as { code?: string; state?: string };
    if (!code || !state) return res.status(400).send("Missing code/state");
    const sess = getSession(req);
    if (!sess.sc_state || state !== sess.sc_state) {
      return res.status(400).send("Invalid state");
    }
    const codeVerifier = sess.sc_code_verifier;
    if (!codeVerifier)
      return res.status(400).send("Missing code_verifier in session");

    const tokenResp = await axios.post<TokenResponse>(
      "https://secure.soundcloud.com/oauth/token",
      new URLSearchParams({
        grant_type: "authorization_code",
        client_id: SC_CLIENT_ID,
        client_secret: SC_CLIENT_SECRET,
        redirect_uri: `${BASE_URL}/oauth/callback`,
        code_verifier: codeVerifier,
        code,
      }).toString(),
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          accept: "application/json; charset=utf-8",
        },
      }
    );

    sess.sc_token = tokenResp.data;
    // Clear one-time values
    sess.sc_state = undefined;
    sess.sc_code_verifier = undefined;

    res.redirect("/");
  } catch (err: any) {
    // eslint-disable-next-line no-console
    console.error(
      "OAuth callback error",
      err?.response?.data || err?.message || err
    );
    res.status(500).send("OAuth failed");
  }
});

app.post("/logout", (req: Request, res: Response) => {
  req.session = null as any;
  res.status(204).send();
});

// Auth guard middleware
function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = getSession(req).sc_token?.access_token;
  if (!token) return res.status(401).json({ error: "unauthorized" });
  next();
}

// Who am I
app.get("/api/me", requireAuth, async (req: Request, res: Response) => {
  try {
    const token = getSession(req).sc_token!.access_token;
    const me = await axios.get("https://api.soundcloud.com/me", {
      headers: {
        accept: "application/json; charset=utf-8",
        Authorization: `OAuth ${token}`,
      },
    });
    res.json(me.data);
  } catch (err: any) {
    // eslint-disable-next-line no-console
    console.error("/api/me error", err?.response?.data || err?.message || err);
    res
      .status(err?.response?.status || 500)
      .json(err?.response?.data || { error: "failed" });
  }
});

// Search tracks by BPM range
app.get("/api/search", requireAuth, async (req: Request, res: Response) => {
  try {
    const token = getSession(req).sc_token!.access_token;
    const { bpmFrom, bpmTo, q, limit, access } = req.query as Record<
      string,
      string | undefined
    >;
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (bpmFrom) params.set("bpm[from]", bpmFrom);
    if (bpmTo) params.set("bpm[to]", bpmTo);
    params.set("access", access || "playable");
    params.set("linked_partitioning", "true");
    params.set("limit", String(limit || 50));

    const url = `https://api.soundcloud.com/tracks?${params.toString()}`;
    const resp = await axios.get(url, {
      headers: {
        accept: "application/json; charset=utf-8",
        Authorization: `OAuth ${token}`,
      },
    });
    res.json(resp.data);
  } catch (err: any) {
    // eslint-disable-next-line no-console
    console.error(
      "/api/search error",
      err?.response?.data || err?.message || err
    );
    res
      .status(err?.response?.status || 500)
      .json(err?.response?.data || { error: "failed" });
  }
});

// Create playlist
app.post("/api/playlists", requireAuth, async (req: Request, res: Response) => {
  try {
    const token = getSession(req).sc_token!.access_token;
    const {
      title,
      description,
      sharing = "public",
      trackIds,
    }: {
      title?: string;
      description?: string;
      sharing?: "public" | "private";
      trackIds?: number[];
    } = req.body || {};

    if (!title || !Array.isArray(trackIds) || trackIds.length === 0) {
      return res.status(400).json({ error: "title and trackIds[] required" });
    }

    const payload = {
      playlist: {
        title,
        description,
        sharing,
        tracks: trackIds.map((id) => ({ id })),
      },
    };

    const resp = await axios.post(
      "https://api.soundcloud.com/playlists",
      payload,
      {
        headers: {
          accept: "application/json; charset=utf-8",
          "Content-Type": "application/json",
          Authorization: `OAuth ${token}`,
        },
      }
    );
    res.status(201).json(resp.data);
  } catch (err: any) {
    // eslint-disable-next-line no-console
    console.error(
      "/api/playlists error",
      err?.response?.data || err?.message || err
    );
    res
      .status(err?.response?.status || 500)
      .json(err?.response?.data || { error: "failed" });
  }
});

// Fallback to index.html for root
app.get("/", (_req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, "..", "public", "index.html"));
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Server running at ${BASE_URL}`);
});
