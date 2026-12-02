const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const {
  DEFAULT_DB_PATH,
  createDatabase,
  listScientists,
  getScientistById,
  createScientist,
  updateScientist,
  adjustLikes,
} = require("./db");

const ROOT_DIR = path.resolve(__dirname, "..");
const DEMO_DIR = path.join(ROOT_DIR, "demo");
const SRC_DIR = path.join(ROOT_DIR, "src");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function sendJson(res, statusCode, data) {
  const payload = JSON.stringify(data);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];

    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("BODY_TOO_LARGE"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("INVALID_JSON"));
      }
    });

    req.on("error", reject);
  });
}

function getRoleFromRequest(req) {
  const header = String(req.headers["x-user-role"] || "visitor")
    .trim()
    .toLowerCase();
  if (header === "admin" || header === "scientist" || header === "visitor") {
    return header;
  }
  return "visitor";
}

function serveStaticFile(res, pathname) {
  if (pathname === "/" || pathname === "/demo" || pathname === "/demo/") {
    pathname = "/demo/index.html";
  } else if (
    pathname === "/index.html" ||
    pathname === "/styles.css" ||
    pathname === "/app.js"
  ) {
    pathname = `/demo${pathname}`;
  }

  let targetPath = null;
  if (pathname.startsWith("/demo/")) {
    targetPath = path.resolve(ROOT_DIR, `.${pathname}`);
    if (!targetPath.startsWith(DEMO_DIR + path.sep)) targetPath = null;
  } else if (pathname.startsWith("/src/")) {
    // Only expose browser-safe client scripts from /src/
    if (pathname === "/src/scientists.js" || pathname === "/src/searchScientists.js") {
      targetPath = path.resolve(ROOT_DIR, `.${pathname}`);
      if (!targetPath.startsWith(SRC_DIR + path.sep)) targetPath = null;
    }
  }

  if (!targetPath) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  fs.readFile(targetPath, (err, content) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }
    const ext = path.extname(targetPath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
    });
    res.end(content);
  });
}

/**
 * Creates the HTTP server wired to a SQLite database instance.
 */
function createAppServer(options = {}) {
  const dbPath = options.dbPath || DEFAULT_DB_PATH;
  const db = createDatabase(dbPath);

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const pathname = url.pathname;
    const role = getRoleFromRequest(req);

    try {
      // Health check
      if (req.method === "GET" && pathname === "/api/health") {
        return sendJson(res, 200, { ok: true, database: "sqlite" });
      }

      // List / search scientists
      if (req.method === "GET" && pathname === "/api/scientists") {
        const wantsDrafts = url.searchParams.get("includeDrafts") === "true";
        const includeDrafts = role === "admin" && wantsDrafts;

        const results = listScientists(db, {
          query: url.searchParams.get("q") || "",
          researchField: url.searchParams.get("field") || "",
          location: url.searchParams.get("location") || "",
          includeDrafts,
        });

        return sendJson(res, 200, { scientists: results });
      }

      // Get single scientist
      const singleMatch = pathname.match(/^\/api\/scientists\/(\d+)$/);
      if (req.method === "GET" && singleMatch) {
        const scientist = getScientistById(db, singleMatch[1]);
        if (
          !scientist ||
          (scientist.publicationStatus !== "published" && role !== "admin")
        ) {
          return sendJson(res, 404, { error: "Scientist profile not found." });
        }
        return sendJson(res, 200, { scientist });
      }

      // Create scientist
      if (req.method === "POST" && pathname === "/api/scientists") {
        if (role !== "scientist" && role !== "admin") {
          return sendJson(res, 403, {
            error: "Scientist or Admin role is required to create profiles.",
          });
        }

        const body = await readJsonBody(req);
        const result = createScientist(db, body, role);
        if (result.errors) {
          return sendJson(res, 400, { errors: result.errors });
        }
        return sendJson(res, 201, { scientist: result.scientist });
      }

      // Update scientist or toggle publication status
      if (req.method === "PATCH" && singleMatch) {
        if (role !== "scientist" && role !== "admin") {
          return sendJson(res, 403, {
            error: "Scientist or Admin role is required to edit profiles.",
          });
        }

        const body = await readJsonBody(req);
        const result = updateScientist(db, singleMatch[1], body, role);
        if (result.notFound) {
          return sendJson(res, 404, { error: "Scientist profile not found." });
        }
        if (result.forbidden) {
          return sendJson(res, 403, { error: result.forbidden });
        }
        if (result.errors) {
          return sendJson(res, 400, { errors: result.errors });
        }
        return sendJson(res, 200, { scientist: result.scientist });
      }

      // Toggle persistent like count
      const likeMatch = pathname.match(/^\/api\/scientists\/(\d+)\/like$/);
      if (req.method === "POST" && likeMatch) {
        const body = await readJsonBody(req);
        const delta = Number(body.delta) < 0 ? -1 : 1;
        const updated = adjustLikes(db, likeMatch[1], delta);
        if (!updated) {
          return sendJson(res, 404, { error: "Scientist profile not found." });
        }
        return sendJson(res, 200, { scientist: updated });
      }

      // API fallback 404
      if (pathname.startsWith("/api/")) {
        return sendJson(res, 404, { error: "API route not found." });
      }

      // Static files for UI
      if (req.method === "GET") {
        return serveStaticFile(res, pathname);
      }

      res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Method Not Allowed");
    } catch (err) {
      if (err.message === "INVALID_JSON") {
        return sendJson(res, 400, { error: "Invalid JSON request body." });
      }
      if (err.message === "BODY_TOO_LARGE") {
        return sendJson(res, 413, { error: "Request body too large." });
      }
      return sendJson(res, 500, { error: "Internal server error." });
    }
  });

  server.on("close", () => {
    try {
      db.close();
    } catch {
      // Ignore already-closed database
    }
  });

  return { server, db };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const { server } = createAppServer();
  server.listen(port, () => {
    console.log(`Meet a Scientist server running at http://localhost:${port}`);
    console.log(`SQLite database: ${DEFAULT_DB_PATH}`);
  });
}

module.exports = { createAppServer };
