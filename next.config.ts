import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// Gives `next dev` access to Cloudflare bindings and .dev.vars secrets.
initOpenNextCloudflareForDev();

const nextConfig: NextConfig = {
  // cacheComponents is off: OpenNext on Cloudflare doesn't fully support it yet
  // (opennextjs-cloudflare#1318). The design uses ISR + revalidateTag instead.
  async redirects() {
    return [{ source: "/", destination: "/en", permanent: false }];
  },
  images: { formats: ["image/avif", "image/webp"], deviceSizes: [960, 1920, 3840] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default createNextIntlPlugin()(nextConfig);
