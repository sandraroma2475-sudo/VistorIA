import { dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Lint is run separately; don't block the hackathon build on style warnings.
  eslint: { ignoreDuringBuilds: true },
  // Pin the workspace root (a stray package-lock.json exists in the home dir).
  outputFileTracingRoot: __dirname,
};

export default nextConfig;
