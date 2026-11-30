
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

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey)
    : null;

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

app.get("/", (_req, res) => {
  res.json({
    name: "Quest Master API",
    status: "online",
    message: "Welcome to Quest Master!"
  });
});

app.get("/api/health", (_req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString()
  });
});

app.get("/api/health/config", (_req, res) => {
  res.json({
    hasSupabaseUrl: Boolean(process.env.SUPABASE_URL),
    hasSupabaseKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    hasDiscordClientId: Boolean(DISCORD_CLIENT_ID),
    hasDiscordClientSecret: Boolean(DISCORD_CLIENT_SECRET),
    hasAdminId: Boolean(ADMIN_DISCORD_ID),
    hasSessionSecret: Boolean(SESSION_SECRET)
  });
});

// Start Discord OAuth login
app.get("/auth/discord", (req, res) => {
  if (!DISCORD_CLIENT_ID || !DISCORD_CLIENT_SECRET || !SESSION_SECRET) {
    return res.status(503).send("Discord login is not configured.");
  }

  const state = randomBytes(32).toString("hex");
  (req.session as any).oauthState = state;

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
});

// Discord OAuth callback
app.get("/auth/discord/callback", async (req, res) => {
  try {
    const code = req.query.code;
    const state = req.query.state;
    const savedState = (req.session as any).oauthState;

    if (
      typeof code !== "string" ||
      typeof state !== "string" ||
      !savedState ||
      state !== savedState
    ) {
      return res.status(400).send("Invalid Discord login request.");
    }

    delete (req.session as any).oauthState;

    if (
      !DISCORD_CLIENT_ID ||
      !DISCORD_CLIENT_SECRET ||
      !ADMIN_DISCORD_ID ||
      !SESSION_SECRET
    ) {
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
      return res.status(401).send("Discord did not return an access token.");
    }

    const userResponse = await fetch(
      "https://discord.com/api/users/@me",
      {
        headers: {
          Authorization: `${tokenData.token_type || "Bearer"} ${tokenData.access_token}`
        }
      }
    );

    if (!userResponse.ok) {
      return res.status(401).send("Could not verify your Discord account.");
    }

    const discordUser = (await userResponse.json()) as {
      id: string;
      username: string;
    };

    if (discordUser.id !== ADMIN_DISCORD_ID) {
      (req.session as any).isAdmin = false;
      return res.status(403).send("This Discord account is not an admin.");
    }

    (req.session as any).isAdmin = true;
    (req.session as any).discordId = discordUser.id;
    (req.session as any).discordUsername = discordUser.username;

    req.session.cookie.maxAge = 24 * 60 * 60 * 1000;

    req.session.save((error) => {
      if (error) {
        return res.status(500).send("Could not save admin session.");
      }

      return res.send("Discord login successful! You are the Quest Master admin.");
    });
  } catch (error) {
    console.error("Discord OAuth error:", error);
    return res.status(500).send("Discord login failed. Please try again.");
  }
});

// Check current admin session
app.get("/api/auth/me", (req, res) => {
  const isAdmin = (req.session as any).isAdmin === true;

  return res.json({
    authenticated: isAdmin,
    user: isAdmin
      ? {
          id: (req.session as any).discordId,
          username: (req.session as any).discordUsername
        }
      : null
  });
});

// Admin logout
app.post("/api/auth/logout", (req, res) => {
  req.session.destroy((error) => {
    if (error) {
      return res.status(500).json({ error: "Logout failed." });
    }

    res.clearCookie("questmaster.sid", {
      httpOnly: true,
      secure: true,
      sameSite: "none"
    });

    return res.json({ success: true });
  });
});

// Submit support ticket
app.post("/api/tickets", async (req, res) => {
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

    const { data, error } = await supabase
      .from("tickets")
      .insert({
        subject: cleanSubject,
        category: cleanCategory,
        message: cleanMessage,
        status: "open"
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
      ticket: data
    });
  } catch (error) {
    console.error("Ticket API error:", error);
    return res.status(500).json({
      error: "An unexpected error occurred."
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Quest Master API running on port ${PORT}`);
});
