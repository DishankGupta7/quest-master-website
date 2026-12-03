
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import session from "express-session";
import {
  randomBytes,
  createHash,
  createHmac,
  timingSafeEqual
} from "crypto";
import { createClient } from "@supabase/supabase-js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3001;

const FRONTEND_URL = process.env.FRONTEND_URL;
const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;
const ADMIN_DISCORD_ID = process.env.ADMIN_DISCORD_ID;
const SESSION_SECRET = process.env.SESSION_SECRET;

const REDIRECT_URI =
  "https://quest-master-website.onrender.com/auth/discord/callback";

const FRONTEND_APP_URL = `${FRONTEND_URL}/quest-master-website`;

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey)
    : null;

const TICKET_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const HANDOFF_EXPIRY_MS = 5 * 60 * 1000;
const AUTH_TOKEN_EXPIRY_SECONDS = 30 * 60;

type AuthUser = {
  id: string;
  username: string;
  globalName: string;
  avatar: string | null;
  role: "user" | "admin";
  isAdmin: boolean;
};

type AuthTokenPayload = AuthUser & {
  exp: number;
};

app.set("trust proxy", 1);

app.use(
  cors({
    origin: FRONTEND_URL || "http://localhost:5173",
    credentials: true
  })
);

app.use(express.json({ limit: "20kb" }));

if (!SESSION_SECRET) {
  console.error("SESSION_SECRET is missing.");
}

if (!supabase) {
  console.error("Supabase is not configured.");
}

app.use(
  session({
    name: "questmaster.sid",
    secret: SESSION_SECRET || "development-only-secret-change-me",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      maxAge: 24 * 60 * 60 * 1000
    }
  })
);

// ==========================================
// AUTHENTICATION HELPERS
// ==========================================

function getSessionUser(req: express.Request): AuthUser | null {
  const data = req.session as any;

  if (data.authenticated !== true || !data.discordId) {
    return null;
  }

  return {
    id: data.discordId,
    username: data.discordUsername || "User",
    globalName: data.discordGlobalName || data.discordUsername || "User",
    avatar: data.discordAvatar || null,
    role: data.role === "admin" ? "admin" : "user",
    isAdmin: data.isAdmin === true
  };
}

function getRequestUser(req: express.Request): AuthUser | null {
  const bearerUser = (req as any).authUser as AuthUser | undefined;
  return bearerUser || getSessionUser(req);
}

function createAuthToken(user: AuthUser): string {
  if (!SESSION_SECRET) {
    throw new Error("SESSION_SECRET is missing.");
  }

  const payload: AuthTokenPayload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + AUTH_TOKEN_EXPIRY_SECONDS
  };

  const encodedPayload = Buffer.from(
    JSON.stringify(payload)
  ).toString("base64url");

  const signature = createHmac("sha256", SESSION_SECRET)
    .update(encodedPayload)
    .digest("base64url");

  return `${encodedPayload}.${signature}`;
}

function verifyAuthToken(token: string): AuthUser | null {
  try {
    if (!SESSION_SECRET) return null;

    const parts = token.split(".");
    if (parts.length !== 2) return null;

    const [encodedPayload, suppliedSignature] = parts;

    const expectedSignature = createHmac("sha256", SESSION_SECRET)
      .update(encodedPayload)
      .digest();

    const actualSignature = Buffer.from(
      suppliedSignature,
      "base64url"
    );

    if (
      actualSignature.length !== expectedSignature.length ||
      !timingSafeEqual(actualSignature, expectedSignature)
    ) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    ) as AuthTokenPayload;

    if (
      !payload.id ||
      !payload.username ||
      !["user", "admin"].includes(payload.role) ||
      typeof payload.exp !== "number" ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return {
      id: payload.id,
      username: payload.username,
      globalName: payload.globalName || payload.username,
      avatar: payload.avatar || null,
      role: payload.role,
      isAdmin: payload.role === "admin" && payload.isAdmin === true
    };
  } catch {
    return null;
  }
}

function getBearerUser(req: express.Request): AuthUser | null {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }

  const token = authorization.slice(7).trim();

  if (!token || token.length > 4096) {
    return null;
  }

  return verifyAuthToken(token);
}

// ==========================================
// HOME
// ==========================================

app.get("/", (_req, res) => {
  res.json({
    name: "Quest Master API",
    status: "online",
    message: "Welcome to Quest Master!"
  });
});

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", (_req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString()
  });
});

