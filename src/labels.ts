import type { Block } from './model'

export const blockLabels: Record<Block, string> = {
  empleados: 'Empleados',
  bonos: 'Bonos',
  nomina: 'Histórico de nómina',
  vacaciones: 'Histórico de vacaciones',
  utilidades: 'Histórico de utilidades',
}

export const fieldLabels: Record<string, string> = {
  documento: 'Documento', nombre: 'Nombre', apellido: 'Apellido', email: 'Email',
  cargo: 'Cargo', departamento: 'Departamento', fechaIngreso: 'Fecha de ingreso',
  salarioBase: 'Salario base', moneda: 'Moneda', frecuenciaPago: 'Frecuencia de pago',
  tipo: 'Tipo', monto: 'Monto', frecuencia: 'Frecuencia', concepto: 'Concepto',
  periodo: 'Período', bruto: 'Bruto', neto: 'Neto', anio: 'Año',
  diasCorrespondientes: 'Días correspondientes', diasTomados: 'Días tomados',
  archivo: 'Archivo', fila: 'Fila', mapeo: 'Mapeo',
}

export const optionalFields = new Set(['email', 'departamento', 'concepto'])
