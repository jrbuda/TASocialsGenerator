#!/usr/bin/env node
/**
 * Zero-dependency local dev server for the Archives Graphic Generator.
 *
 * Serves the repo root as static files and exposes the same-origin proxy routes
 * the production site uses, so the app can be tested without Live Server CORS
 * failures:
 *
 *   /api-proxy/<restricted API path>  -> https://thearchiveslol.com/<path>
 *   /logo-proxy/thearchiveslol.com/* -> https://thearchiveslol.com/*
 *
 * Usage:
 *   node tools/dev-server.mjs
 *   PORT=8081 node tools/dev-server.mjs
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const API_ORIGIN = "https://thearchiveslol.com";
const PORT = Number(process.env.PORT) || 8080;

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp"
};

// Mirrors the path and query allowlist proposed for production.
const API_PATH = /^\/(?:api\/tournaments|api\/seasons\/config|api\/tournament\/\d+\/(?:matches|standings)|api\/match\/[A-Za-z0-9_]+|icons\/[A-Za-z0-9_]+\.png)$/;
const API_QUERY = /^(?:year=\d{4}|limit=100&offset=\d+)?$/;
const LOGO_PROXY_HOST = /^(?:www\.)?thearchiveslol\.com\//;

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    "cache-control": "no-store",
    "content-type": "text/plain; charset=utf-8",
    ...headers
  });
  res.end(body);
}

async function proxy(res, target) {
  try {
    const upstream = await fetch(target, { method: "GET" });
    const body = Buffer.from(await upstream.arrayBuffer());
    res.writeHead(upstream.status, {
      "cache-control": "no-store",
      "content-type": upstream.headers.get("content-type") || "application/octet-stream"
    });
    res.end(body);
  } catch (error) {
    send(res, 502, `Local dev proxy could not reach ${target}: ${error.message}\n`);
  }
}

function serveStatic(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    send(res, 405, "Method not allowed.\n", { allow: "GET, HEAD" });
    return;
  }

  let relative;
  try {
    relative = decodeURIComponent(pathname === "/" ? "/index.html" : pathname);
  } catch {
    send(res, 400, "Bad path.\n");
    return;
  }

  const file = path.resolve(ROOT, `.${relative}`);
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
    send(res, 403, "Forbidden.\n");
    return;
  }

  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    send(res, 404, "Not found.\n");
    return;
  }
  if (!stat.isFile()) {
    send(res, 404, "Not found.\n");
    return;
  }

  res.writeHead(200, {
    "cache-control": "no-store",
    "content-length": stat.size,
    "content-type": MIME_TYPES[path.extname(file).toLowerCase()] || "application/octet-stream"
  });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "127.0.0.1"}`);
  const { pathname } = url;

  if (pathname.startsWith("/api-proxy/")) {
    if (req.method !== "GET") {
      send(res, 405, "The local API proxy only supports GET.\n", { allow: "GET" });
      return;
    }
    const upstreamPath = pathname.slice("/api-proxy".length);
    if (!API_PATH.test(upstreamPath)) {
      send(res, 404, "That upstream path is not allowlisted by the dev proxy.\n");
      return;
    }
    if (!API_QUERY.test(url.search.slice(1))) {
      send(res, 400, "That upstream query is not allowlisted by the dev proxy.\n");
      return;
    }
    await proxy(res, `${API_ORIGIN}${upstreamPath}${url.search}`);
    return;
  }

  if (pathname.startsWith("/logo-proxy/")) {
    if (req.method !== "GET") {
      send(res, 405, "The local logo proxy only supports GET.\n", { allow: "GET" });
      return;
    }
    const match = pathname.match(/^\/logo-proxy\/(.*)$/);
    const targetPath = match?.[1] || "";
    if (!LOGO_PROXY_HOST.test(targetPath)) {
      send(res, 403, "The local logo proxy only allows the Archives host.\n");
      return;
    }
    const upstreamPath = targetPath.slice(targetPath.indexOf("/"));
    if (upstreamPath.startsWith("/api/") && !API_PATH.test(upstreamPath)) {
      send(res, 404, "That upstream API path is not allowlisted by the dev proxy.\n");
      return;
    }
    if (upstreamPath.startsWith("/api/") && !API_QUERY.test(url.search.slice(1))) {
      send(res, 400, "That upstream API query is not allowlisted by the dev proxy.\n");
      return;
    }
    await proxy(res, `https://${targetPath}${url.search}`);
    return;
  }

  serveStatic(req, res, pathname);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Archives Graphic Generator dev server`);
  console.log(`  http://127.0.0.1:${PORT}/`);
  console.log(`  API proxy:  /api-proxy/...`);
  console.log(`  Logo proxy: /logo-proxy/thearchiveslol.com/...`);
});
