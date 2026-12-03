const IG_USER_ID = "17841437175702435";
const API_VERSION = "v27.0";
const ALLOWED_ORIGIN = "https://miniskynet.github.io";

/*
  Token handling
  - INSTAGRAM_ACCESS_TOKEN (secret) is the token you paste in. It is usually a
    long-lived Facebook *user* token, which expires after about 60 days.
  - The Worker swaps it for the Facebook *Page* token linked to the Instagram
    account. A Page token made from a long-lived user token does not expire.
    The Page token is kept in KV storage (binding: TOKEN_STORE).
  - The swap runs once a day (cron trigger) and whenever /api/token-status is
    opened. Once done, it does nothing more.
  - If you ever paste a new token into the secret, the Worker notices and
    starts again from the new one. You never need to edit the KV storage.
  - Check status any time: /api/token-status
*/
const KV_KEY = "token";

const corsHeaders = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

async function fetchAll(url) {
  const items = [];

  while (url) {
    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok || data.error) {
      throw new Error(data.error?.message || "Instagram API request failed");
    }

    items.push(...(data.data || []));
    url = data.paging?.next || null;
  }

  return items;
}

async function graphGet(path, params) {
  const url = new URL(`https://graph.facebook.com/${API_VERSION}/${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url.toString());
  const data = await response.json();
  return { ok: response.ok && !data.error, data };
}

async function sha256(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("");
}

// The saved Page token, but only if it was made from the current secret.
async function loadStored(env) {
  if (!env.TOKEN_STORE || !env.INSTAGRAM_ACCESS_TOKEN) return null;
  const stored = await env.TOKEN_STORE.get(KV_KEY, "json");
  if (!stored || stored.secretHash !== (await sha256(env.INSTAGRAM_ACCESS_TOKEN))) return null;
  return stored;
}

async function getToken(env) {
  const stored = await loadStored(env);
  return stored?.token || env.INSTAGRAM_ACCESS_TOKEN || null;
}

async function saveToken(env, token, how) {
  await env.TOKEN_STORE.put(
    KV_KEY,
    JSON.stringify({
      token,
      how,
      secretHash: await sha256(env.INSTAGRAM_ACCESS_TOKEN),
      savedAt: new Date().toISOString(),
    })
  );
}

// Swap the secret for a non-expiring Page token (once).
async function ensurePageToken(env) {
  const secret = env.INSTAGRAM_ACCESS_TOKEN;
  if (!secret) return "No INSTAGRAM_ACCESS_TOKEN secret is set.";
  if (!env.TOKEN_STORE) return "No TOKEN_STORE KV binding, so the token can't be saved.";

  const stored = await loadStored(env);
  if (stored) return `Already done (${stored.how}, ${stored.savedAt.slice(0, 10)}).`;

  const accounts = await graphGet("me/accounts", {
    fields: "access_token,instagram_business_account",
    limit: "100",
    access_token: secret,
  });

  if (accounts.ok) {
    const page = (accounts.data.data || []).find(
      p => p.instagram_business_account?.id === IG_USER_ID && p.access_token
    );
    if (!page) return "No Facebook Page linked to the Instagram account was found.";
    await saveToken(env, page.access_token, "switched to a Page token");
    return "Switched to a Page token.";
  }

  // me/accounts fails for a Page token. If Instagram still answers, the secret
  // is most likely a Page token already.
  const check = await graphGet(IG_USER_ID, { fields: "username", access_token: secret });
  if (check.ok) {
    await saveToken(env, secret, "secret is already a Page token");
    return "The secret is already a Page token.";
  }

  return `Token check failed: ${accounts.data.error?.message || "unknown error"}`;
}

function day(seconds) {
  if (seconds === 0) return "never";
  if (!seconds) return "unknown";
  return new Date(seconds * 1000).toISOString().slice(0, 10);
}

async function tokenStatus(env) {
  const swap = await ensurePageToken(env);
  const stored = await loadStored(env);
  const token = await getToken(env);
  const info = token
    ? await graphGet("debug_token", { input_token: token, access_token: token })
    : { ok: false, data: {} };
  const d = info.data?.data || {};

  return {
    swap,
    using: stored ? "saved Page token (KV)" : "INSTAGRAM_ACCESS_TOKEN secret",
    type: d.type || "unknown",
    valid: d.is_valid ?? "unknown",
    expires: day(d.expires_at),
    dataAccessExpires: day(d.data_access_expires_at),
    note: info.ok ? undefined : info.data?.error?.message,
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders,
      });
    }

    if (origin && origin !== ALLOWED_ORIGIN) {
      return new Response("Origin not allowed", { status: 403 });
    }

    const requestUrl = new URL(request.url);

    if (request.method === "GET" && requestUrl.pathname === "/api/token-status") {
      return Response.json(await tokenStatus(env), {
        headers: { ...corsHeaders, "Cache-Control": "no-store" },
      });
    }

    if (request.method !== "GET" || requestUrl.pathname !== "/api/gallery") {
      return new Response("Not found", { status: 404 });
    }

    const token = await getToken(env);

    if (!token) {
      return Response.json(
        { error: "Instagram access token is not configured" },
        { status: 500, headers: corsHeaders }
      );
    }

    try {
      const mediaUrl = new URL(
        `https://graph.facebook.com/${API_VERSION}/${IG_USER_ID}/media`
      );

      mediaUrl.searchParams.set(
        "fields",
        "id,caption,media_type,media_url,permalink,timestamp,thumbnail_url"
      );
      mediaUrl.searchParams.set("limit", "100");
      mediaUrl.searchParams.set("access_token", token);

      const posts = await fetchAll(mediaUrl.toString());
      const galleryItems = [];

      for (const post of posts) {
        if (post.media_type === "CAROUSEL_ALBUM") {
          const childrenUrl = new URL(
            `https://graph.facebook.com/${API_VERSION}/${post.id}/children`
          );

          childrenUrl.searchParams.set(
            "fields",
            "id,media_type,media_url,thumbnail_url"
          );
          childrenUrl.searchParams.set("limit", "100");
          childrenUrl.searchParams.set("access_token", token);

          const children = await fetchAll(childrenUrl.toString());

          for (const child of children) {
            galleryItems.push({
              id: child.id,
              parentId: post.id,
              caption: post.caption || "",
              mediaType: child.media_type,
              mediaUrl: child.media_url || child.thumbnail_url || null,
              permalink: post.permalink,
              timestamp: post.timestamp,
            });
          }
        } else {
          galleryItems.push({
            id: post.id,
            parentId: null,
            caption: post.caption || "",
            mediaType: post.media_type,
            mediaUrl: post.media_url || post.thumbnail_url || null,
            permalink: post.permalink,
            timestamp: post.timestamp,
          });
        }
      }

      galleryItems.sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );

      return Response.json(
        {
          username: "desira_senal",
          count: galleryItems.length,
          items: galleryItems,
        },
        {
          headers: {
            ...corsHeaders,
            "Cache-Control": "public, max-age=300",
          },
        }
      );
    } catch (error) {
      return Response.json(
        { error: error.message || "Unable to load Instagram gallery" },
        { status: 502, headers: corsHeaders }
      );
    }
  },

  // Cron trigger: make sure a non-expiring Page token is in use.
  async scheduled(event, env, ctx) {
    ctx.waitUntil(ensurePageToken(env).then(result => console.log("Token check:", result)));
  },
};