app.get("/api/health/config", (_req, res) => {
  res.json({
    hasSupabaseUrl: Boolean(supabaseUrl),
    hasSupabaseKey: Boolean(supabaseKey),
    hasDiscordClientId: Boolean(DISCORD_CLIENT_ID),
    hasDiscordClientSecret: Boolean(DISCORD_CLIENT_SECRET),
    hasAdminId: Boolean(ADMIN_DISCORD_ID),
    hasSessionSecret: Boolean(SESSION_SECRET)
  });
});

// ==========================================
// DISCORD LOGIN
// ==========================================

function startDiscordLogin(
  req: express.Request,
  res: express.Response,
  mode: "user" | "admin"
) {
  if (!DISCORD_CLIENT_ID || !DISCORD_CLIENT_SECRET || !SESSION_SECRET) {
    return res.status(503).send("Discord login is not configured.");
  }

  if (mode === "admin" && !ADMIN_DISCORD_ID) {
    return res.status(503).send("Admin login is not configured.");
  }

  const state = randomBytes(32).toString("hex");

  (req.session as any).oauthState = state;
  (req.session as any).loginMode = mode;

  req.session.save((error) => {
    if (error) {
      return res.status(500).send("Could not start Discord login.");
    }

    const params = new URLSearchParams({
      client_id: DISCORD_CLIENT_ID,
      response_type: "code",
      redirect_uri: REDIRECT_URI,
      scope: "identify",
      state
    });

    return res.redirect(
      `https://discord.com/oauth2/authorize?${params.toString()}`
    );
  });
}

app.get("/auth/discord", (req, res) => {
  return startDiscordLogin(req, res, "user");
});

app.get("/auth/discord/admin", (req, res) => {
  return startDiscordLogin(req, res, "admin");
});

// ==========================================
// DISCORD OAUTH CALLBACK + HANDOFF CODE
// ==========================================

app.get("/auth/discord/callback", async (req, res) => {
  try {
    const code = req.query.code;
    const state = req.query.state;

    const savedState = (req.session as any).oauthState;
    const loginMode = (req.session as any).loginMode;

    if (
      typeof code !== "string" ||
      typeof state !== "string" ||
      !savedState ||
      state !== savedState ||
      !["user", "admin"].includes(loginMode)
    ) {
      return res.status(400).send("Invalid Discord login request.");
    }

    delete (req.session as any).oauthState;
    delete (req.session as any).loginMode;

    if (!DISCORD_CLIENT_ID || !DISCORD_CLIENT_SECRET) {
      return res.status(503).send("Discord login is not configured.");
    }

    if (!supabase) {
      return res.status(503).send("Authentication service is not configured.");
    }

    const tokenResponse = await fetch(
      "https://discord.com/api/oauth2/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          client_id: DISCORD_CLIENT_ID,
          client_secret: DISCORD_CLIENT_SECRET,
          grant_type: "authorization_code",
          code,
          redirect_uri: REDIRECT_URI
        })
      }
    );

    if (!tokenResponse.ok) {
      console.error("Discord token exchange failed:", tokenResponse.status);
      return res.status(401).send("Discord authorization failed.");
    }

    const tokenData = (await tokenResponse.json()) as {
      access_token?: string;
      token_type?: string;
    };

    if (!tokenData.access_token) {
      return res.status(401).send("Discord access token missing.");
    }

    const userResponse = await fetch(
      "https://discord.com/api/users/@me",
      {
        headers: {
          Authorization:
            `${tokenData.token_type || "Bearer"} ${tokenData.access_token}`
        }
      }
    );

    if (!userResponse.ok) {
      return res.status(401).send("Could not verify Discord account.");
    }

    const discordUser = (await userResponse.json()) as {
      id: string;
      username: string;
      global_name?: string | null;
      avatar?: string | null;
    };

    if (
      loginMode === "admin" &&
      discordUser.id !== ADMIN_DISCORD_ID
    ) {
      return res.status(403).send(
        "Access denied. This Discord account is not the admin."
      );
    }

    const isAdmin = loginMode === "admin";

    const authUser: AuthUser = {
      id: discordUser.id,
      username: discordUser.username,
      globalName: discordUser.global_name || discordUser.username,
      avatar: discordUser.avatar || null,
      role: isAdmin ? "admin" : "user",
      isAdmin
    };

    // Generate a one-time code. Only its SHA-256 hash is stored.
    const handoffCode = randomBytes(32).toString("hex");
    const codeHash = createHash("sha256")
      .update(handoffCode)
      .digest("hex");

    const expiresAt = new Date(
      Date.now() + HANDOFF_EXPIRY_MS
    ).toISOString();

    const { error: insertError } = await supabase
      .from("auth_handoff_codes")
      .insert({
        code_hash: codeHash,
        discord_id: authUser.id,
        discord_username: authUser.username,
        discord_global_name: authUser.globalName,
        discord_avatar: authUser.avatar,
        role: authUser.role,
        expires_at: expiresAt
      });

    if (insertError) {
      console.error("Handoff code creation failed:", insertError.message);
      return res.status(500).send("Could not complete login.");
    }

    // Destroy the temporary OAuth session.
    req.session.destroy((sessionError) => {
      if (sessionError) {
        console.error("OAuth session cleanup failed:", sessionError);
      }

      const destination =
        `${FRONTEND_APP_URL}/?handoff=${encodeURIComponent(handoffCode)}` +
        `#/auth/callback`;

      return res.redirect(destination);
    });
  } catch (error) {
    console.error("Discord OAuth error:", error);
    return res.status(500).send("Discord login failed.");
  }
});

