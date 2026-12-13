import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

// The dev server and production builds write to separate folders, so running
// `npm run build` while `npm run dev` is running does not break the dev server.
export default function config(phase: string): NextConfig {
  return { distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next" };
}
