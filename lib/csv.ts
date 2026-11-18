// CSV helpers with protection against formula injection: a cell that starts with
// = + - @ (or a tab or carriage return) is run as a formula by spreadsheet apps, so it is
// prefixed with a single quote, which makes it plain text.

const FORMULA_START = /^[=+\-@\t\r]/

export function csvCell(value: string | number | boolean | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value)
  if (FORMULA_START.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

export function csvRows(rows: (string | number | boolean | null | undefined)[][]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n")
}
