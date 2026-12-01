import Papa from 'papaparse'
import type { Origin } from './model'

export type RawRow = { origin: Origin; cells: readonly string[]; problems: readonly string[] }
export type CsvFile = {
  id: string
  name: string
  text: string
  delimiter: string
  headers: readonly string[]
  headerLine: number
  rows: readonly RawRow[]
  problems: readonly string[]
}

function detectDelimiter(text: string): { value: string; ambiguous: boolean } {
  const guess = Papa.parse<string[]>(text, {
    delimitersToGuess: [',', ';'], skipEmptyLines: 'greedy', preview: 1,
  })
  if (!guess.errors.some(error => error.code === 'UndetectableDelimiter')) {
    return { value: guess.meta.delimiter, ambiguous: false }
  }
  const matches = [',', ';'].filter(delimiter => {
    const { data } = Papa.parse<string[]>(text, { delimiter, skipEmptyLines: 'greedy', preview: 1 })
    return (data[0]?.length ?? 0) > 1
  })
  return { value: matches[0] ?? ',', ambiguous: matches.length > 1 }
}

export function readCsv(id: string, name: string, text: string, delimiter?: ',' | ';'): CsvFile {
  const source = text.replace(/^\uFEFF/, '')
  const rows: RawRow[] = []
  const problems: string[] = []
  let headers: string[] | undefined
  let headerLine = 1
  const detected = delimiter ? { value: delimiter, ambiguous: false } : detectDelimiter(source)
  if (detected.ambiguous) problems.push('Confirmá si el delimitador es coma o punto y coma.')
  let cursor = 0
  let line = 1

  Papa.parse<string[]>(source, {
    delimiter: detected.value,
    step(result) {
      const start = line
      const end = result.meta.cursor
      line += (source.slice(cursor, end).match(/\r\n|\r|\n/g) ?? []).length
      cursor = end
      const errors = result.errors.map(error => error.message)
      const cells = result.data
      if (cells.length === 1 && !cells[0].trim() && errors.length === 0) return
      if (!headers) {
        headers = cells
        headerLine = start
        problems.push(...errors)
        return
      }
      if (cells.length !== headers.length) {
        errors.push(`Se esperaban ${headers.length} columnas y se encontraron ${cells.length}.`)
      }
      rows.push({ origin: { fileId: id, file: name, line: start }, cells, problems: errors })
    },
  })

  return { id, name, text, delimiter: detected.value, headers: headers ?? [], headerLine, rows, problems }
}
