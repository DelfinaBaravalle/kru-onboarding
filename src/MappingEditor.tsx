import { blocks, schemas, type Block } from './model'
import { suggestMapping, type AmountFormat, type Mapping } from './mapping'
import { blockLabels, fieldLabels, optionalFields } from './labels'
import type { Source } from './engine'

type Props = {
  source: Source
  onMapping: (mapping?: Mapping) => void
  onDelimiter: (delimiter: ',' | ';') => void
}

export function ColumnSelect({ headers, value, label, onChange, autoFocus }: {
  headers: readonly string[]
  value?: number
  label: string
  onChange: (column?: number) => void
  autoFocus?: boolean
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select autoFocus={autoFocus} aria-label={label} value={value ?? ''} onChange={event => {
        const selected = event.currentTarget.value
        onChange(selected === '' ? undefined : Number(selected))
      }}>
        <option value="">Sin asignar</option>
        {headers.map((header, index) => (
          <option key={index} value={index}>{header || 'Sin encabezado'} · Columna {index + 1}</option>
        ))}
      </select>
    </label>
  )
}

export function MappingEditor({ source: { file, mapping }, onMapping, onDelimiter }: Props) {
  const fields = mapping ? Object.keys(schemas[mapping.block].shape) : []
  return (
    <section className="mapping-editor">
      <h3>{file.name}</h3>
      <div className="settings">
        <label className="field">
          <span>Tipo de información</span>
          <select value={mapping?.block ?? ''} onChange={event => {
            const type = event.currentTarget.value as Block | ''
            onMapping(type ? suggestMapping(file, type) : undefined)
          }}>
            <option value="">Seleccionar tipo</option>
            {blocks.map(block => <option key={block} value={block}>{blockLabels[block]}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Separador de columnas</span>
          <select value={file.delimiter} onChange={event => onDelimiter(event.currentTarget.value as ',' | ';')}>
            <option value=",">Coma</option>
            <option value=";">Punto y coma</option>
          </select>
        </label>
        {mapping && (
          <label className="field">
            <span>Formato numérico</span>
            <select value={mapping.amountFormat ?? ''} onChange={event => onMapping({
              ...mapping, amountFormat: (event.currentTarget.value || undefined) as AmountFormat | undefined,
            })}>
              <option value="">Detectar valores inequívocos</option>
              <option value="decimal-comma">Coma decimal · 1.250,50</option>
              <option value="decimal-point">Punto decimal · 1,250.50</option>
            </select>
          </label>
        )}
      </div>
      {file.problems.length > 0 && <ul className="notice">{file.problems.map(problem => <li key={problem}>{problem}</li>)}</ul>}
      <details open>
        <summary>Vista previa · {file.rows.length} filas</summary>
        {file.headers.length ? (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Vista previa del archivo">
            <table>
              <thead><tr><th scope="col">Fila</th>{file.headers.map((header, index) => <th scope="col" key={index}>{header || 'Sin encabezado'}</th>)}</tr></thead>
              <tbody>{file.rows.slice(0, 5).map(row => (
                <tr key={row.origin.line}>
                  <td>{row.origin.line}</td>
                  {file.headers.map((_, index) => <td key={index}>{row.cells[index] || '—'}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="muted">El archivo no contiene encabezados.</p>}
      </details>
      {mapping && (
        <fieldset>
          <legend>Correspondencia de columnas</legend>
          <div className="settings">
            {mapping.block === 'empleados' && (
              <>
                <ColumnSelect label="Nombre completo (Apellido, Nombre)" headers={file.headers}
                  value={mapping.fullName} onChange={fullName => onMapping({ ...mapping, fullName })} />
                <ColumnSelect label="Bonos incluidos" headers={file.headers}
                  value={mapping.embeddedBonuses} onChange={embeddedBonuses => onMapping({ ...mapping, embeddedBonuses })} />
              </>
            )}
            {fields.map(field => (
              <ColumnSelect key={field} label={fieldLabels[field] + (optionalFields.has(field) ? ' (opcional)' : '')}
                headers={file.headers} value={mapping.columns[field]}
                onChange={value => onMapping({ ...mapping, columns: { ...mapping.columns, [field]: value } })} />
            ))}
          </div>
        </fieldset>
      )}
    </section>
  )
}
