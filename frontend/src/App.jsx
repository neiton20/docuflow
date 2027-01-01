import { useEffect, useRef, useState } from "react";
import { renderAsync } from "docx-preview";
import { FileText, Pencil, Plus, Trash2, X } from "lucide-react";

const STORAGE_KEY = "docuflow.fields.v1";

const DEFAULT_FIELDS = [
  { id: "nombre", name: "Nombre", description: "Nombre de la persona" },
  { id: "cedula", name: "Cédula", description: "Documento de identidad" },
  { id: "fecha", name: "Fecha", description: "Fecha" },
  { id: "direccion", name: "Dirección", description: "Dirección" },
];

function loadFields() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_FIELDS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_FIELDS;
    return parsed;
  } catch {
    return DEFAULT_FIELDS;
  }
}

function repairTables(root) {
  root.querySelectorAll("table").forEach((table) => {
    const rows = [...table.rows];
    if (!rows.length) return;
    const colCount = Math.max(
      ...rows.map((row) => [...row.cells].reduce((count, cell) => count + (cell.colSpan || 1), 0))
    );
    if (colCount < 2) return;

    const weights = Array(colCount).fill(0);
    rows.slice(0, 6).forEach((row) => {
      let index = 0;
      [...row.cells].forEach((cell) => {
        const span = cell.colSpan || 1;
        const weight = Math.max(6, (cell.innerText || "").replace(/\s+/g, " ").trim().length);
        for (let offset = 0; offset < span && index + offset < colCount; offset += 1) {
          weights[index + offset] += weight / span;
        }
        index += span;
      });
    });

    const firstRow = [...rows[0].cells];
    const collapsed = firstRow.some((cell) => {
      const box = cell.getBoundingClientRect();
      return box.width < 36 && (cell.innerText || "").trim().length > 0;
    });
    const tableWidth = table.getBoundingClientRect().width;
    const pageWidth = table.closest("section")?.getBoundingClientRect().width || tableWidth;
    if (!collapsed && tableWidth > pageWidth * 0.72) {
      table.querySelectorAll("td, th").forEach((cell) => {
        cell.style.hyphens = "manual";
        cell.style.wordBreak = "normal";
      });
      return;
    }

    const sum = weights.reduce((total, value) => total + value, 0) || 1;
    table.style.tableLayout = "fixed";
    table.style.width = "100%";
    table.style.borderCollapse = "collapse";
    let colgroup = table.querySelector("colgroup");
    if (!colgroup) {
      colgroup = document.createElement("colgroup");
      table.prepend(colgroup);
    }
    colgroup.replaceChildren();
    weights.forEach((weight) => {
      const col = document.createElement("col");
      col.style.width = `${Math.max(12, (weight / sum) * 100)}%`;
      colgroup.appendChild(col);
    });
    table.querySelectorAll("td, th").forEach((cell) => {
      cell.style.hyphens = "manual";
      cell.style.wordBreak = "normal";
      cell.style.overflowWrap = "break-word";
      cell.style.whiteSpace = "normal";
      cell.style.verticalAlign = "top";
    });
  });
}

