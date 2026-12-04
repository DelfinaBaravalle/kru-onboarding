import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { readCsv } from './csv'
import { processImport, type Result, type ReviewState, type Source } from './engine'
import { MappingEditor } from './MappingEditor'
import { suggestBlock, suggestMapping } from './mapping'
import { ImportResults } from './ImportResults'
import { approve, confirmWarning, correct, exportResult, fillMissing, resolveCoincidence } from './review'
import './styles.css'

function parseSource(id: string, name: string, text: string, delimiter?: ',' | ';'): Source {
  const file = readCsv(id, name, text, delimiter)
  const block = suggestBlock(file)
  return { file, mapping: block ? suggestMapping(file, block) : undefined }
}

function downloadApproved(result: Result, uploadErrors: Parameters<typeof exportResult>[1]) {
  const body = JSON.stringify(exportResult(result, uploadErrors), null, 2)
  const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${result.client.replace(/[^\p{L}\p{N}-]+/gu, '-')}-resultado.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function App() {
  const [review, setReview] = useState<ReviewState>({})
  const [reviewError, setReviewError] = useState('')
  const [showResults, setShowResults] = useState(false)
  const [client, setClient] = useState('')
  const [sources, setSources] = useState<Source[]>([])
  const [activeFile, setActiveFile] = useState<string>()
  const [loading, setLoading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [uploadErrors, setUploadErrors] = useState<{ archivo: string; motivo: string }[]>([])
  const titleRef = useRef<HTMLHeadingElement>(null)
  const settingsHeading = useRef<HTMLHeadingElement>(null)
  const fileNumber = useRef(0)
  const selected = sources.find(source => source.file.id === activeFile)

  useEffect(() => { titleRef.current?.focus() }, [showResults])
  useEffect(() => { settingsHeading.current?.focus() }, [activeFile])

  async function addFiles(files: File[]) {
    if (!files.length || loading) return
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
        read.status === 'rejected' ? [{ archivo: files[index].name, motivo: 'No se pudo cargar. Elegí un CSV legible.' }] : [],
      ))
    } finally {
      setLoading(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (client.trim() && sources.length && !loading) setShowResults(true)
  }

  function updateSource(updated: Source) {
    setSources(current => current.map(source => source.file.id === activeFile ? updated : source))
    setActiveFile(updated.file.id)
  }

  const result = showResults ? processImport(client.trim(), sources, review) : undefined
  function applyReview(action: () => ReviewState) {
    try {
      setReview(action())
      setReviewError('')
    } catch (error) {
      setReviewError(error instanceof Error ? error.message : 'No se pudo guardar la corrección.')
    }
  }

  function startNewImport() {
    if (!window.confirm('¿Iniciar otra importación? Esta revisión se borrará de la sesión.')) return
    setReview({})
    setReviewError('')
    setSources([])
    setClient('')
    setActiveFile(undefined)
    setUploadErrors([])
    setShowResults(false)
  }
  return (
    <>
      <header className="app-header"><div className="shell topbar">
        <span className="brand"><img src={new URL('./assets/kru-logo.png', import.meta.url).href} alt="Kru" width="957" height="256" /></span>
        <span>Importación de clientes</span>
      </div></header>
      <main className={result ? 'shell' : 'shell upload-page'}>
        <h1 ref={titleRef} tabIndex={-1}>{result ? client.trim() : 'Importar datos'}</h1>
        {result ? (
          <div className="results">
            {uploadErrors.length > 0 && <ul role="alert" className="notice">{uploadErrors.map((error, index) => <li key={index}>{error.archivo} · {error.motivo}</li>)}</ul>}
            {reviewError && <p className="notice" role="alert">{reviewError}</p>}
            <ImportResults result={result} hasUploadErrors={uploadErrors.length > 0}
              onCorrect={change => applyReview(() => correct(result, review, [change]))}
              onCurrency={(ids, value) => applyReview(() => fillMissing(result, review, ids, 'moneda', value))}
              onApprove={ids => applyReview(() => approve(result, review, ids))}
              onDownload={() => downloadApproved(result, uploadErrors)}
              onConfirm={id => applyReview(() => confirmWarning(result, review, id))}
              onResolve={(fingerprint, keep) => applyReview(() => resolveCoincidence(result, review, fingerprint, keep))}
              onNewImport={startNewImport}
              onChangeFiles={() => {
                setActiveFile(undefined)
                setShowResults(false)
              }}
              onAdjust={setActiveFile}
              onMapColumn={(source, field, column) => {
                if (!source.mapping) return
                const mapping = { ...source.mapping, columns: { ...source.mapping.columns, [field]: column } }
                setSources(current => current.map(item => item.file.id === source.file.id ? { ...item, mapping } : item))
              }} />
            {selected && <section className="file-settings" aria-labelledby="file-repair-title">
              <div className="grid-heading">
                <h2 id="file-repair-title" tabIndex={-1} ref={settingsHeading}>Revisar lectura del archivo</h2>
                <button type="button" className="secondary" onClick={() => setActiveFile(undefined)}>Cerrar</button>
              </div>
              <MappingEditor key={selected.file.id} source={selected}
                onMapping={mapping => updateSource({ ...selected, mapping })}
                onDelimiter={delimiter => updateSource(parseSource(String(++fileNumber.current), selected.file.name, selected.file.text, delimiter))}
              />
            </section>}
          </div>
        ) : (
          <form onSubmit={submit}>
              <label className="field client-field">
                <span>Nombre del cliente</span>
                <input required value={client} onChange={event => { setClient(event.currentTarget.value); setReview({}); setReviewError('') }} placeholder="Ej. Panadería La Espiga" />
              </label>
              <div className={dragging ? 'upload is-dragging' : 'upload'}
                onDragOver={event => {
                  if (!event.dataTransfer.types.includes('Files')) return
                  event.preventDefault()
                  event.dataTransfer.dropEffect = loading ? 'none' : 'copy'
                  setDragging(!loading)
                }}
                onDragLeave={event => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
                }}
                onDrop={event => {
                  event.preventDefault()
                  setDragging(false)
                  void addFiles(Array.from(event.dataTransfer.files))
                }}>
                <label className="file-picker">
                  <span className="file-mark" aria-hidden="true"><span>CSV</span></span>
                  <strong>Arrastrá tus CSV acá</strong>
                  <span className="file-picker-action">{loading ? 'Leyendo archivos…' : 'Elegir archivos'}</span>
                  <input className="visually-hidden" aria-label="Archivos CSV" type="file" accept=".csv,text/csv"
                    multiple disabled={loading} onChange={event => {
                      const files = Array.from(event.currentTarget.files ?? [])
                      event.currentTarget.value = ''
                      void addFiles(files)
                    }} />
                </label>
              </div>
              {loading && <p role="status">Leyendo archivos…</p>}
              {uploadErrors.length > 0 && <ul role="alert" className="notice">{uploadErrors.map((error, index) => <li key={index}>{error.archivo} · {error.motivo}</li>)}</ul>}
              {sources.length > 0 && <ul className="file-list">{sources.map(({ file }) => (
                <li key={file.id}>
                  <span>{file.name} <small>{file.rows.length} filas</small></span>
                  <button type="button" className="secondary" aria-label={`Quitar ${file.name}`}
                    onClick={() => setSources(current => current.filter(source => source.file.id !== file.id))}>Quitar</button>
                </li>
              ))}</ul>}
            <div className="actions upload-actions">
              <p>Los datos se procesan en este navegador.</p>
              <button type="submit" disabled={!client.trim() || !sources.length || loading}>Importar archivos</button>
            </div>
          </form>
        )}
      </main>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
