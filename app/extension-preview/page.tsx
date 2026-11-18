import type { Metadata } from "next"
import { LinkVaultPopup } from "@/components/link-vault-popup"

export const metadata: Metadata = {
  title: "Extension preview · Link Vault",
}

// Development preview of the browser extension popup (see docs/ARCHITECTURE.md, "Extension").
export default function ExtensionPreviewPage() {
  return <LinkVaultPopup />
}
