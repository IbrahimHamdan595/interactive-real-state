import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// Gives `next dev` access to Cloudflare bindings and .dev.vars secrets.
initOpenNextCloudflareForDev();

const nextConfig: NextConfig = {
  // cacheComponents is off: OpenNext on Cloudflare doesn't fully support it yet
  // (opennextjs-cloudflare#1318). The design uses ISR + revalidateTag instead.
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
