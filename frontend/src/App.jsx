import { useEffect, useMemo, useRef, useState } from "react";
import { renderAsync } from "docx-preview";
import { FileText, FolderOpen, Pencil, Plus, Trash2, X } from "lucide-react";

const TYPES_KEY = "docuflow.doctypes.v1";
const FIELDS_KEY = "docuflow.fields.v2";

const DEFAULT_TYPES = [
  { id: "certificacion-ingresos", name: "Certificación de ingresos", description: "Acredita los ingresos de una persona." },
  { id: "constancia-trabajo", name: "Constancia de trabajo", description: "Confirma el vínculo laboral." },
  { id: "autorizacion", name: "Autorización", description: "Autoriza una gestión o un trámite." },
];

const FIELD_PRESETS = [
  { key: "nombre", name: "Nombre", description: "Nombre de la persona" },
  { key: "cedula", name: "Cédula", description: "Documento de identidad" },
  { key: "fecha", name: "Fecha", description: "Fecha" },
  { key: "direccion", name: "Dirección", description: "Dirección" },
];

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function seedFields(types) {
  return types.flatMap((type) =>
    FIELD_PRESETS.map((preset) => ({
      id: `${type.id}-${preset.key}`,
      documentTypeId: type.id,
      name: preset.name,
      description: preset.description,
    }))
  );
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
    const collapsed = [...rows[0].cells].some((cell) => {
      const box = cell.getBoundingClientRect();
      return box.width < 36 && (cell.innerText || "").trim().length > 0;
    });
    const tableWidth = table.getBoundingClientRect().width;
    const pageWidth = table.closest("section")?.getBoundingClientRect().width || tableWidth;
    if (!collapsed && tableWidth > pageWidth * 0.72) return;
    const sum = weights.reduce((total, value) => total + value, 0) || 1;
    table.style.tableLayout = "fixed";
    table.style.width = "100%";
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
  });
}

function numberPages(root) {
  const pages = [...root.querySelectorAll("section.docx")];
  pages.forEach((page, index) => {
    page.dataset.page = String(index + 1);
    let badge = page.querySelector(":scope > .page-badge");
    if (!badge) {
      badge = document.createElement("div");
      badge.className = "page-badge";
      page.appendChild(badge);
    }
    badge.textContent = `Página ${index + 1} de ${pages.length}`;
  });
  return pages.length;
}

