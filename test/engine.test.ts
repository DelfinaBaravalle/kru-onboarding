import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { readCsv } from '../src/csv'
import { processImport, type ReviewState, type Source } from '../src/engine'
import { suggestBlock, suggestMapping } from '../src/mapping'
import { normalizeDate, normalizeDocument, normalizeNumber, normalizePeriod } from '../src/normalize'
import { approve, approvedData, confirmWarning, correct, exportResult, fillMissing, resolveCoincidence } from '../src/review'

function source(name: string, text: string, delimiter?: ',' | ';'): Source {
  const file = readCsv(name, name, text, delimiter)
  const block = suggestBlock(file)
  if (!block) throw new Error(`Clasificación desconocida para ${name}`)
  return { file, mapping: suggestMapping(file, block) }
}

function fixture(name: string) {
  return source(name, readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'))
}

function clientA() {
  return [
    fixture('clienteA_empleados.csv'), fixture('clienteA_bonos.csv'),
    fixture('clienteA_historico_vacaciones.csv'),
  ]
}

function clientB() {
  return [
    fixture('clienteB_nomina_personal.csv'), fixture('clienteB_historico_nomina.csv'),
    fixture('clienteB_utilidades.csv'),
  ]
}

describe('lectura y normalización', () => {
  it('respeta comillas, BOM, saltos de línea y el origen de una fila multilínea', () => {
    const csv = readCsv('1', 'ejemplo.csv', '\uFEFFDocumento;Concepto\r\n001;"dos\r\n líneas; x"\r\n\r\n002;texto\r\n')
    expect(csv.delimiter).toBe(';')
    expect(csv.headers).toEqual(['Documento', 'Concepto'])
    expect(csv.rows.map(row => row.origin.line)).toEqual([2, 5])
    expect(csv.rows[0].cells).toEqual(['001', 'dos\r\n líneas; x'])
  })

  it('preserva los identificadores y aplica el agrupamiento observado', () => {
    expect(normalizeDocument(' 12.456.789 ')).toBe('12456789')
    expect(normalizeDocument('v-00.123.456')).toBe('V-00123456')
    expect(normalizeDocument('00123')).toBe('00123')
  })

  it('valida el calendario y el período sin reajustar valores imposibles', () => {
    expect(normalizeDate('03-ago-2021')).toBe('2021-08-03')
    expect(normalizeDate('29/02/2020')).toBe('2020-02-29')
    expect(normalizeDate('31/02/2021')).toBeUndefined()
    expect(normalizeDate('1900-02-29')).toBeUndefined()
    expect(normalizePeriod('sep-2025')).toBe('2025-09')
    expect(normalizePeriod('10/2025')).toBe('2025-10')
    expect(normalizePeriod('2025-13')).toBeUndefined()
  })

  it('conserva cero y distingue formatos inequívocos de valores ambiguos', () => {
    expect(normalizeNumber('1.250,50')).toBe(1250.5)
    expect(normalizeNumber('3.751,50')).toBe(3751.5)
    expect(normalizeNumber('1,250.50')).toBe(1250.5)
    expect(normalizeNumber('1.250')).toBeUndefined()
    expect(normalizeNumber('1.250', 'decimal-comma')).toBe(1250)
    expect(normalizeNumber('1.250', 'decimal-point')).toBe(1.25)
    expect(normalizeNumber('850USD')).toBeUndefined()
    expect(normalizeNumber('0')).toBe(0)
  })

  it('deja encabezados ambiguos sin asignar y acepta el mapeo confirmado', () => {
    const headers = ['ID personal', 'Nombre', 'Cédula', 'DNI']
    expect(suggestMapping({ headers }, 'empleados').columns).toEqual({ nombre: 1 })
    const file = readCsv('1', 'nuevo.csv', 'Sueldo,ID personal,Puesto,Apellido,F. Ingreso,Nombre,Moneda,Pago\n850,004,A,X,2022-10-10,Y,USD,Q')
    const mapping = suggestMapping(file, 'empleados')
    expect(mapping.columns.documento).toBeUndefined()
    const result = processImport('Otro cliente', [{ file, mapping: { ...mapping, columns: { ...mapping.columns, documento: 1 } } }])
    expect(result.records[0]).toMatchObject({ data: { documento: '004' }, canApprove: true })
  })
})

describe('mismo motor con muestras sintéticas', () => {
  it('procesa Cliente A, admite el email vacío y deja visibles los errores', () => {
    const result = processImport('Cliente A', clientA())
    expect(result.records).toHaveLength(10)
    expect(result.records.filter(record => record.canApprove)).toHaveLength(8)
    expect(result.records.filter(record => record.approved)).toHaveLength(0)
    expect(result.checklist).toEqual({
      empleados: 'completo', bonos: 'parcial', nomina: 'faltante',
      vacaciones: 'parcial', utilidades: 'faltante',
    })
    expect(result.issues.map(issue => [issue.origin.file, issue.origin.line, issue.field, issue.original]))
      .toEqual([
        ['clienteA_historico_vacaciones.csv', 4, 'diasTomados', ''],
        ['clienteA_bonos.csv', 4, 'documento', 'V-00001999'],
      ])
  })

  it('procesa Cliente B y conserva las tres referencias de origen de los bonos', () => {
    const result = processImport('Cliente B', clientB())
    expect(result.records).toHaveLength(15)
    expect(result.checklist).toEqual({
      empleados: 'parcial', bonos: 'completo', nomina: 'completo',
      vacaciones: 'faltante', utilidades: 'completo',
    })
    const bonuses = result.records.filter(record => record.block === 'bonos')
    expect(bonuses.map(record => [record.origins[0].line, record.origins[0].segment, record.data.tipo, record.data.monto, record.data.frecuencia]))
      .toEqual([[2, 1, 'Cal.', 110, 'mensual'], [4, 1, 'Permanencia', 170, 'anual'], [4, 2, 'Movilidad', 35, 'mensual']])
    const employees = result.records.filter(record => record.block === 'empleados')
    expect(employees.map(record => record.data.frecuenciaPago))
      .toEqual(['quincenal', 'quincenal', 'mensual', 'quincenal', 'quincenal', 'mensual'])
    expect(employees[1].data.fechaIngreso).toBe('2022-07-04')
    expect(employees.every(record => !record.canApprove)).toBe(true)
    expect(result.issues.filter(issue => issue.field === 'moneda')).toHaveLength(6)
    expect(result.issues.some(issue => issue.field === 'frecuenciaPago')).toBe(false)
    expect(result.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'documento', original: '', origin: expect.objectContaining({ line: 6 }) }),
      expect.objectContaining({ field: 'fechaIngreso', original: '31/02/2021' }),
    ]))
    expect(result.duplicates).toMatchObject([{ block: 'empleados', identical: true, resolved: true, automatic: true }])
    expect(result.records.filter(record => record.block === 'nomina').map(record => record.data.periodo))
      .toEqual(['2025-09', '2025-10', '2025-09', '2025-10'])
    expect(result.records.filter(record => record.block === 'utilidades').map(record => record.data.monto))
      .toEqual([4132.75, 6450])
    expect(approvedData(result)).toEqual({})
  })

  it('requiere aprobar al empleado y exporta solo el subconjunto elegido', () => {
    const sources = clientA()
    const result = processImport('A', sources)
    const [employee] = result.records
    const bonus = result.records.find(record => record.block === 'bonos' && record.employeeId === employee.id)!
    expect(() => approve(result, {}, [bonus.id])).toThrow(/empleado/)
    const review = approve(result, {}, [bonus.id, employee.id])
    const approved = processImport('A', sources, review)
    expect(approvedData(approved)).toEqual({ empleados: [employee.valid], bonos: [bonus.valid] })
    const exported = exportResult(approved, [{ archivo: 'ilegible.csv', motivo: 'No se pudo cargar.' }])
    expect(exported.checklist.vacaciones).toBe('parcial')
    expect(exported.datos).toEqual(approvedData(approved))
    expect(exported.pendientes).toEqual(expect.arrayContaining([
      expect.objectContaining({ archivo: 'clienteA_historico_vacaciones.csv', fila: 4, campo: 'diasTomados' }),
      expect.objectContaining({ archivo: 'ilegible.csv', fila: null }),
      expect.objectContaining({ motivo: 'Pendiente de aprobación.' }),
    ]))

    const corrected = correct(approved, review, [{ recordId: employee.id, field: 'documento', value: 'V-00000123' }])
    const after = processImport('A', sources, corrected)
    expect(after.records.find(record => record.id === employee.id)?.original.documento).toBe(employee.data.documento)
    expect(after.records.find(record => record.id === bonus.id)?.canApprove).toBe(false)
    expect(approvedData(after)).toEqual({})
  })

  it('revalida correcciones en lote y conserva los bonos de la fila consolidada', () => {
    const sources = clientB()
    let review: ReviewState = {}
    let result = processImport('B', sources, review)
    const group = result.duplicates[0]
    const selected = result.records.find(record => record.id === group.recordIds[0])!
    expect(result.issues.some(issue => issue.reason.startsWith('Posible duplicado'))).toBe(false)
    const bonus = result.records.find(record => record.block === 'bonos' && record.employeeId === selected.id)!
    expect(selected.origins.map(origin => origin.line)).toEqual([2, 5])
    expect(bonus.canApprove).toBe(true)
    expect(() => approve(result, review, [bonus.id])).toThrow()
    const employeeIds = result.records.filter(record => record.block === 'empleados' && !record.consolidatedInto)
      .map(record => record.id)
    review = fillMissing(result, review, employeeIds, 'moneda', 'USD')
    result = processImport('B', sources, review)
    expect(result.corrections).toHaveLength(6)
    expect(result.issues.filter(issue => issue.field === 'moneda' && issue.status === 'resuelto')).toHaveLength(6)
    expect(result.records.find(record => record.id === selected.id)?.original.moneda).toBeUndefined()
    expect(result.duplicates[0]).toMatchObject({ resolved: true, automatic: true })
    review = approve(result, review, [selected.id, bonus.id])
    expect(approvedData(processImport('B', sources, review)).bonos).toEqual([bonus.valid])
  })
})

