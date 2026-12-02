import type { AmountFormat } from './mapping'

const months = [
  ['ene', 'enero'], ['feb', 'febrero'], ['mar', 'marzo'], ['abr', 'abril'],
  ['may', 'mayo'], ['jun', 'junio'], ['jul', 'julio'], ['ago', 'agosto'],
  ['sep', 'sept', 'septiembre', 'set', 'setiembre'], ['oct', 'octubre'],
  ['nov', 'noviembre'], ['dic', 'diciembre'],
]

function month(value: string): number {
  return /^\d{2}$/.test(value)
    ? Number(value)
    : months.findIndex(names => names.includes(value.toLowerCase())) + 1
}

function two(value: number): string {
  return String(value).padStart(2, '0')
}

export function normalizeDate(value: string): string | undefined {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  const regional = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
    ?? /^(\d{2})-([a-z]+)-(\d{4})$/i.exec(value)
  if (!iso && !regional) return
  const [year, monthText, dayText] = iso ? iso.slice(1) : regional!.slice(1).reverse()
  const yearNumber = Number(year)
  const monthNumber = month(monthText)
  const day = Number(dayText)
  const leap = yearNumber % 4 === 0 && (yearNumber % 100 !== 0 || yearNumber % 400 === 0)
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if (yearNumber && day >= 1 && day <= days[monthNumber - 1]) {
    return `${year}-${two(monthNumber)}-${two(day)}`
  }
}

export function normalizePeriod(value: string): string | undefined {
  const iso = /^(\d{4})-(\d{2})$/.exec(value)
  const regional = /^(\d{2})\/(\d{4})$/.exec(value) ?? /^([a-z]+)-(\d{4})$/i.exec(value)
  if (!iso && !regional) return
  const [year, monthText] = iso ? iso.slice(1) : regional!.slice(1).reverse()
  const monthNumber = month(monthText)
  if (Number(year) && monthNumber >= 1 && monthNumber <= 12) {
    return `${year}-${two(monthNumber)}`
  }
}

export function normalizeDocument(value: string): string {
  return value.trim().toUpperCase().replace(
    /^([A-Z]+-)?(\d{1,3}(?:\.\d{3})+)$/,
    (_, prefix = '', digits: string) => prefix + digits.replaceAll('.', ''),
  )
}

export function normalizeNumber(value: string, format?: AmountFormat): number | undefined {
  const comma = /^[+-]?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/
  const point = /^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/
  const candidates: number[] = []
  if (format !== 'decimal-point' && comma.test(value)) {
    candidates.push(Number(value.replaceAll('.', '').replace(',', '.')))
  }
  if (format !== 'decimal-comma' && point.test(value)) {
    candidates.push(Number(value.replaceAll(',', '')))
  }
  const [first] = candidates
  if (Number.isFinite(first) && candidates.every(candidate => candidate === first)
    && Math.abs(first) <= Number.MAX_SAFE_INTEGER) return first
}

function word(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
}

export function normalizePayFrequency(value: string): string | undefined {
  const key = word(value)
  if (['q', 'quincena', 'quincenal'].includes(key) || /^(?:cada\s+)?15\s*dias$/.test(key)) return 'quincenal'
  if (key === 'mensual' || key === 'semanal') return key
}

export function normalizeBonusFrequency(value: string): string | undefined {
  const key = word(value)
  if (key === 'unico') return 'único'
  if (['mensual', 'trimestral', 'anual'].includes(key)) return key
}

export const amounts = ['salarioBase', 'monto', 'neto', 'bruto']
export const dayFields = ['diasCorrespondientes', 'diasTomados']

export function normalizeValue(field: string, value: string | undefined, format?: AmountFormat) {
  const trimmed = value?.trim()
  if (!trimmed) return
  if (field === 'documento') return normalizeDocument(trimmed)
  if (field === 'fechaIngreso') return normalizeDate(trimmed)
  if (field === 'periodo') return normalizePeriod(trimmed)
  if (field === 'frecuenciaPago') return normalizePayFrequency(trimmed)
  if (field === 'frecuencia') return normalizeBonusFrequency(trimmed)
  if (field === 'moneda') return trimmed.toUpperCase()
  if (field === 'anio') return /^\d{4}$/.test(trimmed) ? Number(trimmed) : undefined
  if (amounts.includes(field) || dayFields.includes(field)) return normalizeNumber(trimmed, format)
  return trimmed
}
