import type { CsvFile, RawRow } from './csv'
import type { AmountFormat, Mapping } from './mapping'
import { blocks, schemas, type Block, type Data, type Issue, type Origin, type RecordData } from './model'
import { amounts, dayFields, normalizeValue } from './normalize'

export type Source = { file: CsvFile; mapping?: Mapping; confirmedEmpty?: readonly Block[] }
export type Correction = { recordId: string; field: string; value: string }
export type DuplicateDecision = { fingerprint: string; keep?: string }
export type ReviewState = {
  corrections?: readonly Correction[]
  duplicates?: readonly DuplicateDecision[]
  confirmations?: readonly string[]
  approvals?: readonly { recordId: string; fingerprint: string }[]
}

type Candidate = {
  id: string
  block: Block
  origins: Origin[]
  original: Record<string, string | undefined>
  data: Data
  valid?: RecordData
  fingerprint: string
  consolidatedInto?: string
}

export type ReviewedRecord = Candidate & {
  canApprove: boolean
  approved: boolean
  approvalFingerprint: string
  employeeId?: string
}

export type DuplicateGroup = {
  block: Block
  recordIds: string[]
  fingerprint: string
  identical: boolean
  resolved: boolean
  automatic: boolean
}

type Status = 'completo' | 'parcial' | 'faltante'
export type Result = {
  client: string
  sources: readonly Source[]
  records: ReviewedRecord[]
  issues: Issue[]
  duplicates: DuplicateGroup[]
  checklist: Record<Block, Status>
  corrections: readonly Correction[]
}

function recordId(origin: Origin, block: Block) {
  return JSON.stringify([origin.fileId, origin.line, block, origin.segment ?? 0])
}

function report(
  issues: Issue[],
  origin: Origin,
  field: string,
  reason: string,
  options: Partial<Pick<Issue, 'original' | 'severity' | 'block' | 'recordId' | 'status'>> = {},
) {
  issues.push({
    id: JSON.stringify([origin, field, reason, options.original]),
    origin, field, reason, severity: 'error', status: 'pendiente', ...options,
  })
}

function fieldProblem(field: string, input: string | undefined): string {
  if (!input?.trim()) return 'Falta un valor obligatorio.'
  if (field === 'fechaIngreso') return 'Fecha inexistente o formato desconocido.'
  if (field === 'periodo') return 'Período inválido o formato desconocido.'
  if (field === 'frecuenciaPago' || field === 'frecuencia') return 'Frecuencia no reconocida.'
  if (amounts.includes(field) || dayFields.includes(field)) return 'Número inválido o ambiguo.'
  if (field === 'moneda') return 'Se esperaba un código de moneda de tres letras.'
  if (field === 'email') return 'Email inválido.'
  return 'Valor inválido para el campo.'
}

function buildCandidate(
  block: Block,
  origin: Origin,
  original: Record<string, string | undefined>,
  issues: Issue[],
  corrections: ReadonlyMap<string, ReadonlyMap<string, string>>,
  confirmations: ReadonlySet<string>,
  format?: AmountFormat,
  bonusText?: string,
): Candidate {
  const id = recordId(origin, block)
  const correctionsForRecord = corrections.get(id)
  const fields = Object.keys(schemas[block].shape)
  const effective = Object.fromEntries(
    fields.map(field => [field, correctionsForRecord?.get(field) ?? original[field]]),
  )
  const normalize = (inputs: typeof effective) => Object.fromEntries(
    fields.map(field => [field, normalizeValue(field, inputs[field], format)]),
  )
  const data = normalize(effective)
  const validation = schemas[block].safeParse(data)
  const originalValidation = correctionsForRecord ? schemas[block].safeParse(normalize(original)) : undefined
  const options = { block, recordId: id }
  const invalidFields = new Set<string>()

  if (!validation.success) {
    for (const error of validation.error.issues) {
      const field = String(error.path[0])
      invalidFields.add(field)
      report(issues, origin, field, fieldProblem(field, effective[field]), {
        ...options, original: original[field] ?? (block === 'bonos' && field !== 'documento' ? bonusText : undefined),
      })
    }
  }
  if (originalValidation?.success === false) {
    for (const error of originalValidation.error.issues) {
      const field = String(error.path[0])
      if (correctionsForRecord?.has(field) && !invalidFields.has(field)) {
        report(issues, origin, field, fieldProblem(field, original[field]), {
          ...options, original: original[field], status: 'resuelto',
        })
      }
    }
  }

  for (const [field, value] of Object.entries(data)) {
    if (typeof value !== 'number') continue
    const reason = amounts.includes(field) && value < 0
      ? 'Monto negativo. Confirmá si corresponde a un ajuste.'
      : dayFields.includes(field) && !Number.isInteger(value)
        ? 'Cantidad fraccionaria de días. Confirmá que es válida.'
        : undefined
    if (!reason) continue
    const confirmation = JSON.stringify([id, field, value])
    issues.push({
      id: confirmation, ...options, origin, field, original: original[field],
      reason, severity: 'advertencia', status: confirmations.has(confirmation) ? 'resuelto' : 'pendiente',
    })
  }

  return {
    id, block, origins: [origin], original, data,
    valid: validation.success ? validation.data : undefined,
    fingerprint: JSON.stringify([id, Object.values(data)]),
  }
}

