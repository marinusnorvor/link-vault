// Deletes leftover RLS test users (rls-test-<16 hex>@example.com), for example after a
// killed `npm run test:rls`. Touches no other user. Run with: npm run test:rls:cleanup
import { adminClient, deleteTestUser, listLeftoverTestUsers, loadRlsEnv } from "../supabase/tests/setup.mjs"

try {
  const admin = adminClient(loadRlsEnv())
  const leftovers = await listLeftoverTestUsers(admin)
  if (leftovers.length === 0) {
    console.log("No leftover RLS test users.")
  }
  for (const user of leftovers) {
    const result = await deleteTestUser(admin, user.id)
    if (result.deleted) console.log(`Deleted ${result.email}`)
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "Cleanup failed.")
  process.exit(1)
}