// ==========================================
// EXCHANGE ONE-TIME CODE FOR AUTH TOKEN
// ==========================================

app.post("/api/auth/exchange", async (req, res) => {
  try {
    if (!supabase || !SESSION_SECRET) {
      return res.status(503).json({
        error: "Authentication service is not configured."
      });
    }

    const code = req.body?.code;

    if (
      typeof code !== "string" ||
      !/^[a-f0-9]{64}$/i.test(code)
    ) {
      return res.status(400).json({
        error: "Invalid or missing handoff code."
      });
    }

    const codeHash = createHash("sha256")
      .update(code)
      .digest("hex");

    // Atomic one-time redemption: only an unused, unexpired code
    // can be marked as used and returned.
    const { data, error } = await supabase
      .from("auth_handoff_codes")
      .update({ used_at: new Date().toISOString() })
      .eq("code_hash", codeHash)
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .select(
        "discord_id, discord_username, discord_global_name, discord_avatar, role"
      )
      .maybeSingle();

    if (error) {
      console.error("Handoff exchange failed:", error.message);
      return res.status(500).json({
        error: "Could not complete login."
      });
    }

    if (!data) {
      return res.status(401).json({
        error: "This login code is invalid, expired, or already used."
      });
    }

    const isAdmin = data.role === "admin";

    const user: AuthUser = {
      id: data.discord_id,
      username: data.discord_username,
      globalName: data.discord_global_name || data.discord_username,
      avatar: data.discord_avatar || null,
      role: isAdmin ? "admin" : "user",
      isAdmin
    };

    const authToken = createAuthToken(user);

    return res.json({
      success: true,
      token: authToken,
      expiresIn: AUTH_TOKEN_EXPIRY_SECONDS,
      user
    });
  } catch (error) {
    console.error("Auth exchange error:", error);
    return res.status(500).json({
      error: "Unexpected error completing login."
    });
  }
});

// ==========================================
// CURRENT USER
// ==========================================

app.get("/api/auth/me", (req, res) => {
  const user = getBearerUser(req) || getSessionUser(req);

  if (!user) {
    return res.json({
      authenticated: false,
      user: null
    });
  }

  return res.json({
    authenticated: true,
    user
  });
});

// ==========================================
// AUTH MIDDLEWARE
// ==========================================

function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const user = getBearerUser(req) || getSessionUser(req);

  if (!user) {
    return res.status(401).json({
      error: "Login required."
    });
  }

  (req as any).authUser = user;
  next();
}

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const user = getBearerUser(req) || getSessionUser(req);

  if (!user || !user.isAdmin || user.role !== "admin") {
    return res.status(403).json({
      error: "Admin access required."
    });
  }

  (req as any).authUser = user;
  next();
}

// ==========================================
// TICKET HELPERS
// ==========================================

