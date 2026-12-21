import db from '@adonisjs/lucid/services/db'

/**
 * Every different value already typed into a free-text column (e.g. each
 * supplier on products), trimmed, case-insensitively de-duplicated and sorted,
 * for the pick lists in the apps. When spellings differ only in case, the
 * capitalised one wins (byte order), whatever the database's collation is.
 */
export async function distinctNames(table: string, column: string): Promise<string[]> {
  const rows: { name: string }[] = await db
    .from(table)
    .whereNotNull(column)
    .whereRaw(`TRIM(??) <> ''`, [column])
    .select(db.raw('MIN(TRIM(??) COLLATE "C") as name', [column]))
    .groupByRaw('LOWER(TRIM(??))', [column])
  return rows.map((r) => r.name).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
}
