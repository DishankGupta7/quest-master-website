
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import session from "express-session";
import { randomBytes } from "crypto";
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

// HOME
app.get("/", (_req, res) => {
  res.json({
    name: "Quest Master API",
    status: "online",
    message: "Welcome to Quest Master!"
  });
});

// HEALTH CHECK
app.get("/api/health", (_req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString()
  });
});

// CONFIGURATION CHECK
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

// DISCORD LOGIN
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

// DISCORD OAUTH CALLBACK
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

    req.session.regenerate((error) => {
      if (error) {
        return res.status(500).send("Could not create login session.");
      }

      const isAdmin = loginMode === "admin";

      (req.session as any).authenticated = true;
      (req.session as any).isAdmin = isAdmin;
      (req.session as any).role = isAdmin ? "admin" : "user";
      (req.session as any).discordId = discordUser.id;
      (req.session as any).discordUsername = discordUser.username;
      (req.session as any).discordGlobalName =
        discordUser.global_name || discordUser.username;
      (req.session as any).discordAvatar = discordUser.avatar || null;

      req.session.cookie.maxAge = 24 * 60 * 60 * 1000;

      req.session.save((saveError) => {
        if (saveError) {
          return res.status(500).send("Could not save login session.");
        }

        const destination = isAdmin
          ? `${FRONTEND_APP_URL}/#/`
          : `${FRONTEND_APP_URL}/#/dashboard`;

        return res.redirect(destination);
      });
    });
  } catch (error) {
    console.error("Discord OAuth error:", error);
    return res.status(500).send("Discord login failed.");
  }
});

// CURRENT USER
app.get("/api/auth/me", (req, res) => {
  const authenticated =
    (req.session as any).authenticated === true;

  if (!authenticated) {
    return res.json({
      authenticated: false,
      user: null
    });
  }

  return res.json({
    authenticated: true,
    user: {
      id: (req.session as any).discordId,
      username: (req.session as any).discordUsername,
      globalName: (req.session as any).discordGlobalName,
      avatar: (req.session as any).discordAvatar,
      role: (req.session as any).role,
      isAdmin: (req.session as any).isAdmin === true
    }
  });
});

// AUTH MIDDLEWARE
function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if ((req.session as any).authenticated !== true) {
    return res.status(401).json({
      error: "Login required."
    });
  }

  next();
}

// ADMIN MIDDLEWARE
function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (
    (req.session as any).authenticated !== true ||
    (req.session as any).isAdmin !== true
  ) {
    return res.status(403).json({
      error: "Admin access required."
    });
  }

  next();
}

// TICKET ID VALIDATION
function getTicketId(value: string | string[]): number | null {
  if (typeof value !== "string") {
    return null;
  }

  const id = Number(value);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// CHECK TICKET OWNERSHIP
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

// LOGOUT
app.post("/api/auth/logout", (req, res) => {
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

      const { data, error } = await supabase
        .from("ticket_replies")
        .insert({
          ticket_id: ticketId,
          sender_id: (req.session as any).discordId,
          sender_name:
            (req.session as any).discordGlobalName || "Admin",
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

    const userId = (req.session as any).discordId;

    const { data, error } = await supabase
      .from("tickets")
      .select("*")
      .eq("user_id", userId)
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

      const userId = (req.session as any).discordId;
      const result = await getOwnedTicket(ticketId, userId);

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

      const userId = (req.session as any).discordId;
      const result = await getOwnedTicket(ticketId, userId);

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
          sender_id: userId,
          sender_name:
            (req.session as any).discordGlobalName || "User",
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

    const userId = (req.session as any).discordId;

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
        const retryAt = new Date(
          lastCreatedAt + TICKET_COOLDOWN_MS
        ).toISOString();

        const remainingHours = Math.floor(
          remaining / (60 * 60 * 1000)
        );

        const remainingMinutes = Math.ceil(
          (remaining % (60 * 60 * 1000)) / (60 * 1000)
        );

        return res.status(429).json({
          success: false,
          cooldown: true,
          error:
            "You can create only one support ticket every 24 hours.",
          remainingMs: remaining,
          remainingHours,
          remainingMinutes,
          retryAt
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
        user_name:
          (req.session as any).discordGlobalName || "User"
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
      message:
        "Ticket created successfully. You can create another after 24 hours."
    });
  } catch (error) {
    console.error("Ticket API error:", error);

    return res.status(500).json({
      error: "An unexpected error occurred."
    });
  }
});

// START SERVER
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Quest Master API running on port ${PORT}`);
});