function getTicketId(value: string | string[]): number | null {
  if (typeof value !== "string") {
    return null;
  }

  const id = Number(value);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function getOwnedTicket(ticketId: number, userId: string) {
  if (!supabase) {
    return { ticket: null, error: "not_configured" };
  }

  const { data, error } = await supabase
    .from("tickets")
    .select("*")
    .eq("id", ticketId)
    .eq("user_id", userId)
    .maybeSingle();

  return {
    ticket: data,
    error: error ? "database" : null
  };
}

// ==========================================
// LOGOUT
// ==========================================

app.post("/api/auth/logout", (req, res) => {
  if (!req.session) {
    return res.json({ success: true });
  }

  req.session.destroy((error) => {
    if (error) {
      return res.status(500).json({
        error: "Logout failed."
      });
    }

    res.clearCookie("questmaster.sid", {
      httpOnly: true,
      secure: true,
      sameSite: "none"
    });

    return res.json({ success: true });
  });
});

// ==========================================
// ADMIN TICKET APIs
// ==========================================

// GET ALL TICKETS
app.get("/api/admin/tickets", requireAdmin, async (_req, res) => {
  try {
    if (!supabase) {
      return res.status(503).json({
        error: "Ticket service is not configured."
      });
    }

    const { data, error } = await supabase
      .from("tickets")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Admin ticket fetch failed:", error.message);
      return res.status(500).json({
        error: "Could not fetch tickets."
      });
    }

    return res.json({
      success: true,
      tickets: data
    });
  } catch (error) {
    console.error("Admin ticket API error:", error);
    return res.status(500).json({
      error: "Unexpected error fetching tickets."
    });
  }
});

// UPDATE TICKET STATUS
app.patch(
  "/api/admin/tickets/:id/status",
  requireAdmin,
  async (req, res) => {
    try {
      if (!supabase) {
        return res.status(503).json({
          error: "Ticket service is not configured."
        });
      }

      const ticketId = getTicketId(req.params.id);
      const status = req.body?.status;
      const allowedStatuses = ["open", "in_progress", "resolved"];

      if (!ticketId) {
        return res.status(400).json({
          error: "Invalid ticket ID."
        });
      }

      if (
        typeof status !== "string" ||
        !allowedStatuses.includes(status)
      ) {
        return res.status(400).json({
          error: "Invalid ticket status."
        });
      }

      const { data, error } = await supabase
        .from("tickets")
        .update({ status })
        .eq("id", ticketId)
        .select("id, status")
        .single();

      if (error) {
        console.error("Ticket status update failed:", error.message);
        return res.status(500).json({
          error: "Could not update ticket status."
        });
      }

      return res.json({
        success: true,
        ticket: data
      });
    } catch (error) {
      console.error("Ticket status API error:", error);
      return res.status(500).json({
        error: "Unexpected error updating ticket status."
      });
    }
  }
);

// GET TICKET REPLIES — ADMIN
app.get(
  "/api/admin/tickets/:id/replies",
  requireAdmin,
  async (req, res) => {
    try {
      if (!supabase) {
        return res.status(503).json({
          error: "Ticket service is not configured."
        });
      }

      const ticketId = getTicketId(req.params.id);

      if (!ticketId) {
        return res.status(400).json({
          error: "Invalid ticket ID."
        });
      }

      const { data, error } = await supabase
        .from("ticket_replies")
        .select("*")
        .eq("ticket_id", ticketId)
        .order("created_at", { ascending: true });

      if (error) {
        console.error("Reply fetch failed:", error.message);
        return res.status(500).json({
          error: "Could not fetch replies."
        });
      }

      return res.json({
        success: true,
        replies: data
      });
    } catch (error) {
      console.error("Admin reply fetch error:", error);
      return res.status(500).json({
        error: "Unexpected error fetching replies."
      });
    }
  }
);

// SEND ADMIN REPLY
app.post(
  "/api/admin/tickets/:id/replies",
  requireAdmin,
  async (req, res) => {
    try {
      if (!supabase) {
        return res.status(503).json({
          error: "Ticket service is not configured."
        });
      }

      const ticketId = getTicketId(req.params.id);
      const message = req.body?.message;

      if (!ticketId) {
        return res.status(400).json({
          error: "Invalid ticket ID."
        });
      }

      if (
        typeof message !== "string" ||
        !message.trim() ||
        message.trim().length > 5000
      ) {
        return res.status(400).json({
          error: "Reply must be between 1 and 5000 characters."
        });
      }

      const { data: ticket, error: ticketError } = await supabase
        .from("tickets")
        .select("id, status")
        .eq("id", ticketId)
        .maybeSingle();

      if (ticketError) {
        return res.status(500).json({
          error: "Could not check ticket."
        });
      }

      if (!ticket) {
        return res.status(404).json({
          error: "Ticket not found."
        });
      }

      const user = getRequestUser(req)!;

      const { data, error } = await supabase
        .from("ticket_replies")
        .insert({
          ticket_id: ticketId,
          sender_id: user.id,
          sender_name: user.globalName || "Admin",
          sender_role: "admin",
          message: message.trim()
        })
        .select("*")
        .single();

      if (error) {
        console.error("Admin reply failed:", error.message);
        return res.status(500).json({
          error: "Could not send reply."
        });
      }

      return res.status(201).json({
        success: true,
        reply: data
      });
    } catch (error) {
      console.error("Admin reply error:", error);
      return res.status(500).json({
        error: "Unexpected error sending reply."
      });
    }
  }
);

