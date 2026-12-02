import { processImport, type Correction, type Result, type ReviewState, type Source } from './engine'
import { schemas, type Block, type Issue, type RecordData } from './model'

export function correct(
  result: Result,
  review: ReviewState,
  changes: readonly Correction[],
): ReviewState {
  const records = new Map(result.records.map(record => [record.id, record]))
  for (const { recordId, field } of changes) {
    const record = records.get(recordId)
    if (!record || record.consolidatedInto || !Object.hasOwn(schemas[record.block].shape, field)) {
      throw new Error('No se puede corregir ese campo.')
    }
  }
  const automaticGroups = new Map(result.duplicates.filter(group => group.automatic)
    .map(group => [group.recordIds[0], group.recordIds]))
  const expanded = changes.flatMap(change => (automaticGroups.get(change.recordId) ?? [change.recordId])
    .map(recordId => ({ ...change, recordId })))
  const next = { ...review, corrections: [...result.corrections, ...expanded] }
  return discardStaleApprovals(result.client, result.sources, next)
}

export function fillMissing(
  result: Result, review: ReviewState, ids: readonly string[], field: string, value: string,
): ReviewState {
  const records = new Map(result.records.map(record => [record.id, record]))
  if (!value.trim()) throw new Error('Ingresá un valor confirmado para todas las filas seleccionadas.')
  const changes = [...new Set(ids)].map(recordId => {
    const record = records.get(recordId)
    const latest = result.corrections.findLast(change => change.recordId === recordId && change.field === field)
    if (!record || (latest?.value ?? record.original[field])?.trim()) {
      throw new Error('La corrección en lote solo se aplica a campos vacíos.')
    }
    return { recordId, field, value }
  })
  return correct(result, review, changes)
}

export function resolveCoincidence(
  result: Result, review: ReviewState, fingerprint: string, keep?: string,
): ReviewState {
  const group = result.duplicates.find(group => group.fingerprint === fingerprint)
  if (!group || (keep ? !group.recordIds.includes(keep) : group.block === 'empleados')) {
    throw new Error('Seleccioná una resolución válida para las coincidencias.')
  }
  return discardStaleApprovals(result.client, result.sources, {
    ...review, duplicates: [...review.duplicates ?? [], { fingerprint, keep }],
  })
}

export function confirmWarning(result: Result, review: ReviewState, id: string): ReviewState {
  if (!result.issues.some(issue => issue.id === id && issue.severity === 'advertencia' && issue.status === 'pendiente')) {
    throw new Error('La advertencia ya no está pendiente.')
  }
  return { ...review, confirmations: [...review.confirmations ?? [], id] }
}

export function approve(result: Result, review: ReviewState, ids: readonly string[]): ReviewState {
  const records = new Map(result.records.map(record => [record.id, record]))
  const approvals = new Map(review.approvals?.map(approval => [approval.recordId, approval]))
  const selection = new Set(ids)
  for (const id of selection) {
    const record = records.get(id)
    if (!record?.canApprove) throw new Error('La selección incluye registros con incidencias pendientes.')
    if (record.block !== 'empleados') {
      const employee = records.get(record.employeeId ?? '')
      if (!employee?.approved && !selection.has(employee?.id ?? '')) {
        throw new Error('Aprobá primero al empleado o incluilo en la selección.')
      }
    }
    approvals.set(id, { recordId: id, fingerprint: record.approvalFingerprint })
  }
  return { ...review, approvals: [...approvals.values()] }
}

function discardStaleApprovals(client: string, sources: readonly Source[], review: ReviewState): ReviewState {
  if (!review.approvals?.length) return review
  const result = processImport(client, sources, review)
  const approved = new Set(result.records.filter(record => record.approved).map(record => record.id))
  return { ...review, approvals: review.approvals.filter(approval => approved.has(approval.recordId)) }
}

export function approvedData(result: Result): Partial<Record<Block, RecordData[]>> {
  const data: Partial<Record<Block, RecordData[]>> = {}
  for (const record of result.records) {
    if (record.approved && record.valid) (data[record.block] ??= []).push(record.valid)
  }
  return data
}

export function pendingIssues(result: Result): Issue[] {
  const issues = result.issues.filter(issue => issue.status === 'pendiente')
  const employees = new Map(result.records.filter(record => record.block === 'empleados')
    .map(record => [record.id, record]))
  for (const record of result.records) {
    if (record.consolidatedInto || !record.employeeId || employees.get(record.employeeId)?.canApprove) continue
    issues.push({
      id: `empleado-pendiente:${record.id}`, recordId: record.id, block: record.block,
      origin: record.origins[0], field: 'documento', original: record.original.documento,
      reason: 'El empleado vinculado tiene datos pendientes.', severity: 'error', status: 'pendiente',
    })
  }
  return issues
}

export function exportResult(result: Result, uploadErrors: readonly { archivo: string; motivo: string }[] = []) {
  const issues = pendingIssues(result)
  const report = issues.map(issue => ({
    archivo: issue.origin.file, fila: issue.origin.line, bono: issue.origin.segment,
    bloque: issue.block, campo: issue.field, valorOriginal: issue.original ?? null,
    motivo: issue.reason, severidad: issue.severity, estado: issue.status,
  }))
  const withIssues = new Set(issues.map(issue => issue.recordId))
  return {
    cliente: result.client,
    datos: approvedData(result),
    checklist: result.checklist,
    pendientes: [
      ...report,
      ...uploadErrors.map(error => ({ ...error, fila: null, campo: 'archivo', severidad: 'error', estado: 'pendiente' })),
      ...result.records.filter(record => !record.approved && !record.consolidatedInto && !withIssues.has(record.id))
        .map(record => ({
          archivo: record.origins[0].file, fila: record.origins[0].line, bono: record.origins[0].segment,
          bloque: record.block, motivo: 'Pendiente de aprobación.', estado: 'pendiente',
        })),
    ],
  }
}