function mappedValues(row: RawRow, mapping: Mapping) {
  const original: Record<string, string | undefined> = Object.fromEntries(
    Object.entries(mapping.columns).map(([field, index]) => [field, row.cells[index!]]),
  )
  if (mapping.block === 'empleados' && mapping.fullName !== undefined) {
    const fullName = row.cells[mapping.fullName]
    const parts = /^([^,]+),([^,]+)$/.exec(fullName?.trim() ?? '')
    original.apellido ??= parts?.[1] ?? fullName
    original.nombre ??= parts?.[2] ?? fullName
    // Preserve ambiguous text for the issue, while leaving the candidate fields unresolved.
    return { original, ambiguousName: !parts ? fullName?.trim() : undefined }
  }
  return { original, ambiguousName: undefined }
}

function extractBonus(segment: string) {
  const match = /^(.+?)\s+([+-]?\d[\d.,]*)\s+(\S+)$/u.exec(segment.trim())
  return { tipo: match?.[1], monto: match?.[2], frecuencia: match?.[3] }
}

function collect(
  sources: readonly Source[],
  issues: Issue[],
  review: ReviewState,
) {
  const records: Candidate[] = []
  const received = new Set<Block>()
  const corrections = new Map<string, Map<string, string>>()
  for (const correction of review.corrections ?? []) {
    const fields = corrections.get(correction.recordId) ?? new Map<string, string>()
    fields.set(correction.field, correction.value)
    corrections.set(correction.recordId, fields)
  }
  const confirmations = new Set(review.confirmations)
  for (const { file, mapping, confirmedEmpty } of sources) {
    const origin = { fileId: file.id, file: file.name, line: file.headerLine }
    for (const problem of file.problems) {
      report(issues, origin, 'archivo', problem, { block: mapping?.block })
    }
    if (!mapping) {
      report(issues, origin, 'archivo', 'Confirmá el tipo de archivo y el mapeo.')
      continue
    }

    const embedded = mapping.block === 'empleados' ? mapping.embeddedBonuses : undefined
    const sourceBlocks = embedded === undefined ? [mapping.block] : [mapping.block, 'bonos' as const]
    let hasEmbedded = false
    sourceBlocks.forEach(block => received.add(block))
    const indexes = [...Object.values(mapping.columns), mapping.fullName, embedded]
    if (indexes.some(index => index !== undefined &&
      (!Number.isInteger(index) || index < 0 || index >= file.headers.length))) {
      for (const block of sourceBlocks) {
        report(issues, origin, 'mapeo', 'El mapeo apunta a una columna que no existe.', { block })
      }
      continue
    }
    if (file.problems.length) {
      if (embedded !== undefined) {
        report(issues, origin, 'archivo', 'No se pudieron leer los bonos de este archivo.', { block: 'bonos' })
      }
      continue
    }

    for (const row of file.rows) {
      if (row.problems.length) {
        for (const block of sourceBlocks) {
          for (const problem of row.problems) {
            report(issues, row.origin, 'fila', problem, { block, original: JSON.stringify(row.cells) })
          }
        }
        continue
      }
      const { original, ambiguousName } = mappedValues(row, mapping)
      const id = recordId(row.origin, mapping.block)
      const inputs = { ...original }
      if (ambiguousName) {
        for (const field of ['nombre', 'apellido']) {
          if (mapping.columns[field] !== undefined) continue
          delete inputs[field]
        }
      }
      const candidate = buildCandidate(
        mapping.block, row.origin, inputs, issues, corrections, confirmations, mapping.amountFormat,
      )
      candidate.original = original
      if (ambiguousName) {
        for (const field of ['nombre', 'apellido']) {
          if (mapping.columns[field] !== undefined) continue
          const issue = issues.find(issue => issue.recordId === id && issue.field === field)
          if (issue) {
            issue.original = ambiguousName
            issue.reason = 'El nombre completo no separa nombre y apellido de forma inequívoca.'
          }
        }
      }
      records.push(candidate)

      const cell = embedded === undefined ? undefined : row.cells[embedded]
      if (!cell?.trim()) continue
      hasEmbedded = true
      cell.split(';').forEach((segment, index) => {
        const bonusOrigin = { ...row.origin, segment: index + 1 }
        if (!segment.trim()) {
          report(issues, bonusOrigin, 'Bonos', 'Hay un segmento de bono vacío.', {
            block: 'bonos', original: cell,
          })
          return
        }
        records.push(buildCandidate(
          'bonos', bonusOrigin,
          { documento: original.documento, ...extractBonus(segment) },
          issues, corrections, confirmations, mapping.amountFormat, segment,
        ))
      })
    }
    if (!file.rows.length && !confirmedEmpty?.includes(mapping.block)) {
      report(issues, origin, 'archivo', 'Confirmá si el archivo se entregó vacío.', { block: mapping.block })
    }
    if (embedded !== undefined && !hasEmbedded && !confirmedEmpty?.includes('bonos')) {
      report(issues, origin, 'archivo', 'Confirmá si el archivo se entregó sin bonos.', { block: 'bonos' })
    }
  }
  return { records, received }
}