describe('reglas de revisión', () => {
  it('detecta conflictos de empleados entre archivos y corrige opciones ambiguas por campo', () => {
    const first = clientA()[0]
    const document = first.file.rows[0].cells[0]
    const second = source('nuevo.csv', `${first.file.headers.join(',')}\n${document},Nombre,Apellido,,Soporte,,2021-03-15,900,USD,quincenal`)
    const result = processImport('A', [first, second])
    expect(result.duplicates).toMatchObject([{ block: 'empleados', identical: false, resolved: false }])
    const samePerson = [...first.file.rows[0].cells]
    samePerson[7] = '999.00'
    const differentSalary = source('sueldo.csv', `${first.file.headers.join(',')}\n${samePerson.join(',')}`)
    expect(processImport('A', [first, differentSalary]).duplicates)
      .toMatchObject([{ block: 'empleados', automatic: false, resolved: false }])

    const file = source('ambiguo.csv', 'Documento,Nombre completo,Puesto,Fecha ingreso,Sueldo,Moneda,Pago\n0001,Nombre Apellido,Soporte,2021-03-15,900,USD,quincenal')
    const initial = processImport('X', [file])
    const [{ id }] = initial.records
    expect(initial.issues.map(issue => issue.original)).toEqual(['Nombre Apellido', 'Nombre Apellido'])
    const review = correct(initial, {}, [
      { recordId: id, field: 'nombre', value: 'Nombre' },
      { recordId: id, field: 'apellido', value: 'Apellido' },
    ])
    const updated = processImport('X', [file], review)
    expect(updated.records[0]).toMatchObject({ canApprove: true, data: { nombre: 'Nombre', apellido: 'Apellido' } })
    expect(updated.issues.every(issue => issue.status === 'resuelto')).toBe(true)
  })

  it('mantiene filas que representan movimientos legítimos en el mismo período', () => {
    const payroll = source('otro.csv', 'Documento,Periodo,Bruto,Neto\nV-00001001,sep-2025,100,90\nV-00001001,2025-09,50,40')
    const sources = [...clientA(), payroll]
    const initial = processImport('A', sources)
    const group = initial.duplicates[0]
    expect(group).toMatchObject({ block: 'nomina', identical: false, resolved: false })
    const review = resolveCoincidence(initial, {}, group.fingerprint)
    const result = processImport('A', sources, review)
    expect(result.checklist.nomina).toBe('completo')
    expect(result.records.filter(record => record.block === 'nomina' && record.canApprove)).toHaveLength(2)
  })

  it('pide confirmación de una advertencia antes de aprobar', () => {
    const sources = [...clientA(), source('ajuste.csv', 'Documento,Año,Monto Utilidades\nV-00001001,2024,-10')]
    const result = processImport('A', sources)
    const warning = result.issues.find(issue => issue.severity === 'advertencia')!
    const record = result.records.find(record => record.id === warning.recordId)!
    expect(record.canApprove).toBe(false)
    const review = confirmWarning(result, {}, warning.id)
    expect(processImport('A', sources, review).records.find(item => item.id === record.id)?.canApprove).toBe(true)
  })

  it('reporta filas rotas, distingue archivos vacíos y sigue con lo legible', () => {
    const malformed = source('nomina.csv', 'Documento,Periodo,Bruto,Neto\nV-00001001,2025-09,100\nV-00001001,2025-10,100,90', ',')
    const empty = source('vacaciones.csv', 'Documento,Año,Días correspondientes,Días tomados')
    const result = processImport('A', [clientA()[0], malformed, empty])
    expect(result.checklist).toMatchObject({ nomina: 'parcial', vacaciones: 'parcial' })
    expect(result.issues.find(issue => issue.block === 'nomina')?.origin.line).toBe(2)
    expect(result.records.find(record => record.block === 'nomina')?.canApprove).toBe(true)
    expect(processImport('A', [{ ...empty, confirmedEmpty: ['vacaciones'] }]).checklist.vacaciones).toBe('completo')
  })
})
