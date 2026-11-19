import { crc32, inflateRawSync } from "node:zlib"
import { describe, expect, it } from "vitest"
import { createZip } from "./zip.mjs"

// Reads a zip back through its central directory, the way unzip tools do.
function readZip(zip: Buffer) {
  const end = zip.length - 22
  expect(zip.readUInt32LE(end)).toBe(0x06054b50)
  const count = zip.readUInt16LE(end + 10)
  let position = zip.readUInt32LE(end + 16)
  const files: { name: string; data: Buffer }[] = []
  for (let index = 0; index < count; index++) {
    expect(zip.readUInt32LE(position)).toBe(0x02014b50)
    const crc = zip.readUInt32LE(position + 16)
    const compressedSize = zip.readUInt32LE(position + 20)
    const size = zip.readUInt32LE(position + 24)
    const nameLength = zip.readUInt16LE(position + 28)
    const localOffset = zip.readUInt32LE(position + 42)
    const name = zip.toString("utf8", position + 46, position + 46 + nameLength)
    expect(zip.readUInt32LE(localOffset)).toBe(0x04034b50)
    const dataStart = localOffset + 30 + zip.readUInt16LE(localOffset + 26) + zip.readUInt16LE(localOffset + 28)
    const data = inflateRawSync(zip.subarray(dataStart, dataStart + compressedSize))
    expect(data.length).toBe(size)
    expect(crc32(data)).toBe(crc)
    files.push({ name, data })
    position += 46 + nameLength
  }
  return files
}

describe("createZip", () => {
  const files = [
    { name: "manifest.json", data: Buffer.from('{"version":"1.2.3"}\n') },
    { name: "icons/icon-16.png", data: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3]) },
    { name: "assets/popup.js", data: Buffer.from("console.log('hello')\n".repeat(200)) },
  ]

  it("round-trips every file, with manifest.json at the root", () => {
    const back = readZip(createZip(files))
    expect(back.map((file) => file.name)).toEqual(["assets/popup.js", "icons/icon-16.png", "manifest.json"])
    for (const file of files) expect(back.find((entry) => entry.name === file.name)?.data.equals(file.data)).toBe(true)
  })

  it("is byte-identical for the same files in any order", () => {
    expect(createZip(files).equals(createZip([...files].reverse()))).toBe(true)
  })

  it("refuses entry names that could escape the folder", () => {
    for (const name of ["../evil.js", "/abs.js", "a\\b.js", ""]) expect(() => createZip([{ name, data: Buffer.from("x") }])).toThrow()
  })
})
