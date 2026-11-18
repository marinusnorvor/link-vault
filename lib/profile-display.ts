// The signed-in user's profile as the UI needs it, plus pure helpers for showing it.

export type CurrentProfile = {
  id: string
  email: string
  displayName: string | null
  username: string | null
  timezone: string
  emailReminders: boolean
}

// Name to show: the display name, or the email when no name is set.
export function shownName(profile: Pick<CurrentProfile, "displayName" | "email">): string {
  return profile.displayName?.trim() || profile.email
}

// Up to two initials from the display name, or the first letter of the email.
export function initials(profile: Pick<CurrentProfile, "displayName" | "email">): string {
  const words = profile.displayName?.trim().split(/\s+/).filter(Boolean) ?? []
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words.slice(0, 1)
  const fromName = letters.map((word) => Array.from(word)[0]).join("")
  return (fromName || Array.from(profile.email)[0] || "?").toUpperCase()
}

// "Ana's workspace" from the first word of the display name; "Your workspace" without a name.
export function workspaceLabel(profile: Pick<CurrentProfile, "displayName">): string {
  const first = profile.displayName?.trim().split(/\s+/)[0]
  if (!first) return "Your workspace"
  return first.endsWith("s") ? `${first}' workspace` : `${first}'s workspace`
}
