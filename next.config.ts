import type { NextConfig } from "next";
import { blobHost } from "./src/lib/content/blob-host";

// Images uploaded from the admin live in the owner's file store: the only
// remote host the site fetches and resizes images from.
const store = blobHost();

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: store ? [{ protocol: "https", hostname: store }] : [],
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
