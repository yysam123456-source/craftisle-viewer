/**
 * craftisle-viewer — Cloudflare Worker（静态资源 + 响应头控制）
 *
 * 静态文件由 Workers Static Assets 提供（dist/ 由 scripts/build-cf.sh 生成），
 * 本脚本只做三件事：
 *   1. 给所有响应补上安全响应头（原有 _headers 的 /* 规则）
 *   2. 给 /assets/* 与 /vendor/* 加 CORS（允许主站 craftisle.com / www.craftisle.com 跨域读取，
 *      保持与迁移前 _headers 一致）
 *   3. 给首页 HTML 加 no-store，确保 postMessage 协议版本即时更新
 */
const CORS_ORIGINS = new Set([
  "https://www.craftisle.com",
  "https://craftisle.com",
]);

function corsHeaders(origin) {
  const headers = new Headers();
  if (origin && CORS_ORIGINS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }
  headers.set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type, X-Requested-With");
  return headers;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "OPTIONS") {
      const headers = corsHeaders(request.headers.get("Origin"));
      headers.set("Access-Control-Max-Age", "86400");
      return new Response(null, { status: 204, headers });
    }

    // html_handling=none：/ 需要显式映射到 /index.html
    let assetRequest = request;
    if (request.method === "GET" || request.method === "HEAD") {
      if (path === "/") {
        const u = new URL(request.url);
        u.pathname = "/index.html";
        assetRequest = new Request(u.toString(), request);
      }
    }

    let assetResponse = await env.ASSETS.fetch(assetRequest);

    // 兼容无后缀访问（/pdf-viewer → /pdf-viewer.html），与迁移前体验一致
    if (assetResponse.status === 404 && !/\.[^/]+$/.test(path) && !path.startsWith("/api/")) {
      const u = new URL(request.url);
      u.pathname = path.replace(/\/$/, "") + ".html";
      const fallback = await env.ASSETS.fetch(new Request(u.toString(), request));
      if (fallback.status === 200) assetResponse = fallback;
    }
    const headers = new Headers(assetResponse.headers);

    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

    if (path.startsWith("/assets/") || path.startsWith("/vendor/")) {
      const origin = request.headers.get("Origin");
      if (origin && CORS_ORIGINS.has(origin)) {
        headers.set("Access-Control-Allow-Origin", origin);
        if (headers.has("Vary")) {
          if (!headers.get("Vary").includes("Origin")) headers.set("Vary", headers.get("Vary") + ", Origin");
        } else {
          headers.set("Vary", "Origin");
        }
      }
      headers.set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
      headers.set("Access-Control-Allow-Headers", "Content-Type, X-Requested-With");
      headers.set("Cache-Control", "public, max-age=604800");
    }

    if (path === "/" || path === "/index.html") {
      headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
    }

    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers,
    });
  },
};