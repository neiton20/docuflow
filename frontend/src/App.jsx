import { useRef, useState } from "react";
import { renderAsync } from "docx-preview";

export default function App() {
  const inputRef = useRef(null);
  const stageRef = useRef(null);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  async function openBuffer(buffer, name) {
    setBusy(true);
    setError("");
    setReady(false);
    setFileName(name);
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const host = stageRef.current;
    if (!host) {
      setBusy(false);
      setError("No se pudo preparar el visor.");
      return;
    }
    host.innerHTML = "";
    try {
      await renderAsync(buffer, host, null, {
        className: "docx",
        inWrapper: true,
        ignoreWidth: false,
        ignoreHeight: false,
        ignoreFonts: false,
        breakPages: true,
        ignoreLastRenderedPageBreak: false,
        experimental: true,
        trimXmlDeclaration: true,
        useBase64URL: true,
        renderHeaders: true,
        renderFooters: true,
        renderFootnotes: true,
        renderEndnotes: true,
      });
      setReady(true);
    } catch (err) {
      host.innerHTML = "";
      setError(
        err?.message
          ? `No se pudo abrir este Word: ${err.message}`
          : "No se pudo abrir este Word. Comprueba que sea un archivo .docx válido."
      );
    } finally {
      setBusy(false);
    }
  }

  async function openFile(file) {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".docx")) {
      setError("Solo se aceptan documentos Word .docx (el formato moderno de Word).");
      setReady(false);
      setFileName("");
      return;
    }
    const buffer = await file.arrayBuffer();
    await openBuffer(buffer, file.name);
  }

  function onInput(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    openFile(file);
  }

  function onDrop(event) {
    event.preventDefault();
    setDragOver(false);
    openFile(event.dataTransfer.files?.[0]);
  }

  function reset() {
    setReady(false);
    setFileName("");
    setError("");
    if (stageRef.current) stageRef.current.innerHTML = "";
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="mark">W</span>
          <div>
            <strong>DocuFlow</strong>
            <span>Visor de Word</span>
          </div>
        </div>
        <div className="actions">
          {ready && (
            <button type="button" className="ghost" onClick={reset}>
              Cerrar documento
            </button>
          )}
          <button type="button" className="primary" onClick={() => inputRef.current?.click()} disabled={busy}>
            {ready ? "Importar otro Word" : "Importar Word"}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            hidden
            onChange={onInput}
          />
        </div>
      </header>

      {!ready && (
        <main
          className={`drop ${dragOver ? "over" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
        >
          <div className="card">
            <p className="kicker">Página principal</p>
            <h1>Importa cualquier Word y míralo tal cual</h1>
            <p className="lead">
              Arrastra un archivo <code>.docx</code> o selecciónalo. Se muestra el documento con su
              formato: páginas, estilos, tablas, imágenes, encabezados y pies. No hace falta
              convertirlo ni reescribirlo.
            </p>
            <button type="button" className="primary large" onClick={() => inputRef.current?.click()} disabled={busy}>
              {busy ? "Abriendo…" : "Elegir documento"}
            </button>
            {error && <p className="error">{error}</p>}
            <ul className="notes">
              <li>Acepta documentos complejos: tablas anidadas, listas, imágenes y estilos propios.</li>
              <li>El archivo se lee en tu navegador. No se envía a un servidor.</li>
              <li>El formato antiguo .doc (Word 97-2003) no es compatible; guárdalo como .docx.</li>
            </ul>
          </div>
        </main>
      )}

      <section className={`stage-wrap ${ready ? "visible" : ""}`} aria-live="polite">
        {ready && (
          <div className="doc-meta">
            <span>{fileName}</span>
            <span>Vista fiel del documento</span>
          </div>
        )}
        {busy && <p className="status">Renderizando el documento…</p>}
        {error && ready === false && busy === false && fileName && <p className="error center">{error}</p>}
        <div ref={stageRef} className="stage" />
      </section>
    </div>
  );
}
