import { z } from 'zod'

const text = z.string().trim().min(1)
const number = z.number().finite()
const document = { documento: text }
const year = z.number().int().min(1).max(9999)

export const schemas = {
  empleados: z.object({
    ...document, nombre: text, apellido: text, email: z.string().email().optional(),
    cargo: text, departamento: text.optional(), fechaIngreso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    salarioBase: number, moneda: z.string().regex(/^[A-Z]{3}$/),
    frecuenciaPago: z.enum(['semanal', 'quincenal', 'mensual']),
  }),
  bonos: z.object({
    ...document, tipo: text, monto: number,
    frecuencia: z.enum(['único', 'mensual', 'trimestral', 'anual']), concepto: text.optional(),
  }),
  nomina: z.object({
    ...document, periodo: z.string().regex(/^\d{4}-\d{2}$/), bruto: number, neto: number,
  }),
  vacaciones: z.object({
    ...document, anio: year, diasCorrespondientes: number, diasTomados: number,
  }),
  utilidades: z.object({ ...document, anio: year, monto: number }),
}

export type Block = keyof typeof schemas
export const blocks = Object.keys(schemas) as Block[]
export type RecordData = z.infer<(typeof schemas)[Block]>
export type Data = Record<string, string | number | undefined>
export type Origin = { fileId: string; file: string; line: number; segment?: number }
export type Issue = {
  id: string
  block?: Block
  recordId?: string
  origin: Origin
  field: string
  original?: string
  reason: string
  severity: 'error' | 'advertencia'
  status: 'pendiente' | 'resuelto'
  resolution?: 'consolidación'
}
