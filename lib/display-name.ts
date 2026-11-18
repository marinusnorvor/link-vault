import { z } from "zod"

export const DISPLAY_NAME_MAX = 100

// Trimmed, at most 100 characters. Empty means "no name" and is stored as null.
export const displayNameSchema = z
  .string()
  .trim()
  .max(DISPLAY_NAME_MAX, `Use at most ${DISPLAY_NAME_MAX} characters.`)
  .transform((value) => (value === "" ? null : value))
