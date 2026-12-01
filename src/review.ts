import { processImport, type Correction, type Result, type ReviewState, type Source } from './engine'
import { schemas, type Block, type RecordData } from './model'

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
  const next = { ...review, corrections: [...result.corrections, ...changes] }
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