export default function App() {
  const inputRef = useRef(null);
  const stageRef = useRef(null);
  const [module, setModule] = useState("documento");
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [fields, setFields] = useState(loadFields);
  const [draft, setDraft] = useState(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fields));
  }, [fields]);

  async function openBuffer(buffer, name) {
    setBusy(true);
    setError("");
    setReady(false);
    setFileName(name);
    setModule("documento");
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
      repairTables(host);
      setReady(true);
    } catch (err) {
      host.innerHTML = "";
      setError(err?.message ? `No se pudo abrir este Word: ${err.message}` : "No se pudo abrir este Word.");
    } finally {
      setBusy(false);
    }
  }

  async function openFile(file) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".docx")) {
      setError("Solo se aceptan documentos Word .docx.");
      setReady(false);
      setFileName("");
      return;
    }
    await openBuffer(await file.arrayBuffer(), file.name);
  }

  function resetDocument() {
    setReady(false);
    setFileName("");
    setError("");
    if (stageRef.current) stageRef.current.innerHTML = "";
  }

  function saveDraft(event) {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) return;
    const description = draft.description.trim();
    if (draft.id) {
      setFields((current) => current.map((field) => (field.id === draft.id ? { ...field, name, description } : field)));
    } else {
      setFields((current) => [...current, { id: crypto.randomUUID(), name, description }]);
    }
    setDraft(null);
  }

  function removeField(id) {
    setFields((current) => current.filter((field) => field.id !== id));
    if (draft?.id === id) setDraft(null);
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
      </header>

      <div className="body">
        <aside className="sidebar">
          <p className="side-label">Módulos</p>
          <button type="button" className={module === "documento" ? "nav active" : "nav"} onClick={() => setModule("documento")}>
            <FileText size={16} /> Documento
          </button>
          <button type="button" className={module === "campos" ? "nav active" : "nav"} onClick={() => setModule("campos")}>
            <span className="nav-count">{fields.length}</span> Campos
          </button>
        </aside>

        <div className="workspace">
          {module === "documento" && (
            <>
              <div className="toolbar">
                <div className="toolbar-title">
                  <strong>{ready ? fileName : "Ningún documento"}</strong>
                  <span>{ready ? "Vista del documento" : "Importa un archivo .docx"}</span>
                </div>
                <div className="toolbar-actions">
                  {ready && (
                    <button type="button" className="ghost" onClick={resetDocument}>
                      Cerrar documento
                    </button>
                  )}
                  <button type="button" className="primary" onClick={() => inputRef.current?.click()} disabled={busy}>
                    {ready ? "Importar otro Word" : "Importar Word"}
                  </button>
                </div>
              </div>

              {!ready && (
                <main
                  className={`drop ${dragOver ? "over" : ""}`}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragOver(false);
                    openFile(event.dataTransfer.files?.[0]);
                  }}
                >
                  <div className="card">
                    <h1>Importa un Word y míralo en la página</h1>
                    <p className="lead">Arrastra el archivo aquí. Se muestran páginas, texto, tablas e imágenes.</p>
                    <button type="button" className="primary large" onClick={() => inputRef.current?.click()} disabled={busy}>
                      {busy ? "Abriendo…" : "Elegir documento"}
                    </button>
                    {error && <p className="error">{error}</p>}
                  </div>
                </main>
              )}

              <section className={`stage-wrap ${ready ? "visible" : ""}`}>
                {busy && <p className="status">Abriendo el documento…</p>}
                <div ref={stageRef} className="stage" />
              </section>
            </>
          )}

          {module === "campos" && (
            <section className="fields">
              <div className="toolbar">
                <div className="toolbar-title">
                  <strong>Campos</strong>
                  <span>Catálogo para reutilizar en los documentos</span>
                </div>
                <button type="button" className="primary" onClick={() => setDraft({ id: null, name: "", description: "" })}>
                  <Plus size={16} /> Nuevo campo
                </button>
              </div>

              <div className="fields-layout">
                <div className="field-list">
                  {fields.length === 0 && <p className="empty">No hay campos. Crea el primero.</p>}
                  {fields.map((field) => (
                    <article key={field.id} className="field-row">
                      <div>
                        <strong>{field.name}</strong>
                        <span>{field.description || "Sin descripción"}</span>
                      </div>
                      <div className="row-actions">
                        <button type="button" className="icon" onClick={() => setDraft(field)} aria-label={`Editar ${field.name}`}>
                          <Pencil size={15} />
                        </button>
                        <button type="button" className="icon danger" onClick={() => removeField(field.id)} aria-label={`Eliminar ${field.name}`}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>

                {draft && (
                  <form className="editor" onSubmit={saveDraft}>
                    <div className="editor-head">
                      <strong>{draft.id ? "Editar campo" : "Nuevo campo"}</strong>
                      <button type="button" className="icon" onClick={() => setDraft(null)} aria-label="Cerrar">
                        <X size={16} />
                      </button>
                    </div>
                    <label>
                      Nombre
                      <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required maxLength={80} />
                    </label>
                    <label>
                      Descripción
                      <input value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} maxLength={140} />
                    </label>
                    <button type="submit" className="primary">{draft.id ? "Guardar cambios" : "Crear campo"}</button>
                  </form>
                )}
              </div>
            </section>
          )}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          openFile(file);
        }}
      />
    </div>
  );
}
