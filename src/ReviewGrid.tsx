import { useState, type FormEvent, type Ref } from 'react'
import type { Correction, Result, ReviewedRecord, Source } from './engine'
import { blockLabels, fieldLabels } from './labels'
import { blocks, schemas, type Block, type Issue } from './model'
import { ColumnSelect } from './MappingEditor'
import { normalizeDate, normalizePeriod } from './normalize'

export const currencies = ['USD', 'VES', 'ARS', 'EUR']
const paymentFrequencies = ['semanal', 'quincenal', 'mensual']
const bonusFrequencies = ['único', 'mensual', 'trimestral', 'anual']

type Props = {
  result: Result
  issues: ReadonlyMap<string, Issue[]>
  onCorrect: (change: Correction) => void
  onCurrency: (ids: string[], value: string) => void
  onConfirm: (id: string) => void
  selectedBlock?: Block
  onSelectBlock: (block: Block) => void
  headingRef: Ref<HTMLHeadingElement>
  fileId?: string
  onMapColumn: (source: Source, field: string, column?: number) => void
  readyIds: ReadonlySet<string>
}

function RowSource({ record }: { record: ReviewedRecord }) {
  return <td>{record.origins.map(({ fileId, file, line, segment }) =>
    <span className="record-source" key={JSON.stringify([fileId, line, segment])} title={file}>
      {file}<br />Fila {line}{segment ? ` · Bono ${segment}` : ''}
    </span>,
  )}</td>
}

export function CellEditor({ label, field, initial, onSave }: {
  label: string
  field: string
  initial: string
  onSave: (value: string) => void
}) {
  const [value, setValue] = useState(initial)
  const options = field === 'frecuenciaPago' ? paymentFrequencies : field === 'frecuencia' ? bonusFrequencies : undefined
  const changed = value.trim() !== initial.trim()
  return (
    <form className="cell-editor" onSubmit={event => {
      event.preventDefault()
      if (!changed) return
      const input = value.trim()
      const normalize = field === 'fechaIngreso' ? normalizeDate : field === 'periodo' ? normalizePeriod : undefined
      if (normalize) setValue(normalize(input) ?? input)
      onSave(input)
    }}>
      {options ? (
        <select aria-label={label} value={value} onChange={event => setValue(event.currentTarget.value)}>
          <option value={initial}>{initial || 'Elegir frecuencia'}</option>
          {options.filter(option => option !== initial).map(option => <option key={option}>{option}</option>)}
        </select>
      ) : (
        <input aria-label={label} value={value} placeholder={field === 'moneda' ? 'Ej. USD' : 'Completar'}
          list={field === 'moneda' ? 'currency-suggestions' : undefined}
          maxLength={field === 'moneda' ? 3 : undefined}
          onChange={event => setValue(event.currentTarget.value)} />
      )}
      {changed && <button type="submit" className="secondary">Guardar</button>}
    </form>
  )
}

export function CurrencyBatch({ ids, onCurrency }: Pick<Props, 'onCurrency'> & { ids: string[] }) {
  const [choice, setChoice] = useState('')
  const [other, setOther] = useState('')
  const currency = choice === 'other' ? other.trim().toUpperCase() : choice

  function submit(event: FormEvent) {
    event.preventDefault()
    if (/^[A-Z]{3}$/.test(currency)) onCurrency(ids, currency)
  }

  return (
    <form className="currency-batch" onSubmit={submit}>
      <label className="field">
        <span>Moneda para las {ids.length} celdas vacías</span>
        <select value={choice} onChange={event => setChoice(event.currentTarget.value)}>
          <option value="">Elegir moneda</option>
          {currencies.map(code => <option key={code}>{code}</option>)}
          <option value="other">Otra moneda</option>
        </select>
      </label>
      {choice === 'other' && <label className="field">
        <span>Código de moneda</span>
        <input value={other} maxLength={3} placeholder="Ej. COP" onChange={event => setOther(event.currentTarget.value)} />
      </label>}
      <button type="submit" disabled={!/^[A-Z]{3}$/.test(currency)}>Confirmar y completar</button>
      <small>Usalo si la misma moneda aplica a todas esas filas.</small>
    </form>
  )
}

export function canEditIssue(issue: Issue) {
  return issue.severity === 'error' && !issue.reason.startsWith('Posible duplicado')
    && !issue.reason.includes('varios empleados') && issue.reason !== 'El empleado vinculado tiene datos pendientes.'
}