export default function App() {
  const inputRef = useRef(null);
  const stageRef = useRef(null);
  const scrollerRef = useRef(null);
  const [module, setModule] = useState("documento");
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [types, setTypes] = useState(() => readJson(TYPES_KEY, DEFAULT_TYPES));
  const [fields, setFields] = useState(() => {
    const stored = readJson(FIELDS_KEY, null);
    if (stored) return stored;
    return seedFields(DEFAULT_TYPES);
  });
  const [selectedTypeId, setSelectedTypeId] = useState(DEFAULT_TYPES[0].id);
  const [importTypeId, setImportTypeId] = useState("");
  const [openTypeId, setOpenTypeId] = useState("");
  const [draftType, setDraftType] = useState(null);
  const [draftField, setDraftField] = useState(null);

  useEffect(() => {
    localStorage.setItem(TYPES_KEY, JSON.stringify(types));
  }, [types]);

  useEffect(() => {
    localStorage.setItem(FIELDS_KEY, JSON.stringify(fields));
  }, [fields]);

  useEffect(() => {
    if (!types.some((type) => type.id === selectedTypeId)) {
      setSelectedTypeId(types[0]?.id || "");
    }
  }, [types, selectedTypeId]);

  const importType = types.find((type) => type.id === importTypeId);
  const openType = types.find((type) => type.id === openTypeId);
  const visibleFields = useMemo(
    () => fields.filter((field) => field.documentTypeId === selectedTypeId),
    [fields, selectedTypeId]
  );

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!ready || !scroller) return undefined;
    const onScroll = () => {
      const pages = [...scroller.querySelectorAll("section.docx")];
      if (!pages.length) return;
      const marker = scroller.getBoundingClientRect().top + 120;
      let current = 1;
      pages.forEach((sheet, index) => {
        if (sheet.getBoundingClientRect().top <= marker) current = index + 1;
      });
      setPage(current);
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [ready, pageCount]);

  async function openBuffer(buffer, name) {
    setBusy(true);
    setError("");
    setReady(false);
    setFileName(name);
    setOpenTypeId(importTypeId);
    setModule("documento");
    setPage(1);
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
      setPageCount(numberPages(host));
      setReady(true);
    } catch (err) {
      host.innerHTML = "";
      setPageCount(0);
      setError(err?.message ? `No se pudo abrir este Word: ${err.message}` : "No se pudo abrir este Word.");
    } finally {
      setBusy(false);
    }
  }

  function requestImport() {
    if (!importTypeId) {
      setError("Elige el tipo de documento antes de importar.");
      return;
    }
    setError("");
    inputRef.current?.click();
  }

  async function openFile(file) {
    if (!file) return;
    if (!importTypeId) {
      setError("Elige el tipo de documento antes de importar.");
      return;
    }
    if (!file.name.toLowerCase().endsWith(".docx")) {
      setError("Solo se aceptan documentos Word .docx.");
      return;
    }
    await openBuffer(await file.arrayBuffer(), file.name);
  }

  function resetDocument() {
    setReady(false);
    setFileName("");
    setError("");
    setPage(1);
    setPageCount(0);
    setOpenTypeId("");
    if (stageRef.current) stageRef.current.innerHTML = "";
  }

  function saveType(event) {
    event.preventDefault();
    const name = draftType.name.trim();
    if (!name) return;
    const description = draftType.description.trim();
    if (draftType.id) {
      setTypes((current) => current.map((type) => (type.id === draftType.id ? { ...type, name, description } : type)));
    } else {
      const id = crypto.randomUUID();
      setTypes((current) => [...current, { id, name, description }]);
      setFields((current) => [
        ...current,
        ...FIELD_PRESETS.map((preset) => ({
          id: crypto.randomUUID(),
          documentTypeId: id,
          name: preset.name,
          description: preset.description,
        })),
      ]);
      setSelectedTypeId(id);
    }
    setDraftType(null);
  }

  function removeType(id) {
    if (types.length === 1) return;
    setTypes((current) => current.filter((type) => type.id !== id));
    setFields((current) => current.filter((field) => field.documentTypeId !== id));
    if (importTypeId === id) setImportTypeId("");
    if (draftType?.id === id) setDraftType(null);
  }

  function saveField(event) {
    event.preventDefault();
    const name = draftField.name.trim();
    if (!name || !draftField.documentTypeId) return;
    const description = draftField.description.trim();
    if (draftField.id) {
      setFields((current) =>
        current.map((field) =>
          field.id === draftField.id ? { ...field, name, description, documentTypeId: draftField.documentTypeId } : field
        )
      );
    } else {
      setFields((current) => [
        ...current,
        { id: crypto.randomUUID(), name, description, documentTypeId: draftField.documentTypeId },
      ]);
    }
    setSelectedTypeId(draftField.documentTypeId);
    setDraftField(null);
  }

  function removeField(id) {
    setFields((current) => current.filter((field) => field.id !== id));
    if (draftField?.id === id) setDraftField(null);
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="mark">W</span>
          <div>
            <strong>DocuFlow</strong>
            <span>Documentos</span>
          </div>
        </div>
        {ready && module === "documento" && (
          <div className="page-pill" aria-live="polite">
            Página {page} de {pageCount}
          </div>
        )}
      </header>

      <div className="body">
        <aside className="sidebar">
          <p className="side-label">Módulos</p>
          <button type="button" className={module === "documento" ? "nav active" : "nav"} onClick={() => setModule("documento")}>
            <FileText size={16} /> Documento
          </button>
          <button type="button" className={module === "catalogo" ? "nav active" : "nav"} onClick={() => setModule("catalogo")}>
            <FolderOpen size={16} /> Campos y documentos
          </button>
        </aside>

        <div className="workspace">
          {module === "documento" && (
            <>
              <div className="toolbar">
                <div className="toolbar-title">
                  <strong>{ready ? fileName : "Importar documento"}</strong>
                  <span>{openType ? openType.name : "Primero elige el tipo de documento"}</span>
                </div>
                <label className="type-pick">
                  Tipo
                  <select value={importTypeId} onChange={(event) => { setImportTypeId(event.target.value); setError(""); }}>
                    <option value="">Seleccionar…</option>
                    {types.map((type) => (
                      <option key={type.id} value={type.id}>{type.name}</option>
                    ))}
                  </select>
                </label>
                <div className="toolbar-actions">
                  {ready && (
                    <button type="button" className="ghost" onClick={resetDocument}>Cerrar</button>
                  )}
                  <button type="button" className="primary" onClick={requestImport} disabled={busy || !importTypeId}>
                    {ready ? "Importar otro" : "Importar Word"}
                  </button>
                </div>
              </div>

              {!ready && (
                <main
                  className={`drop ${dragOver ? "over" : ""}`}
                  onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragOver(false);
                    openFile(event.dataTransfer.files?.[0]);
                  }}
                >
                  <div className="card">
                    <p className="kicker">Paso 1 de 2</p>
                    <h1>Elige el tipo y luego el Word</h1>
                    <p className="lead">El documento que importes quedará asociado al tipo que selecciones. Sin tipo no se puede abrir.</p>
                    <div className="type-grid">
                      {types.map((type) => (
                        <button
                          key={type.id}
                          type="button"
                          className={importTypeId === type.id ? "type-card selected" : "type-card"}
                          onClick={() => { setImportTypeId(type.id); setError(""); }}
                        >
                          <strong>{type.name}</strong>
                          <span>{type.description}</span>
                        </button>
                      ))}
                    </div>
                    <button type="button" className="primary large" onClick={requestImport} disabled={busy || !importTypeId}>
                      {busy ? "Abriendo…" : importType ? `Importar como ${importType.name}` : "Selecciona un tipo"}
                    </button>
                    {error && <p className="error">{error}</p>}
                  </div>
                </main>
              )}

              <section ref={scrollerRef} className={`stage-wrap ${ready ? "visible" : ""}`}>
                {busy && <p className="status">Abriendo el documento…</p>}
                <div ref={stageRef} className="stage" />
              </section>
            </>
          )}

          {module === "catalogo" && (
            <section className="catalog">
              <div className="toolbar">
                <div className="toolbar-title">
                  <strong>Campos y documentos</strong>
                  <span>Tipos de documento y los campos de cada uno</span>
                </div>
                <div className="toolbar-actions">
                  <button type="button" className="ghost" onClick={() => setDraftType({ id: null, name: "", description: "" })}>
                    <Plus size={16} /> Tipo
                  </button>
                  <button
                    type="button"
                    className="primary"
                    disabled={!selectedTypeId}
                    onClick={() => setDraftField({ id: null, name: "", description: "", documentTypeId: selectedTypeId })}
                  >
                    <Plus size={16} /> Campo
                  </button>
                </div>
              </div>

              <div className="catalog-body">
                <div className="type-column">
                  {types.map((type) => (
                    <article key={type.id} className={selectedTypeId === type.id ? "type-row selected" : "type-row"}>
                      <button type="button" className="type-main" onClick={() => setSelectedTypeId(type.id)}>
                        <strong>{type.name}</strong>
                        <span>{type.description || "Sin descripción"}</span>
                        <em>{fields.filter((field) => field.documentTypeId === type.id).length} campos</em>
                      </button>
                      <div className="row-actions">
                        <button type="button" className="icon" onClick={() => setDraftType(type)} aria-label={`Editar ${type.name}`}>
                          <Pencil size={15} />
                        </button>
                        <button type="button" className="icon danger" onClick={() => removeType(type.id)} disabled={types.length === 1} aria-label={`Eliminar ${type.name}`}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </article>
                  ))}
                  {draftType && (
                    <form className="editor" onSubmit={saveType}>
                      <div className="editor-head">
                        <strong>{draftType.id ? "Editar tipo" : "Nuevo tipo"}</strong>
                        <button type="button" className="icon" onClick={() => setDraftType(null)} aria-label="Cerrar"><X size={16} /></button>
                      </div>
                      <label>Nombre<input value={draftType.name} onChange={(event) => setDraftType({ ...draftType, name: event.target.value })} required maxLength={80} /></label>
                      <label>Descripción<input value={draftType.description} onChange={(event) => setDraftType({ ...draftType, description: event.target.value })} maxLength={140} /></label>
                      <button type="submit" className="primary">{draftType.id ? "Guardar tipo" : "Crear tipo"}</button>
                    </form>
                  )}
                </div>

                <div className="field-column">
                  <p className="column-title">{types.find((type) => type.id === selectedTypeId)?.name || "Campos"}</p>
                  {visibleFields.length === 0 && <p className="empty">Este tipo todavía no tiene campos.</p>}
                  {visibleFields.map((field) => (
                    <article key={field.id} className="field-row">
                      <div>
                        <strong>{field.name}</strong>
                        <span>{field.description || "Sin descripción"}</span>
                      </div>
                      <div className="row-actions">
                        <button type="button" className="icon" onClick={() => setDraftField(field)} aria-label={`Editar ${field.name}`}><Pencil size={15} /></button>
                        <button type="button" className="icon danger" onClick={() => removeField(field.id)} aria-label={`Eliminar ${field.name}`}><Trash2 size={15} /></button>
                      </div>
                    </article>
                  ))}
                  {draftField && (
                    <form className="editor" onSubmit={saveField}>
                      <div className="editor-head">
                        <strong>{draftField.id ? "Editar campo" : "Nuevo campo"}</strong>
                        <button type="button" className="icon" onClick={() => setDraftField(null)} aria-label="Cerrar"><X size={16} /></button>
                      </div>
                      <label>
                        Tipo de documento
                        <select value={draftField.documentTypeId} onChange={(event) => setDraftField({ ...draftField, documentTypeId: event.target.value })}>
                          {types.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                        </select>
                      </label>
                      <label>Nombre<input value={draftField.name} onChange={(event) => setDraftField({ ...draftField, name: event.target.value })} required maxLength={80} /></label>
                      <label>Descripción<input value={draftField.description} onChange={(event) => setDraftField({ ...draftField, description: event.target.value })} maxLength={140} /></label>
                      <button type="submit" className="primary">{draftField.id ? "Guardar campo" : "Crear campo"}</button>
                    </form>
                  )}
                </div>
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
