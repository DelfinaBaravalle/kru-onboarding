import type { CsvFile } from './csv'
import { blocks, schemas, type Block } from './model'

export type AmountFormat = 'decimal-comma' | 'decimal-point'
export type Mapping = {
  block: Block
  columns: Readonly<Partial<Record<string, number>>>
  amountFormat?: AmountFormat
  fullName?: number
  embeddedBonuses?: number
}

const aliases: Record<string, string[]> = {
  documento: ['documento', 'cedula', 'dni'],
  nombre: ['nombre', 'nombres'],
  apellido: ['apellido', 'apellidos'],
  email: ['email', 'correo electronico'],
  cargo: ['cargo', 'puesto'],
  departamento: ['departamento'],
  fechaIngreso: ['fecha ingreso', 'fecha de ingreso', 'f ingreso'],
  salarioBase: ['salario base', 'sueldo'],
  moneda: ['moneda'],
  frecuenciaPago: ['frecuencia pago', 'frecuencia de pago', 'pago'],
  tipo: ['tipo', 'tipo bono', 'tipo de bono'],
  monto: ['monto', 'monto utilidades'],
  frecuencia: ['frecuencia', 'frecuencia bono'],
  concepto: ['concepto'],
  periodo: ['periodo'],
  bruto: ['bruto'],
  neto: ['neto'],
  anio: ['anio', 'ano'],
  diasCorrespondientes: ['dias correspondientes'],
  diasTomados: ['dias tomados'],
}

function headerKey(header: string): string {
  return header.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim()
}

function uniqueColumn(headers: string[], names: readonly string[]): number | undefined {
  const matches = headers.flatMap((header, index) => names.includes(header) ? [index] : [])
  return matches.length === 1 ? matches[0] : undefined
}

export function suggestMapping(file: Pick<CsvFile, 'headers'>, block: Block): Mapping {
  const headers = file.headers.map(headerKey)
  const columns: Partial<Record<string, number>> = {}
  for (const field of Object.keys(schemas[block].shape)) {
    const index = uniqueColumn(headers, aliases[field])
    if (index !== undefined) columns[field] = index
  }

  if (block !== 'empleados') return { block, columns }
  return {
    block, columns,
    fullName: uniqueColumn(headers, ['nombre completo']),
    embeddedBonuses: uniqueColumn(headers, ['bonos']),
  }
}

export function suggestBlock(file: Pick<CsvFile, 'headers'>): Block | undefined {
  const candidates = blocks.map(block => {
    const mapping = suggestMapping(file, block)
    const signatures: Record<Block, string[]> = {
      empleados: ['nombre', 'apellido', 'cargo', 'fechaIngreso', 'salarioBase'],
      bonos: ['tipo', 'frecuencia', 'concepto'],
      nomina: ['periodo', 'bruto', 'neto'],
      vacaciones: ['diasCorrespondientes', 'diasTomados'],
      utilidades: ['anio', 'monto'],
    }
    const score = signatures[block].filter(field => mapping.columns[field] !== undefined).length
    return { block, score: score + Number(mapping.fullName !== undefined) }
  }).filter(candidate => candidate.score >= 2)
  return candidates.length === 1 ? candidates[0].block : undefined
}
