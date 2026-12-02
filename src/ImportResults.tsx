import { useRef, useState } from 'react'
import type { Correction, Result, Source } from './engine'
import { pendingIssues } from './review'
import { AllIssues } from './AllIssues'
import { ReviewGrid } from './ReviewGrid'
import { blockLabels, fieldLabels } from './labels'
import { blocks, type Block, type Issue } from './model'

const statusLabels = { completo: 'Completo', parcial: 'Parcial', faltante: 'Faltante' }

export function ImportResults({ result, hasUploadErrors, onAdjust, onCorrect, onCurrency, onApprove, onDownload, onResolve, onConfirm, onNewImport, onChangeFiles, onMapColumn }: {
  result: Result
  hasUploadErrors: boolean
  onAdjust: (fileId: string) => void
  onMapColumn: (source: Source, field: string, column?: number) => void
  onCorrect: (change: Correction) => void
  onCurrency: (ids: string[], value: string) => void
  onApprove: (ids: string[]) => void
  onDownload: () => void
  onResolve: (fingerprint: string, keep?: string) => void
  onConfirm: (id: string) => void
  onNewImport: () => void
  onChangeFiles: () => void
}) {
  const [selectedBlock, setSelectedBlock] = useState<Block>()
  const [closedRevision, setClosedRevision] = useState<string>()
  const gridHeading = useRef<HTMLHeadingElement>(null)
  const pending = pendingIssues(result)
  const byRecord = new Map<string, Issue[]>()
  for (const issue of pending) {
    if (!issue.recordId || issue.status !== 'pendiente') continue
    const previous = byRecord.get(issue.recordId) ?? []
    previous.push(issue)
    byRecord.set(issue.recordId, previous)
  }
  const hasFileIssues = result.issues.some(issue => !issue.recordId && issue.status === 'pendiente')
  const records = result.records.filter(record => !record.consolidatedInto)
  const readyEmployees = new Set(records.filter(record => record.block === 'empleados' && record.canApprove).map(record => record.id))
  const ready = records.filter(record => record.canApprove &&
    (record.block === 'empleados' || (record.employeeId && readyEmployees.has(record.employeeId))))
  const toApprove = ready.filter(record => !record.approved)
  const readyIds = new Set(ready.map(record => record.id))
  const [fileSelection, setSelectedFile] = useState<string>()
  const selectedFile = result.sources.some(({ file }) => file.id === fileSelection) ? fileSelection : undefined
  const approved = records.filter(record => record.approved).length
  const duplicates = result.duplicates.filter(group => !group.resolved)
  const canFinish = approved > 0 && approved === records.length && !hasFileIssues && !hasUploadErrors
  const revision = canFinish ? JSON.stringify(records.map(record => record.approvalFingerprint)) : undefined
  const finished = revision !== undefined && closedRevision === revision
  return (
    <>
      {!finished && <p className="import-summary" role="status">
        <strong>{ready.length} de {records.length} registros listos</strong>
        <span>{result.sources.length} {result.sources.length === 1 ? 'archivo leído' : 'archivos leídos'}</span>
      </p>}
      <section className="coverage" aria-labelledby="coverage-title">
        <h2 id="coverage-title">Checklist de información</h2>
        <ul className="coverage-list">
          {blocks.map(block => <li key={block}>
            <span>{blockLabels[block]}</span>
            <span className={`status ${result.checklist[block]}`}>{statusLabels[result.checklist[block]]}</span>
          </li>)}
        </ul>
      </section>
      {finished ? (
        <section className="approval-panel" aria-labelledby="approval-title">
          <div>
            <h2 id="approval-title">Revisión terminada</h2>
            <span role="status">{approved} {approved === 1 ? 'registro aprobado' : 'registros aprobados'}</span>
            <p>Descargá el resultado antes de iniciar otra importación.</p>
          </div>
          <div className="approval-actions">
            <button type="button" onClick={onDownload}>Descargar resultado (JSON)</button>
            <button type="button" className="secondary" onClick={onNewImport}>Nueva importación</button>
          </div>
        </section>
      ) : <section className="approval-panel" aria-labelledby="approval-title">
        <div>
          <h2 id="approval-title">Estado de la revisión</h2>
          <span role="status">{canFinish ? `${approved} registros aprobados. Listo para finalizar.`
            : `${approved} aprobados · ${toApprove.length} por aprobar · ${records.length - ready.length} pendientes`}</span>
        </div>
        <div className="approval-actions">
          <button type="button" className="secondary" disabled={!approved} onClick={onDownload}>Descargar aprobados (JSON)</button>
        </div>
      </section>}
      <div className="file-tabs" role="group" aria-label="Archivo de la tabla">
        <button type="button" aria-pressed={!selectedFile} className="secondary" onClick={() => {
          setSelectedFile(undefined)
          setSelectedBlock(undefined)
        }}>Todos los archivos</button>
        <select aria-label="Seleccionar archivo" value={selectedFile ?? ''} onChange={event => {
          const source = result.sources.find(item => item.file.id === event.currentTarget.value)
          setSelectedFile(source?.file.id)
          setSelectedBlock(source?.mapping?.block)
        }}>
          <option value="">Seleccionar archivo</option>
          {result.sources.map(({ file }) => <option key={file.id} value={file.id}>{file.name}</option>)}
        </select>
      </div>
      {selectedFile ? <ReviewGrid key={selectedFile} onMapColumn={onMapColumn} result={result} issues={byRecord} onCorrect={onCorrect} onCurrency={onCurrency}
        onConfirm={onConfirm} readyIds={readyIds} selectedBlock={selectedBlock} fileId={selectedFile}
        onSelectBlock={setSelectedBlock} headingRef={gridHeading} />
        : <AllIssues result={result} issues={pending} headingRef={gridHeading}
            onAdjust={onAdjust} onCorrect={onCorrect} onCurrency={onCurrency} onConfirm={onConfirm} />}
      {selectedFile && pending.some(issue => !issue.recordId && issue.origin.fileId === selectedFile) &&
        <button type="button" className="secondary" onClick={() => onAdjust(selectedFile)}>Ajustar archivo</button>}
      {duplicates.length > 0 && <section aria-labelledby="duplicates-title">
        <h2 id="duplicates-title">Coincidencias para resolver</h2>
        {duplicates.map(group => <details key={group.fingerprint}>
          <summary>{blockLabels[group.block]} · {group.recordIds.length} filas</summary>
          <div className="file-settings-body">
            {records.filter(record => group.recordIds.includes(record.id)).map(record => (
              <p key={record.id}>
                <strong>{record.origins[0].file} · Fila {record.origins[0].line}</strong>
                {' · '}{Object.entries(record.data).filter(([, value]) => value !== undefined)
                  .map(([field, value]) => `${fieldLabels[field]}: ${value}`).join(' · ')}
                {' '}<button type="button" className="secondary" onClick={() => onResolve(group.fingerprint, record.id)}>Conservar esta fila</button>
              </p>
            ))}
            {group.block !== 'empleados' && <button type="button" className="secondary" onClick={() => onResolve(group.fingerprint)}>Conservar como movimientos distintos</button>}
          </div>
        </details>)}
      </section>}
      <footer className="review-footer">
        {finished ? <p role="status">Importación finalizada. El resultado está disponible para descargar.</p> : <>
          <button type="button" className="secondary" onClick={onChangeFiles}>Cambiar archivos</button>
          {toApprove.length > 0 ? (
            <button type="button" onClick={() => onApprove(toApprove.map(record => record.id))}>
              Aprobar {toApprove.length} {toApprove.length === 1 ? 'registro' : 'registros'}
            </button>
          ) : (
            <button type="button" disabled={!canFinish} onClick={() => setClosedRevision(revision)}>Finalizar importación</button>
          )}
        </>}
      </footer>
    </>
  )
}
