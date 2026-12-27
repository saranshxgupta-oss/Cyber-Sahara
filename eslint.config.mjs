import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
export default defineConfig([...nextVitals, ...nextTs, globalIgnores([".temp/**", ".next/**", ".next-phase3*/**", ".next-close/**", ".next-phase2/**", ".next-verify/**", ".next-gemini/**", "out/**", "next-env.d.ts"])]);