function coincidenceKey(record: Candidate): string | undefined {
  const { block, data } = record
  if (!data.documento || block === 'bonos') return
  if (block === 'empleados') return JSON.stringify([block, data.documento])
  const period = block === 'nomina' ? data.periodo : data.anio
  if (period !== undefined) return JSON.stringify([block, data.documento, period])
}

function resolveDuplicates(records: Candidate[], issues: Issue[], review: ReviewState) {
  const groups = new Map<string, Candidate[]>()
  for (const record of records) {
    const key = coincidenceKey(record)
    if (!key) continue
    const items = groups.get(key) ?? []
    items.push(record)
    groups.set(key, items)
  }

  const decisions = new Map(review.duplicates?.map(decision => [decision.fingerprint, decision]))
  const duplicates: DuplicateGroup[] = []
  for (const records of groups.values()) {
    if (records.length < 2) continue
    const block = records[0].block
    const fingerprint = JSON.stringify(records.map(record => record.fingerprint).sort())
    const decision = decisions.get(fingerprint)
    const identical = new Set(records.map(({ data }) => JSON.stringify(data, (_, value) =>
      typeof value === 'string' ? value.toLocaleLowerCase('es') : value,
    ))).size === 1
    const first = records[0]
    const automatic = block === 'empleados' && identical && Boolean(first.data.nombre && first.data.apellido)
      && records.every(record => Object.keys(record.data).every(field =>
        record.data[field] !== undefined || (record.original[field]?.trim() ?? '') === (first.original[field]?.trim() ?? ''),
      ))
    const keep = automatic ? first : decision?.keep ? records.find(record => record.id === decision.keep) : undefined
    const resolved = Boolean(keep || (decision && !decision.keep && block !== 'empleados'))

    for (const record of records) {
      if (keep && keep !== record) {
        keep.origins.push(...record.origins)
        record.consolidatedInto = keep.id
      }
      if (automatic) continue
      const field = block === 'empleados' ? 'documento' : block === 'nomina' ? 'periodo' : 'anio'
      report(issues, record.origins[0], field, 'Posible duplicado. Revisá los registros relacionados.', {
        block, recordId: record.id, original: record.original[field],
        status: resolved ? 'resuelto' : 'pendiente',
      })
    }

    duplicates.push({ block, recordIds: records.map(record => record.id), fingerprint, identical, resolved, automatic })
  }
  return duplicates
}