export function ReviewGrid({ result, issues, onCorrect, onCurrency, onConfirm, selectedBlock, onSelectBlock, headingRef, readyIds, fileId, onMapColumn }: Props) {
  const records = result.records.filter(record => !record.consolidatedInto
    && (!fileId || record.origins.some(origin => origin.fileId === fileId)))
  const available = blocks.filter(block => records.some(record => record.block === block))
  const [showAllRows, setShowAllRows] = useState(false)
  const [editingField, setEditingField] = useState<string>()
  const active = (selectedBlock && available.includes(selectedBlock) ? selectedBlock : undefined)
    ?? available.find(kind => records.some(record => record.block === kind && issues.has(record.id)))
    ?? available[0]
  if (!active) return <h2 ref={headingRef} tabIndex={-1}>Este archivo no tiene registros para mostrar</h2>

  const rows = records.filter(record => record.block === active)
  const corrections = new Map(result.corrections.map(change =>
    [JSON.stringify([change.recordId, change.field]), change.value],
  ))
  const fields = Object.keys(schemas[active].shape)
  const source = result.sources.find(item => item.file.id === fileId && item.mapping?.block === active)
  const editingColumn = editingField && fields.includes(editingField) ? editingField : undefined
  const missingMoney = active === 'empleados' ? rows.filter(record => issues.get(record.id)?.some(issue =>
    issue.field === 'moneda' && issue.reason === 'Falta un valor obligatorio.',
  )).map(record => record.id) : []
  const pending = rows.filter(row => !readyIds.has(row.id))
  const visibleRows = showAllRows ? rows : pending

  return (
    <section aria-labelledby="grid-title">
      <div className="grid-heading">
        <div>
          <h2 id="grid-title" tabIndex={-1} ref={headingRef}>Datos importados</h2>
          <span className="muted" role="status">{pending.length ? `${pending.length} de ${rows.length} filas para revisar` : 'Sin pendientes en este bloque'}</span>
        </div>
        {available.length > 1 && <label className="field">
          <span>Datos a mostrar</span>
          <select value={active} onChange={event => onSelectBlock(event.currentTarget.value as Block)}>
            {available.map(kind => <option key={kind} value={kind}>{blockLabels[kind]}</option>)}
          </select>
        </label>}
      </div>
      <label className="grid-fields">
        <input type="checkbox" checked={showAllRows} onChange={event => setShowAllRows(event.currentTarget.checked)} />
        Mostrar todas las filas
      </label>
      {missingMoney.length > 1 && <CurrencyBatch ids={missingMoney} onCurrency={(ids, value) => {
        onSelectBlock(active)
        onCurrency(ids, value)
      }} />}
      <datalist id="currency-suggestions">
        {currencies.map(code => <option key={code} value={code} />)}
      </datalist>
      {source && editingColumn && <div className="column-mapping">
        <ColumnSelect key={editingColumn} autoFocus headers={source.file.headers} label={`Columna de origen para ${fieldLabels[editingColumn]}`}
          value={source.mapping?.columns[editingColumn]}
          onChange={column => {
            onMapColumn(source, editingColumn, column)
            setEditingField(undefined)
          }} />
        <button type="button" className="secondary" onClick={() => setEditingField(undefined)}>Cerrar</button>
      </div>}
      <div className="table-scroll grid-scroll" tabIndex={0} role="region" aria-labelledby="grid-title">
        <table className="review-grid">
          <thead><tr>
            {fields.map(field => <th key={field} scope="col">
              {source ? <button className="column-label" type="button" aria-expanded={editingColumn === field}
                aria-label={`Cambiar columna de origen para ${fieldLabels[field]}`}
                onClick={() => setEditingField(editingColumn === field ? undefined : field)}>
                {fieldLabels[field]} <span aria-hidden="true">▾</span>
              </button> : fieldLabels[field]}
            </th>)}
            <th scope="col">Origen</th>
          </tr></thead>
          <tbody>{!visibleRows.length && <tr><td colSpan={fields.length + 1}>Todas las filas de este bloque están listas.</td></tr>}
          {visibleRows.map(record => (
            <tr key={record.id}>
              {fields.map(field => {
                const pending = (issues.get(record.id) ?? []).filter(issue => issue.field === field)
                const correction = corrections.get(JSON.stringify([record.id, field]))
                const editable = correction !== undefined || pending.some(canEditIssue)
                const normalizedDate = field === 'fechaIngreso' || field === 'periodo' ? record.data[field] : undefined
                const initial = String(normalizedDate ?? correction ?? record.original[field] ?? '')
                const severity = pending.some(issue => issue.severity === 'error') ? 'error' : 'advertencia'
                const name = [record.data.nombre, record.data.apellido].filter(Boolean).join(' ')
                return (
                  <td key={field} className={pending.length ? `grid-cell ${severity}` : undefined}>
                    {editable ? <CellEditor key={initial} initial={initial} field={field}
                      label={`${fieldLabels[field]} · ${name || 'registro'} · fila ${record.origins[0].line}`}
                      onSave={value => {
                        onSelectBlock(active)
                        onCorrect({ recordId: record.id, field, value })
                      }} />
                      : record.data[field] ?? '—'}
                    {pending.map(issue => <small key={issue.id} className="cell-issue">
                      {issue.reason === 'Falta un valor obligatorio.' ? 'Falta este dato' : issue.reason}
                      {issue.severity === 'advertencia' && <button type="button" className="secondary"
                        onClick={() => onConfirm(issue.id)}>Confirmar valor</button>}
                    </small>)}
                  </td>
                )
              })}
              <RowSource record={record} />
            </tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  )
}
