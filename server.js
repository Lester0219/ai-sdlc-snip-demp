// Snip — tiny URL shortener · single-file Bun server · zero npm deps

const PORT = parseInt(process.env.PORT || "3000", 10);
const BASE_URL =
  process.env.BASE_URL ||
  (process.env.RAILWAY_PUBLIC_DOMAIN
    ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`
    : `http://localhost:${PORT}`);
const PUBLIC_DIR = process.env.PUBLIC_DIR ?? null;

/** @type {Map<string, {code:string, url:string, shortUrl:string, hits:number, createdAt:string}>} */
const links = new Map();

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

function generateCode() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => BASE62[b % 62]).join("");
}

function isValidUrl(str) {
  try {
    const { protocol } = new URL(str);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

// CORS headers applied to every response
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(data, status = 200) {
  return Response.json(data, { status, headers: CORS });
}

async function tryStatic(pathname) {
  if (!PUBLIC_DIR) return null;
  const filePath = PUBLIC_DIR + (pathname === "/" ? "/index.html" : pathname);
  const file = Bun.file(filePath);
  if (await file.exists()) {
    return new Response(file, { headers: CORS });
  }
  return null;
}

Bun.serve({
  port: PORT,
  async fetch(req) {
    const { pathname } = new URL(req.url);
    const method = req.method;

    // OPTIONS preflight
    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    // POST /api/links
    if (method === "POST" && pathname === "/api/links") {
      let body;
      try {
        body = await req.json();
      } catch {
        return json({ error: "Invalid JSON" }, 400);
      }
      if (!body?.url || !isValidUrl(body.url)) {
        return json({ error: "Invalid or missing URL — http(s) required" }, 400);
      }
      let code;
      do { code = generateCode(); } while (links.has(code));
      const entry = {
        code,
        url: body.url,
        shortUrl: `${BASE_URL}/${code}`,
        hits: 0,
        createdAt: new Date().toISOString(),
      };
      links.set(code, entry);
      return json(entry, 201);
    }

    // GET /api/links
    if (method === "GET" && pathname === "/api/links") {
      return json([...links.values()]);
    }

    // GET /* — static file wins over short code
    if (method === "GET") {
      const staticRes = await tryStatic(pathname);
      if (staticRes) return staticRes;

      if (pathname === "/") return json({ error: "Not found" }, 404);

      const code = pathname.slice(1);
      const entry = links.get(code);
      if (entry) {
        entry.hits++;
        return new Response(null, {
          status: 302,
          headers: { ...CORS, Location: entry.url },
        });
      }
      return json({ error: "Not found" }, 404);
    }

    return json({ error: "Method not allowed" }, 405);
  },
});

console.log(`Snip running → ${BASE_URL}  (port ${PORT})`);
