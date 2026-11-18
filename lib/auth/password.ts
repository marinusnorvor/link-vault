import { z } from "zod"

// New passwords: at least 8 characters, at most 72 (the bcrypt limit Supabase Auth uses).
export const newPasswordSchema = z.string().min(8, "Use at least 8 characters.").max(72, "Use at most 72 characters.")
