// Custom Cloudflare Worker entrypoint wrapping OpenNext's generated worker.
// Proxies /api/v1/*, /hubs/realtime*, and /api/laravel/* directly to ROUTINE_BACKEND_URL
// with the upstream Host header so reverse-proxied backends (like Render) route cleanly.

import openNextWorker from "./.open-next/worker.js";

interface WorkerEnv {
  ROUTINE_BACKEND_URL?: string;
  [key: string]: unknown;
}

const PROXY_PREFIXES = ["/api/v1/", "/hubs/realtime", "/api/laravel/"];

const worker = {
  async fetch(request: Request, env: WorkerEnv, ctx: unknown): Promise<Response> {
    const url = new URL(request.url);
    const shouldProxy = PROXY_PREFIXES.some(
      (prefix) => url.pathname === prefix || url.pathname.startsWith(prefix)
    );

    if (shouldProxy && env.ROUTINE_BACKEND_URL) {
      const backendBase = env.ROUTINE_BACKEND_URL.replace(/\/$/, "");
      const targetPath = url.pathname.startsWith("/api/laravel/")
        ? `/api/v1/${url.pathname.slice("/api/laravel/".length)}`
        : url.pathname;
      const targetUrl = `${backendBase}${targetPath}${url.search}`;

      const headers = new Headers(request.headers);
      // Strip host/proxy routing headers so Render's edge routes strictly by ROUTINE_BACKEND_URL.
      headers.delete("host");
      headers.delete("x-forwarded-host");
      headers.delete("cf-connecting-ip");
      headers.delete("cf-ipcountry");
      headers.delete("cf-ray");
      headers.delete("cf-visitor");
      headers.delete("cf-worker");
      headers.set("x-forwarded-proto", url.protocol.replace(":", ""));

      const init: RequestInit = {
        method: request.method,
        headers,
        redirect: "manual",
      };
      if (request.method !== "GET" && request.method !== "HEAD") {
        init.body = request.body;
      }

      return fetch(targetUrl, init);
    }

    return openNextWorker.fetch(request, env, ctx);
  },

  async scheduled(
    _controller: unknown,
    env: WorkerEnv,
    ctx: { waitUntil: (promise: Promise<unknown>) => void }
  ): Promise<void> {
    if (!env.ROUTINE_BACKEND_URL) return;
    const liveUrl = `${env.ROUTINE_BACKEND_URL.replace(/\/$/, "")}/health/live`;
    ctx.waitUntil(
      fetch(liveUrl, { method: "GET" }).catch(() => {
        // Ignore transient wakeup errors; Render boots on the request and the next tick confirms.
      })
    );
  },
};

export default worker;
