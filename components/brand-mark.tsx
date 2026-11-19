import Image from "next/image"

// The Link Vault logo (public/icon.svg). Decorative: the "link vault" text next to it carries the name.
export function BrandMark({ size, className = "" }: { size: number; className?: string }) {
  return <Image src="/icon.svg" alt="" width={size} height={size} priority className={`shrink-0 ${className}`} />
}
