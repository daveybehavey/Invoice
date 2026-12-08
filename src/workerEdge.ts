import { injectRouteSeoHtml } from "./seo/routeSeo.js";

export interface WorkerAssetsBinding {
  fetch(request: Request | string): Promise<Response>;
}

export interface WorkerFetchEnv {
  ASSETS?: WorkerAssetsBinding;
  [key: string]: unknown;
}

export interface NodeFetchHandler {
  fetch(request: Request, env: unknown, ctx: unknown): Response | Promise<Response>;
}

const APEX_HOST = "notebill.app";
const WWW_HOST = "www.notebill.app";

function isNodeApiRoute(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/") || pathname === "/health";
}

/**
 * Builds the Cloudflare Worker fetch handler that enforces www -> apex 301
 * redirects before static assets and injects route-specific SEO tags into
 * served HTML responses.
 */
export function createWorkerHandler(nodeHandler: NodeFetchHandler) {
  return {
    async fetch(request: Request, env: WorkerFetchEnv, ctx?: unknown): Promise<Response> {
      const url = new URL(request.url);

      if (url.hostname.toLowerCase() === WWW_HOST) {
        const location = `https://${APEX_HOST}${url.pathname}${url.search}`;
        return new Response(null, {
          status: 301,
          headers: {
            Location: location
          }
        });
      }

      if (isNodeApiRoute(url.pathname) || (request.method !== "GET" && request.method !== "HEAD")) {
        return nodeHandler.fetch(request, env, ctx);
      }

      if (env?.ASSETS) {
        const assetResponse = await env.ASSETS.fetch(request);
        const contentType = assetResponse.headers.get("content-type") ?? "";
        if (request.method === "GET" && contentType.toLowerCase().includes("text/html")) {
          const rawHtml = await assetResponse.text();
          const rewrittenHtml = injectRouteSeoHtml(rawHtml, url.pathname);
          const headers = new Headers(assetResponse.headers);
          headers.delete("content-length");
          return new Response(rewrittenHtml, {
            status: assetResponse.status,
            statusText: assetResponse.statusText,
            headers
          });
        }
        return assetResponse;
      }

      return nodeHandler.fetch(request, env, ctx);
    }
  };
}
