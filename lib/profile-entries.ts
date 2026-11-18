import { z } from "zod"

// A saved answer on the Profile & answers page.
export const profileEntrySchema = z.object({
  label: z.string().trim().min(1, "Add a title.").max(200, "Keep the title under 200 characters."),
  body: z.string().trim().min(1, "Write your answer first.").max(20000, "Keep the answer under 20,000 characters."),
  category: z.string().trim().max(50).nullish().transform((value) => value || null),
})

export type ProfileEntryInput = z.input<typeof profileEntrySchema>
