import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["localhost", "127.0.0.1"],

  experimental: {
    // Silence the turbopack root directory warning
    turbopackRootDir: ".",
  } as Record<string, unknown>,

  async rewrites() {
    return [
      { source: "/backend/:path*", destination: "http://127.0.0.1:3000/:path*" },
    ];
  },
};

export default nextConfig;
