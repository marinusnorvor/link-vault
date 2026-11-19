// Builds the Chrome/Edge extension (Manifest V3) into extension/dist.
//   npm run ext:build      one build
//   npm run ext:watch      rebuild on every change
// Uses the web app's dependencies and UI components. Only NEXT_PUBLIC_ variables from the
// repository's .env files are visible to the extension (they are public by design); the secret
// key can never be bundled.
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { defineConfig, loadEnv, type Plugin } from "vite"

// Bump this for every release (see "Releasing a new version" in extension/README.md).
// Chrome and Edge accept one to four dot-separated numbers.
const EXTENSION_VERSION = "1.0.0"

const extensionRoot = resolve(import.meta.dirname)
const repoRoot = resolve(extensionRoot, "..")

function requireEnv(env: Record<string, string>, name: string): string {
  const value = env[name]
  if (!value) throw new Error(`${name} is not set. Add it to .env.local (see .env.example) before building the extension.`)
  return value
}

// Writes manifest.json and copies the icons from extension/icons. Permissions are the minimum the popup needs:
// activeTab + scripting to read the current page's meta tags when the user opens the popup,
// storage to keep the session, and host access only to the app's own origin.
function manifest(appOrigin: string): Plugin {
  return {
    name: "linkvault-manifest",
    generateBundle() {
      // Logo PNGs in the sizes Chrome and Edge use (toolbar, extensions page, store-style views).
      const icons: Record<string, string> = {}
      for (const size of [16, 32, 48, 128]) {
        icons[size] = `icons/icon-${size}.png`
        this.emitFile({ type: "asset", fileName: icons[size], source: readFileSync(resolve(extensionRoot, icons[size])) })
      }
      const json = {
        manifest_version: 3,
        name: "Link Vault",
        version: EXTENSION_VERSION,
        description: "Save the page you are on to your Link Vault, and find your saved links.",
        action: { default_popup: "popup.html", default_title: "Save to Link Vault", default_icon: { "16": icons[16], "32": icons[32], "48": icons[48] } },
        icons,
        permissions: ["activeTab", "scripting", "storage"],
        host_permissions: [`${appOrigin}/*`],
      }
      this.emitFile({ type: "asset", fileName: "manifest.json", source: `${JSON.stringify(json, null, 2)}\n` })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, repoRoot, "NEXT_PUBLIC_")
  requireEnv(env, "NEXT_PUBLIC_SUPABASE_URL")
  requireEnv(env, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY")
  const appOrigin = new URL(requireEnv(env, "NEXT_PUBLIC_SITE_URL")).origin

  return {
    root: extensionRoot,
    base: "./",
    envDir: repoRoot,
    envPrefix: "NEXT_PUBLIC_",
    resolve: { tsconfigPaths: true },
    plugins: [manifest(appOrigin)],
    build: {
      outDir: resolve(extensionRoot, "dist"),
      emptyOutDir: true,
      // The popup loads from disk, so one ~500 kB bundle is fine.
      chunkSizeWarningLimit: 800,
      rolldownOptions: {
        input: resolve(extensionRoot, "popup.html"),
        // Shared components carry Next.js "use client" markers, which mean nothing in the popup.
        onLog(level, log, handler) {
          if (log.code === "MODULE_LEVEL_DIRECTIVE") return
          handler(level, log)
        },
      },
    },
  }
})
