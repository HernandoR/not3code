// Fork-owned: the fork shares `~/.not3` with the Tauri client, whose pinned Ferrum refuses a database
// migrated past `database_migration` in its ferrum.pin.toml. Pure so fork/check.ts and the tests share it.

const MIGRATION_ENTRY = /^\s*\[(\d+),\s*"[^"]+",\s*Migration\d+\],/gm;

/** Returns a failure message, or null when the highest migration id is within the ceiling. */
export function checkMigrationCeiling(migrationsSource: string, ceiling: number): string | null {
  const ids = Array.from(migrationsSource.matchAll(MIGRATION_ENTRY), (match) => Number(match[1]));
  if (ids.length === 0) {
    return "no migration ids found in apps/server/src/persistence/Migrations.ts (did its entry format change? update MIGRATION_ENTRY in fork/migration-ceiling.ts)";
  }
  const head = Math.max(...ids);
  if (head > ceiling) {
    return `server migration head ${head} is above the ceiling ${ceiling} (fork/migration-ceiling.json): raise the Tauri client's Ferrum pin to support migration ${head} before the ceiling can move`;
  }
  return null;
}