function employeeIndex(records: readonly Candidate[]) {
  const employees = new Map<string, Candidate[]>()
  for (const record of records) {
    if (record.block !== 'empleados' || record.consolidatedInto) continue
    const document = record.data.documento
    if (typeof document !== 'string') continue
    const matches = employees.get(document) ?? []
    matches.push(record)
    employees.set(document, matches)
  }
  return employees
}

export function processImport(client: string, sources: readonly Source[], review: ReviewState = {}): Result {
  const issues: Issue[] = []
  const fileIds = new Set<string>()
  for (const { file } of sources) {
    if (fileIds.has(file.id)) throw new Error('Cada archivo necesita un identificador único en la importación.')
    fileIds.add(file.id)
  }

  const { records, received } = collect(sources, issues, review)
  const duplicates = resolveDuplicates(records, issues, review)
  const employees = employeeIndex(records)
  const relations = new Map<string, Candidate>()

  for (const record of records) {
    const document = record.data.documento
    if (record.block === 'empleados' || record.consolidatedInto || typeof document !== 'string') continue
    const matches = employees.get(document) ?? []
    if (matches.length === 1) {
      relations.set(record.id, matches[0])
    } else {
      report(issues, record.origins[0], 'documento', matches.length
        ? 'El documento corresponde a varios empleados pendientes de revisión.'
        : 'El documento no corresponde a ningún empleado de la importación.', {
        block: record.block, recordId: record.id, original: record.original.documento,
      })
    }
  }

  const consolidated = new Set(records.filter(record => record.consolidatedInto).map(record => record.id))
  for (const issue of issues) {
    if (issue.status === 'pendiente' && issue.recordId && consolidated.has(issue.recordId)) {
      issue.status = 'resuelto'
      issue.resolution = 'consolidación'
    }
  }
  const unresolved = issues.filter(issue => issue.status === 'pendiente')
  const needsReview = new Set(unresolved.map(issue => issue.recordId))
  const incomplete = new Set(unresolved.filter(issue => issue.severity === 'error').map(issue => issue.block))
  const approvals = new Map(review.approvals?.map(approval => [approval.recordId, approval.fingerprint]))
  const asReviewed = new Map<string, ReviewedRecord>()

  function reviewRecord(record: Candidate, employee?: ReviewedRecord) {
    const canApprove = Boolean(record.valid && !record.consolidatedInto && !needsReview.has(record.id))
    const approvalFingerprint = JSON.stringify([
      client, record.fingerprint, record.origins, employee?.approvalFingerprint,
    ])
    const ownApproval = canApprove && approvals.get(record.id) === approvalFingerprint
    const approved = ownApproval && (record.block === 'empleados' || Boolean(employee?.approved))
    asReviewed.set(record.id, { ...record, canApprove, approved, approvalFingerprint, employeeId: employee?.id })
  }

  for (const record of records) {
    if (record.block === 'empleados') reviewRecord(record)
  }
  for (const record of records) {
    if (record.block !== 'empleados') {
      const employee = relations.get(record.id)
      reviewRecord(record, employee && asReviewed.get(employee.id))
    }
  }
  const checklist = Object.fromEntries(blocks.map(block => [
    block, !received.has(block) ? 'faltante' : incomplete.has(block) ? 'parcial' : 'completo',
  ])) as Result['checklist']

  return {
    client, sources, issues, duplicates, checklist, corrections: review.corrections ?? [],
    records: records.map(record => asReviewed.get(record.id)!),
  }
}
