import { resolve } from "node:path";
import type { NextConfig } from "next";

// The API runs as its own service. The browser only ever talks to this origin: /api/v1 and /media
// are passed through to the API, so cookies stay first-party and no API address is exposed.
const API = process.env.API_INTERNAL_URL ?? "http://localhost:4090";

const config: NextConfig = {
  // The browser tests build a second copy (pointed at their own API) next to the normal one.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Docker images use the standalone server (deploy/Dockerfile sets NEXT_OUTPUT=standalone).
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" as const } : {}),
  // The repository folder: the workspace packages and the one lockfile live there.
  // (next build and next start run inside apps/web.)
  outputFileTracingRoot: resolve(process.cwd(), "../.."),
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  transpilePackages: ["@toyverse/shared", "@toyverse/toys3d"],
  experimental: { optimizePackageImports: ["three", "@react-three/drei", "motion"] },
  async rewrites() {
    return [
      { source: "/api/v1/:path*", destination: `${API}/api/v1/:path*` },
      { source: "/media/:path*", destination: `${API}/media/:path*` },
    ];
  },
  async headers() {
    const longCache = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Camera only for this site: some phones' AR viewers ask for it.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
        ],
      },
      // Library models and posters are rebuilt with new contents only on a new release.
      { source: "/models/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
      { source: "/library/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
      { source: "/three/:file*", headers: longCache },
    ];
  },
};

export default config;