// DELETE TICKET AND ITS REPLIES
app.delete(
  "/api/admin/tickets/:id",
  requireAdmin,
  async (req, res) => {
    try {
      if (!supabase) {
        return res.status(503).json({
          error: "Ticket service is not configured."
        });
      }

      const ticketId = getTicketId(req.params.id);

      if (!ticketId) {
        return res.status(400).json({
          error: "Invalid ticket ID."
        });
      }

      const { data: ticket, error: findError } = await supabase
        .from("tickets")
        .select("id")
        .eq("id", ticketId)
        .maybeSingle();

      if (findError) {
        return res.status(500).json({
          error: "Could not find ticket."
        });
      }

      if (!ticket) {
        return res.status(404).json({
          error: "Ticket not found."
        });
      }

      const { error: repliesError } = await supabase
        .from("ticket_replies")
        .delete()
        .eq("ticket_id", ticketId);

      if (repliesError) {
        console.error("Reply deletion failed:", repliesError.message);
        return res.status(500).json({
          error: "Could not delete ticket replies."
        });
      }

      const { error: deleteError } = await supabase
        .from("tickets")
        .delete()
        .eq("id", ticketId);

      if (deleteError) {
        console.error("Ticket deletion failed:", deleteError.message);
        return res.status(500).json({
          error: "Could not delete ticket."
        });
      }

      return res.json({
        success: true,
        message: "Ticket deleted successfully."
      });
    } catch (error) {
      console.error("Ticket deletion error:", error);
      return res.status(500).json({
        error: "Unexpected error deleting ticket."
      });
    }
  }
);

// ==========================================
// USER TICKET APIs
// ==========================================

// GET LOGGED-IN USER'S TICKETS
app.get("/api/my/tickets", requireAuth, async (req, res) => {
  try {
    if (!supabase) {
      return res.status(503).json({
        error: "Ticket service is not configured."
      });
    }

    const user = getRequestUser(req)!;

    const { data, error } = await supabase
      .from("tickets")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("User ticket fetch failed:", error.message);
      return res.status(500).json({
        error: "Could not fetch your tickets."
      });
    }

    return res.json({
      success: true,
      tickets: data
    });
  } catch (error) {
    console.error("User ticket API error:", error);
    return res.status(500).json({
      error: "Unexpected error fetching your tickets."
    });
  }
});

// GET REPLIES FOR USER'S OWN TICKET
app.get(
  "/api/my/tickets/:id/replies",
  requireAuth,
  async (req, res) => {
    try {
      if (!supabase) {
        return res.status(503).json({
          error: "Ticket service is not configured."
        });
      }

      const ticketId = getTicketId(req.params.id);

      if (!ticketId) {
        return res.status(400).json({
          error: "Invalid ticket ID."
        });
      }

      const user = getRequestUser(req)!;
      const result = await getOwnedTicket(ticketId, user.id);

      if (result.error) {
        return res.status(500).json({
          error: "Could not check ticket ownership."
        });
      }

      if (!result.ticket) {
        return res.status(404).json({
          error: "Ticket not found."
        });
      }

      const { data, error } = await supabase
        .from("ticket_replies")
        .select("*")
        .eq("ticket_id", ticketId)
        .order("created_at", { ascending: true });

      if (error) {
        console.error("User reply fetch failed:", error.message);
        return res.status(500).json({
          error: "Could not fetch replies."
        });
      }

      return res.json({
        success: true,
        replies: data
      });
    } catch (error) {
      console.error("User reply fetch error:", error);
      return res.status(500).json({
        error: "Unexpected error fetching replies."
      });
    }
  }
);

