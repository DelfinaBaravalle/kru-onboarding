import type { Ref } from 'react'
import type { Correction, Result } from './engine'
import { fieldLabels } from './labels'
import type { Issue } from './model'
import { canEditIssue, CellEditor, currencies, CurrencyBatch } from './ReviewGrid'

export function AllIssues({ result, issues, headingRef, onAdjust, onCorrect, onCurrency, onConfirm }: {
  result: Result
  issues: Issue[]
  headingRef: Ref<HTMLHeadingElement>
  onAdjust: (fileId: string) => void
  onCorrect: (change: Correction) => void
  onCurrency: (ids: string[], value: string) => void
  onConfirm: (id: string) => void
}) {
  const issuesByFile = new Map<string, Issue[]>()
  for (const issue of issues) {
    const fileId = issue.origin.fileId
    const fileIssues = issuesByFile.get(fileId) ?? []
    fileIssues.push(issue)
    issuesByFile.set(fileId, fileIssues)
  }
  const records = new Map(result.records.map(record => [record.id, record]))
  const corrections = new Map(result.corrections.map(change =>
    [JSON.stringify([change.recordId, change.field]), change.value],
  ))
  const missingMoney = [...new Set(issues.flatMap(issue =>
    issue.recordId && issue.field === 'moneda' && issue.reason === 'Falta un valor obligatorio.' ? [issue.recordId] : [],
  ))]

  return (
    <section aria-labelledby="all-issues-title">
      <h2 id="all-issues-title" tabIndex={-1} ref={headingRef}>Pendientes de todos los archivos</h2>
      {missingMoney.length > 1 && <CurrencyBatch ids={missingMoney} onCurrency={onCurrency} />}
      <datalist id="currency-suggestions">
        {currencies.map(code => <option key={code} value={code} />)}
      </datalist>
      {issues.length ? [...issuesByFile].map(([fileId, fileIssues]) => (
        <section className="issue-file" key={fileId} aria-labelledby={`issue-file-${fileId}`}>
          <h3 id={`issue-file-${fileId}`}>{fileIssues[0].origin.file}</h3>
          <div className="table-scroll grid-scroll" tabIndex={0} role="region" aria-labelledby={`issue-file-${fileId}`}>
            <table className="all-issues-table">
              <thead><tr>
                <th scope="col">Fila</th>
                <th scope="col">Campo</th>
                <th scope="col">Qué falta revisar</th>
                <th scope="col">Valor o acción</th>
              </tr></thead>
              <tbody>{fileIssues.map((issue, index) => {
                const record = issue.recordId ? records.get(issue.recordId) : undefined
                const field = fieldLabels[issue.field] ?? issue.field
                const name = record && [record.data.nombre, record.data.apellido].filter(Boolean).join(' ')
                const { file, fileId, line, segment } = issue.origin
                const initial = (record && corrections.get(JSON.stringify([record.id, issue.field]))) ?? issue.original ?? ''
                return <tr key={`${issue.id}-${index}`}>
                  <td>{line}{segment ? ` · Bono ${segment}` : ''}{name && <span className="record-source">{name}</span>}</td>
                  <td>{field}</td>
                  <td className={`grid-cell ${issue.severity}`}>{issue.reason}</td>
                  <td>{record && canEditIssue(issue) ? <CellEditor key={initial} initial={initial} field={issue.field}
                    label={`${field} · ${name || 'registro'} · fila ${line} · ${file}`}
                    onSave={value => onCorrect({ recordId: record.id, field: issue.field, value })} />
                    : issue.severity === 'advertencia' ? <button type="button" className="secondary"
                      onClick={() => onConfirm(issue.id)}>Confirmar valor{issue.original ? ` (${issue.original})` : ''}</button>
                    : !record ? <button type="button" className="secondary" onClick={() => onAdjust(fileId)}>Ajustar archivo</button>
                    : issue.original || '—'}</td>
                </tr>
              })}</tbody>
            </table>
          </div>
        </section>
      )) : <p className="empty">Sin pendientes. Elegí un archivo para consultar sus datos.</p>}
    </section>
  )
}
