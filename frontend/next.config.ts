import type { NextConfig } from "next";

const config: NextConfig = {
  // Stops Next.js from looking for lockfiles outside this folder.
  turbopack: { root: import.meta.dirname },
};

export default config;
