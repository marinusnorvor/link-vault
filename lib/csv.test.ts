import { describe, expect, it } from "vitest"
import { csvCell, csvRows } from "./csv"

describe("csvCell", () => {
  it("quotes every cell and doubles inner quotes", () => {
    expect(csvCell('He said "hi", then left')).toBe('"He said ""hi"", then left"')
    expect(csvCell(null)).toBe('""')
    expect(csvCell(42)).toBe('"42"')
  })

  it("neutralizes cells that a spreadsheet would run as a formula", () => {
    expect(csvCell("=HYPERLINK(\"http://evil\",\"x\")")).toBe('"\'=HYPERLINK(""http://evil"",""x"")"')
    expect(csvCell("+1+1")).toBe('"\'+1+1"')
    expect(csvCell("-2+3")).toBe('"\'-2+3"')
    expect(csvCell("@SUM(A1)")).toBe('"\'@SUM(A1)"')
    expect(csvCell("\t=1")).toBe('"\'\t=1"')
    expect(csvCell("\r=1")).toBe('"\'\r=1"')
  })

  it("leaves ordinary text alone", () => {
    expect(csvCell("Reading list")).toBe('"Reading list"')
    expect(csvCell("https://example.com/?a=1")).toBe('"https://example.com/?a=1"')
    expect(csvCell("a=b")).toBe('"a=b"')
  })
})

describe("csvRows", () => {
  it("joins cells with commas and rows with CRLF", () => {
    expect(csvRows([["a", "b"], ["=x", null]])).toBe('"a","b"\r\n"\'=x",""')
  })
})
