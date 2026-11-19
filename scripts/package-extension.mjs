// npm run ext:package
// Builds the extension for the production app and zips it for invited friends to download:
//   public/downloads/link-vault-extension.zip   the contents of extension/dist (manifest.json at the root)
//   public/downloads/link-vault-extension.json  { version, size, sha256 }, shown on the /extension page
// Release: change the extension, bump EXTENSION_VERSION in extension/vite.config.mts, run this, commit both files.
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { dirname, join, relative, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { createZip } from "./zip.mjs"

const PRODUCTION_SITE_URL = "https://link-vault-khaki.vercel.app"

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const distDir = join(repoRoot, "extension", "dist")
const outDir = join(repoRoot, "public", "downloads")

// 1. Build. A variable set here wins over the value in .env.local, which is not changed.
console.log(`Building the extension for ${PRODUCTION_SITE_URL} ...`)
execFileSync(process.execPath, [join(repoRoot, "node_modules", "vite", "bin", "vite.js"), "build", "--config", "extension/vite.config.mts", "--logLevel", "warn"], {
  cwd: repoRoot,
  stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_SITE_URL: PRODUCTION_SITE_URL },
})

// 2. Check the result before publishing it.
const manifest = JSON.parse(readFileSync(join(distDir, "manifest.json"), "utf8"))
if (typeof manifest.version !== "string" || !/^\d+(\.\d+){0,3}$/.test(manifest.version)) throw new Error(`Unexpected version in manifest.json: ${manifest.version}`)
if (JSON.stringify(manifest.host_permissions) !== JSON.stringify([`${PRODUCTION_SITE_URL}/*`])) throw new Error(`manifest.json does not point at ${PRODUCTION_SITE_URL}: ${JSON.stringify(manifest.host_permissions)}`)

// 3. Zip every file in extension/dist, with paths relative to it.
function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? listFiles(join(dir, entry.name)) : [join(dir, entry.name)]))
}
const files = listFiles(distDir).map((path) => ({ name: relative(distDir, path).split(sep).join("/"), data: readFileSync(path) }))
const zip = createZip(files)

mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, "link-vault-extension.zip"), zip)
const info = { version: manifest.version, size: zip.length, sha256: createHash("sha256").update(zip).digest("hex") }
writeFileSync(join(outDir, "link-vault-extension.json"), `${JSON.stringify(info, null, 2)}\n`)

console.log(`Packaged Link Vault extension ${info.version}: ${files.length} files, ${(zip.length / 1024).toFixed(0)} kB`)
console.log("  public/downloads/link-vault-extension.zip")
console.log("  public/downloads/link-vault-extension.json")
console.log("Commit both files, then push to publish the new version.")
