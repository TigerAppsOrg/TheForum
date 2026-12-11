// Validate env vars at build time — throws if required vars are missing.
import "./src/env.ts";

import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server bundle for EC2 deploys (deploy/build-release.sh).
  output: "standalone",
  // Monorepo: trace workspace packages from the repo root.
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  // Keep Bun's workspace symlinks and shared packages inside Turbopack's root.
  turbopack: {
    root: path.join(import.meta.dirname, "../.."),
  },
  // Next 16.5+ `next dev` writes agent instructions into apps/web/AGENTS.md.
  // The repo keeps one AGENTS.md (identical to CLAUDE.md) at its root, so
  // don't generate a second one on every teammate's machine.
  agentRules: false,
  experimental: {
    // Avoid a cached-resolution HMR panic with Bun workspaces on Windows.
    // Turbopack still caches in memory during each dev session.
    turbopackFileSystemCacheForDev: false,
    // Same: no upgrade-reminder block in AGENTS.md.
    agentUpgrade: false,
  },
  // Allow Next.js to transpile the workspace database package (TypeScript sources)
  transpilePackages: ["@the-forum/database"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "www.figma.com",
        pathname: "/api/mcp/asset/**",
      },
      {
        protocol: "https",
        hostname: "*.s3.amazonaws.com",
      },
    ],
  },
};

export default nextConfig;
