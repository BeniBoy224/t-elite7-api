import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'

export type CsvColumn<T> = { header: string; value: (row: T) => unknown }

/**
 * Formats a single CSV cell.
 *
 * Besides normal quoting, cells that start with = + - @ tab or carriage
 * return are prefixed with a single quote. Spreadsheet apps would otherwise
 * run them as formulas (CSV / formula injection).
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  let text: string
  if (value instanceof DateTime) {
    text = value.toISO() ?? ''
  } else if (value instanceof Date) {
    text = value.toISOString()
  } else if (typeof value === 'object') {
    text = JSON.stringify(value)
  } else {
    text = String(value)
  }

  if (/^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) {
    text = `'${text}`
  }

  if (/[",\r\n]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`
  }
  return text
}

export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const lines = [columns.map((column) => csvCell(column.header)).join(',')]
  for (const row of rows) {
    lines.push(columns.map((column) => csvCell(column.value(row))).join(','))
  }
  // A UTF-8 BOM lets Excel detect the encoding correctly.
  return '﻿' + lines.join('\r\n') + '\r\n'
}

export function sendCsv(response: HttpContext['response'], fileName: string, csv: string) {
  const safeName = fileName.replace(/[^a-zA-Z0-9_.-]/g, '_')
  const stamp = DateTime.utc().toFormat('yyyyLLdd-HHmm')
  response.header('Content-Type', 'text/csv; charset=utf-8')
  response.header('Content-Disposition', `attachment; filename="${safeName}-${stamp}.csv"`)
  return response.send(csv)
}

/** Money is stored in minor units; exports show it as a decimal. */
export function money(minor: number | null | undefined) {
  if (minor === null || minor === undefined) return ''
  return (minor / 100).toFixed(2)
}
