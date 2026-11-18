/// <reference types="vite/client" />

// Public values bundled into the extension at build time (from the repository's .env files).
interface ImportMetaEnv {
  readonly NEXT_PUBLIC_SUPABASE_URL: string
  readonly NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: string
  readonly NEXT_PUBLIC_SITE_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
