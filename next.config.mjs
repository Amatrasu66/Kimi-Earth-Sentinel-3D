/**
 * T1.2 security headers + report-only CSP.
 *
 * Built from the app's ACTUAL resource requirements (verified in source):
 * - scripts: Next.js App Router emits inline bootstrap/hydration scripts, so
 *   `script-src` needs 'unsafe-inline' until a nonce-based setup lands.
 *   No `unsafe-eval` anywhere (three/R3F production builds don't eval).
 * - styles: single Tailwind CSS file, no runtime <style> injection found.
 * - images: self-hosted `/textures/*` only (three TextureLoader, same-origin).
 * - connections: client calls same-origin `/api/v1` only (services/api.ts).
 *   Upstream hosts (USGS/EONET/GIBS/Open-Meteo/AirNow/FIRMS) are fetched
 *   SERVER-side, so browsers never need them in connect-src/img-src.
 * - fonts: system stack, no external @font-face/@import found.
 * - workers / blob: / data: URLs: none found in src — NOT allow-listed.
 *   If report-only console output later proves a need, extend deliberately.
 * - GIBS tile hosts: the UI never loads them today (gibsTileUrl is only a
 *   builder + test). T2.8 extends img-src when real imagery ships.
 *
 * Report-Only on purpose: switching to enforcing is a separate, later task
  * after zero violations are observed across all layers and both renderers.
  *
  * CSP-1: `upgrade-insecure-requests` is deliberately NOT in this
  * report-only policy — browsers ignore that directive outside an enforced
  * policy, so shipping it here only produces a permanent console warning
  * with zero protection. It is reserved for the future enforced policy.
  */
import { fileURLToPath } from "node:url";

const cspDirectives = [
  "default-src 'self'",
  // Next.js App Router requires inline scripts (no nonce plumbing yet).
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self'",
  "img-src 'self'",
  "connect-src 'self'",
  "font-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  {
    key: "Content-Security-Policy-Report-Only",
    value: cspDirectives,
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=(), magnetometer=(), gyroscope=(), accelerometer=()",
  },
  { key: "X-Frame-Options", value: "DENY" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    // One rule for every route: `/`, `/api/*`, and static/texture assets.
    // Headers only — response bodies (incl. the { success, data, meta }
    // envelope) are untouched.
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  webpack(config) {
    // Phase 2 defect repair (2026-10-15): `@cesium/engine` statically
    // imports `@spz-loader/core`, whose dist breaks the production
    // minified chunk with a parse-time SyntaxError in real browsers (see
    // `src/components/globe/cesiumSpzLoaderStub.ts`). Exact-match alias so
    // nothing else is redirected; the PoC loads zero SPZ models, so the
    // stub is linked but never called. Revisit if splat rendering lands.
    config.resolve.alias = {
      ...config.resolve.alias,
      "@spz-loader/core$": fileURLToPath(
        new URL(
          "./src/components/globe/cesiumSpzLoaderStub.ts",
          import.meta.url,
        ),
      ),
    };
    return config;
  },
};

export default nextConfig;
