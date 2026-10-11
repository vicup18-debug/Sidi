import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The design system ships TypeScript and CSS Modules source; Next compiles it.
  transpilePackages: ["@sidi/ui"],
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
