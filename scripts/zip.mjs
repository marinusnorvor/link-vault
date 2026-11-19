// A small, dependency-free zip writer (deflate compression), used by package-extension.mjs.
// Entries are sorted and every file gets the same fixed date, so packing the same files twice
// gives a byte-identical zip (git then sees no change when nothing changed).
import { crc32, deflateRawSync } from "node:zlib"

// 1980-01-01 00:00, the earliest date the zip format can store.
const DOS_TIME = 0
const DOS_DATE = (0 << 9) | (1 << 5) | 1

/** @param {{ name: string, data: Buffer }[]} files  names use "/" and are relative to the zip root */
export function createZip(files) {
  const sorted = [...files].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  const parts = []
  const central = []
  let offset = 0

  for (const file of sorted) {
    if (!file.name || file.name.startsWith("/") || file.name.includes("\\") || file.name.split("/").includes("..")) throw new Error(`Invalid zip entry name: ${file.name}`)
    const name = Buffer.from(file.name, "utf8")
    const compressed = deflateRawSync(file.data, { level: 9 })
    const crc = crc32(file.data)

    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0) // local file header signature
    local.writeUInt16LE(20, 4) // version needed to extract (2.0)
    local.writeUInt16LE(0x0800, 6) // flags: names are UTF-8
    local.writeUInt16LE(8, 8) // compression: deflate
    local.writeUInt16LE(DOS_TIME, 10)
    local.writeUInt16LE(DOS_DATE, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(compressed.length, 18)
    local.writeUInt32LE(file.data.length, 22)
    local.writeUInt16LE(name.length, 26)
    local.writeUInt16LE(0, 28) // extra field length

    const header = Buffer.alloc(46)
    header.writeUInt32LE(0x02014b50, 0) // central directory header signature
    header.writeUInt16LE(20, 4) // version made by
    header.writeUInt16LE(20, 6) // version needed to extract
    header.writeUInt16LE(0x0800, 8)
    header.writeUInt16LE(8, 10)
    header.writeUInt16LE(DOS_TIME, 12)
    header.writeUInt16LE(DOS_DATE, 14)
    header.writeUInt32LE(crc, 16)
    header.writeUInt32LE(compressed.length, 20)
    header.writeUInt32LE(file.data.length, 24)
    header.writeUInt16LE(name.length, 28)
    // extra length, comment length, disk number, internal and external attributes: all 0
    header.writeUInt32LE(offset, 42) // where this file's local header starts

    parts.push(local, name, compressed)
    central.push(header, name)
    offset += local.length + name.length + compressed.length
  }

  const centralSize = central.reduce((total, part) => total + part.length, 0)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0) // end of central directory signature
  end.writeUInt16LE(sorted.length, 8) // entries on this disk
  end.writeUInt16LE(sorted.length, 10) // entries in total
  end.writeUInt32LE(centralSize, 12)
  end.writeUInt32LE(offset, 16) // where the central directory starts
  return Buffer.concat([...parts, ...central, end])
}
