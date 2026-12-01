import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { readCsv } from './csv'
import { processImport, type Result, type Source } from './engine'
import { blockLabels, fieldLabels } from './labels'
import { MappingEditor } from './MappingEditor'
import { suggestBlock, suggestMapping } from './mapping'
import { blocks, type Block } from './model'
import './styles.css'

const steps = ['Cargar archivos', 'Confirmar mapeo', 'Ver resultados'] as const
const statusLabels = { completo: 'Completo', parcial: 'Parcial', faltante: 'Faltante' }

function parseSource(id: string, name: string, text: string, delimiter?: ',' | ';'): Source {
  const file = readCsv(id, name, text, delimiter)
  const block = suggestBlock(file)
  return { file, mapping: block ? suggestMapping(file, block) : undefined }
}

function ImportResults({ result }: { result: Result }) {
  const [filter, setFilter] = useState<Block | ''>('')
  const issues = filter ? result.issues.filter(issue => issue.block === filter) : result.issues
  return (
    <>
      <section aria-labelledby="checklist-title">
        <h3 id="checklist-title">Checklist de información</h3>
        <ul className="checklist">
          {blocks.map(block => (
            <li key={block}>
              <span>{blockLabels[block]}</span>
              <span className={`status ${result.checklist[block]}`}>{statusLabels[result.checklist[block]]}</span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="issues-title">
        <div className="section-heading">
          <h3 id="issues-title">Incidencias ({issues.length})</h3>
          <label className="field">
            <span>Bloque de información</span>
            <select value={filter} onChange={event => setFilter(event.currentTarget.value as Block | '')}>
              <option value="">Todos los bloques</option>
              {blocks.map(block => <option key={block} value={block}>{blockLabels[block]}</option>)}
            </select>
          </label>
        </div>
        {issues.length ? (
          <div className="table-border table-scroll" tabIndex={0} role="region" aria-labelledby="issues-title">
            <table>
              <thead><tr>{['Archivo', 'Fila', 'Campo', 'Valor original', 'Motivo', 'Estado'].map(label =>
                <th key={label} scope="col">{label}</th>,
              )}</tr></thead>
              <tbody>{issues.map((issue, index) => (
                <tr key={`${issue.id}-${index}`}>
                  <td>{issue.origin.file}</td>
                  <td>{issue.origin.line}{issue.origin.segment ? ` · Bono ${issue.origin.segment}` : ''}</td>
                  <td>{fieldLabels[issue.field] ?? issue.field}</td>
                  <td>{issue.original?.trim() ? issue.original : '—'}</td>
                  <td>{issue.reason}</td>
                  <td><span className={`status ${issue.severity}`}>{issue.status === 'resuelto' ? 'Resuelto' : issue.severity === 'error' ? 'Error pendiente' : 'Advertencia pendiente'}</span></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="empty">Sin incidencias en esta vista.</p>}
      </section>
    </>
  )
}

function App() {
  const [step, setStep] = useState(0)
  const [client, setClient] = useState('')
  const [sources, setSources] = useState<Source[]>([])
  const [activeFile, setActiveFile] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploadErrors, setUploadErrors] = useState<string[]>([])
  const [result, setResult] = useState<Result>()
  const titleRef = useRef<HTMLHeadingElement>(null)
  const fileNumber = useRef(0)
  const selected = sources.find(source => source.file.id === activeFile) ?? sources[0]

  useEffect(() => { titleRef.current?.focus() }, [step])

  async function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ''
    if (!files.length) return
    setLoading(true)
    setUploadErrors([])
    try {
      const reads = await Promise.allSettled(files.map(async file => {
        if (!/\.csv$/i.test(file.name)) throw new Error('Seleccioná un archivo CSV.')
        const id = String(++fileNumber.current)
        return parseSource(id, file.name, await file.text())
      }))
      const loaded = reads.flatMap(read => read.status === 'fulfilled' ? [read.value] : [])
      setSources(current => [...current, ...loaded])
      setUploadErrors(reads.flatMap((read, index) =>
        read.status === 'rejected' ? [`No se pudo cargar ${files[index].name}. Elegí un CSV legible.`] : [],
      ))
    } finally {
      setLoading(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (step === 0 && client.trim() && sources.length && !loading) {
      setStep(1)
    } else if (step === 1 && sources.every(source => source.mapping)) {
      setResult(processImport(client.trim(), sources))
      setStep(2)
    }
  }

  function updateSource(updated: Source) {
    setSources(current => current.map(source => source.file.id === updated.file.id ? updated : source))
  }

  const pendingMappings = sources.filter(source => !source.mapping).length
  return (
    <>
      <header className="app-header"><div className="shell topbar">
        <span className="brand">Kru</span>
        <span>Importación de clientes</span>
      </div></header>
      <main className="shell">
        <h1>Importar datos</h1>
        <nav aria-label="Progreso de importación">
          <ol className="steps">
            {steps.map((label, index) => (
              <li key={label} aria-current={step === index ? 'step' : undefined} className={step >= index ? 'reached' : ''}>
                <span className="step-number">{index + 1}</span><span>{label}</span>
              </li>
            ))}
          </ol>
        </nav>
        <form onSubmit={submit}>
          <div className="page-heading">
            <h2 ref={titleRef} tabIndex={-1}>{steps[step]}</h2>
            {step > 0 && <span className="client-name">{client.trim()}</span>}
          </div>
          {step === 0 && (
            <>
              <label className="field client-field">
                <span>Nombre del cliente</span>
                <input required value={client} onChange={event => setClient(event.currentTarget.value)} placeholder="Ej. Panadería La Espiga" />
              </label>
              <div className="upload">
                <label className="field">
                  <span>Archivos CSV</span>
                  <input type="file" accept=".csv,text/csv" multiple disabled={loading} onChange={addFiles} />
                </label>
                <p>Podés agregar varios archivos. Los datos se procesan en este navegador.</p>
              </div>
              {loading && <p role="status">Leyendo archivos…</p>}
              {uploadErrors.length > 0 && <ul role="alert" className="notice">{uploadErrors.map((error, index) => <li key={index}>{error}</li>)}</ul>}
              {sources.length > 0 && <ul className="file-list">{sources.map(({ file }) => (
                <li key={file.id}>
                  <span>{file.name} <small>{file.rows.length} filas</small></span>
                  <button type="button" className="secondary" aria-label={`Quitar ${file.name}`}
                    onClick={() => setSources(current => current.filter(source => source.file.id !== file.id))}>Quitar</button>
                </li>
              ))}</ul>}
            </>
          )}
          {step === 1 && selected && (
            <>
              <p className="muted">Revisá el tipo y las columnas de cada archivo. Los campos requeridos sin asignar aparecerán como incidencias.</p>
              <label className="field file-select">
                <span>Archivo a revisar</span>
                <select value={selected.file.id} onChange={event => setActiveFile(event.currentTarget.value)}>
                  {sources.map(({ file }) => <option key={file.id} value={file.id}>{file.name}</option>)}
                </select>
              </label>
              <MappingEditor source={selected}
                onMapping={mapping => updateSource({ ...selected, mapping })}
                onDelimiter={delimiter => updateSource(parseSource(selected.file.id, selected.file.name, selected.file.text, delimiter))}
              />
              {pendingMappings > 0 && <p className="notice" role="status">Elegí el tipo de información para los archivos pendientes ({pendingMappings}).</p>}
            </>
          )}
          {step === 2 && result && <ImportResults result={result} />}
          <div className="actions">
            {step > 0 && <button type="button" className="secondary" onClick={() => setStep(step - 1)}>Volver</button>}
            {step === 0 && <button type="submit" disabled={!client.trim() || !sources.length || loading}>Revisar mapeo</button>}
            {step === 1 && <button type="submit" disabled={pendingMappings > 0}>Confirmar mapeo y procesar</button>}
          </div>
        </form>
      </main>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