// SEND REPLY TO OWN TICKET
app.post(
  "/api/my/tickets/:id/replies",
  requireAuth,
  async (req, res) => {
    try {
      if (!supabase) {
        return res.status(503).json({
          error: "Ticket service is not configured."
        });
      }

      const ticketId = getTicketId(req.params.id);
      const message = req.body?.message;

      if (!ticketId) {
        return res.status(400).json({
          error: "Invalid ticket ID."
        });
      }

      if (
        typeof message !== "string" ||
        !message.trim() ||
        message.trim().length > 5000
      ) {
        return res.status(400).json({
          error: "Message must be between 1 and 5000 characters."
        });
      }

      const user = getRequestUser(req)!;
      const result = await getOwnedTicket(ticketId, user.id);

      if (result.error) {
        return res.status(500).json({
          error: "Could not check ticket ownership."
        });
      }

      if (!result.ticket) {
        return res.status(404).json({
          error: "Ticket not found."
        });
      }

      if (result.ticket.status === "resolved") {
        return res.status(400).json({
          error: "This ticket is closed. Please ask support to reopen it."
        });
      }

      const { data, error } = await supabase
        .from("ticket_replies")
        .insert({
          ticket_id: ticketId,
          sender_id: user.id,
          sender_name: user.globalName || "User",
          sender_role: "user",
          message: message.trim()
        })
        .select("*")
        .single();

      if (error) {
        console.error("User reply failed:", error.message);
        return res.status(500).json({
          error: "Could not send reply."
        });
      }

      return res.status(201).json({
        success: true,
        reply: data
      });
    } catch (error) {
      console.error("User reply error:", error);
      return res.status(500).json({
        error: "Unexpected error sending reply."
      });
    }
  }
);

// ==========================================
// CREATE SUPPORT TICKET — 24 HOUR COOLDOWN
// ==========================================

app.post("/api/tickets", requireAuth, async (req, res) => {
  try {
    if (!supabase) {
      return res.status(503).json({
        error: "Ticket service is not configured."
      });
    }

    const { subject, category, message } = req.body ?? {};

    if (
      typeof subject !== "string" ||
      typeof category !== "string" ||
      typeof message !== "string"
    ) {
      return res.status(400).json({
        error: "Subject, category and message are required."
      });
    }

    const cleanSubject = subject.trim();
    const cleanCategory = category.trim();
    const cleanMessage = message.trim();

    if (
      !cleanSubject ||
      !cleanCategory ||
      !cleanMessage ||
      cleanSubject.length > 120 ||
      cleanCategory.length > 60 ||
      cleanMessage.length > 5000
    ) {
      return res.status(400).json({
        error: "Please check your ticket details and try again."
      });
    }

    const user = getRequestUser(req)!;
    const userId = user.id;

    // FIND THE USER'S MOST RECENT TICKET
    const { data: lastTicket, error: cooldownError } = await supabase
      .from("tickets")
      .select("created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (cooldownError) {
      console.error(
        "Ticket cooldown check failed:",
        cooldownError.message
      );

      return res.status(500).json({
        error: "Could not verify ticket cooldown. Please try again."
      });
    }

    // CHECK 24-HOUR COOLDOWN
    if (lastTicket?.created_at) {
      const lastCreatedAt = new Date(
        lastTicket.created_at
      ).getTime();

      const remaining =
        TICKET_COOLDOWN_MS - (Date.now() - lastCreatedAt);

      if (remaining > 0) {
        return res.status(429).json({
          success: false,
          error: "You can create only one support ticket every 24 hours."
        });
      }
    }

    // CREATE NEW TICKET
    const { data, error } = await supabase
      .from("tickets")
      .insert({
        subject: cleanSubject,
        category: cleanCategory,
        message: cleanMessage,
        status: "open",
        user_id: userId,
        user_name: user.globalName || "User"
      })
      .select("id")
      .single();

    if (error) {
      console.error("Ticket creation failed:", error.message);

      return res.status(500).json({
        error: "Could not create ticket. Please try again."
      });
    }

    return res.status(201).json({
      success: true,
      ticket: data,
      message: "Ticket created successfully."
    });
  } catch (error) {
    console.error("Ticket API error:", error);

    return res.status(500).json({
      error: "An unexpected error occurred."
    });
  }
});

// ==========================================
// START SERVER
// ==========================================

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Quest Master API running on port ${PORT}`);
});
