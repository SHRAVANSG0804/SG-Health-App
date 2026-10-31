import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Reference-image uploads (Vercel caps request bodies at 4.5 MB)
    serverActions: { bodySizeLimit: "4mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
