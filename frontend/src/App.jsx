import { useEffect, useMemo, useRef, useState } from "react";
import { renderAsync } from "docx-preview";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  FolderOpen,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";

const TYPES_KEY = "docuflow.doctypes.v1";
const FIELDS_KEY = "docuflow.fields.v2";

const DEFAULT_TYPES = [
  { id: "certificacion-ingresos", name: "Certificación de ingresos", description: "Acredita los ingresos de una persona." },
  { id: "constancia-trabajo", name: "Constancia de trabajo", description: "Confirma el vínculo laboral." },
  { id: "autorizacion", name: "Autorización", description: "Autoriza una gestión o un trámite." },
];

const FIELD_PRESETS = [
  { key: "nombre", name: "Nombre", description: "Nombre de la persona", dataType: "Texto", required: true },
  { key: "cedula", name: "Cédula", description: "Documento de identidad", dataType: "Identificación", required: true },
  { key: "fecha", name: "Fecha", description: "Fecha de emisión", dataType: "Fecha", required: true },
  { key: "direccion", name: "Dirección", description: "Dirección", dataType: "Dirección", required: false },
];

const DATA_TYPES = ["Texto", "Identificación", "Fecha", "Dirección", "Número", "Moneda"];

const DATA_TYPE_CLASS = {
  Texto: "badge-slate",
  Identificación: "badge-blue",
  Fecha: "badge-amber",
  Dirección: "badge-emerald",
  Número: "badge-indigo",
  Moneda: "badge-teal",
};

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
      dataType: preset.dataType || "Texto",
      required: preset.required !== false,
    }))
  );
}

function normalizeFields(list) {
  return list.map((field) => ({
    dataType: "Texto",
    required: true,
    ...field,
  }));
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
  const bufferRef = useRef(null);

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
    if (stored) return normalizeFields(stored);
    return seedFields(DEFAULT_TYPES);
  });
  const [selectedTypeId, setSelectedTypeId] = useState(DEFAULT_TYPES[0].id);
  const [importTypeId, setImportTypeId] = useState("");
  const [openTypeId, setOpenTypeId] = useState("");
  const [draftType, setDraftType] = useState(null);
  const [draftField, setDraftField] = useState(null);
  const [typePage, setTypePage] = useState(0);

  const TYPES_PER_PAGE = 4;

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

  useEffect(() => {
    const maxPage = Math.max(0, Math.ceil(types.length / TYPES_PER_PAGE) - 1);
    if (typePage > maxPage) setTypePage(maxPage);
  }, [types.length, typePage]);

  const importType = types.find((type) => type.id === importTypeId);
  const openType = types.find((type) => type.id === openTypeId);
  const selectedType = types.find((type) => type.id === selectedTypeId);
  const visibleFields = useMemo(
    () => fields.filter((field) => field.documentTypeId === selectedTypeId),
    [fields, selectedTypeId]
  );

  const typePageCount = Math.max(1, Math.ceil(types.length / TYPES_PER_PAGE));
  const visibleTypes = types.slice(typePage * TYPES_PER_PAGE, typePage * TYPES_PER_PAGE + TYPES_PER_PAGE);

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
  }, [ready, pageCount, module]);

  async function renderBuffer(buffer) {
    const host = stageRef.current;
    if (!host) return false;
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
      return true;
    } catch (err) {
      host.innerHTML = "";
      setPageCount(0);
      setError(err?.message ? `No se pudo abrir este Word: ${err.message}` : "No se pudo abrir este Word.");
      return false;
    }
  }

  async function openBuffer(buffer, name) {
    setBusy(true);
    setError("");
    setReady(false);
    setFileName(name);
    setOpenTypeId(importTypeId);
    setModule("documento");
    setPage(1);
    bufferRef.current = buffer;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const ok = await renderBuffer(buffer);
    if (ok) setReady(true);
    setBusy(false);
  }

  // Al volver al módulo documento, si había un archivo abierto, re-renderizar si el stage está vacío
  useEffect(() => {
    if (module !== "documento" || !ready || !bufferRef.current) return;
    const host = stageRef.current;
    if (!host) return;
    if (host.querySelector("section.docx")) return;
    let cancelled = false;
    (async () => {
      setBusy(true);
      const ok = await renderBuffer(bufferRef.current);
      if (!cancelled && ok) setReady(true);
      if (!cancelled) setBusy(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [module]);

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
    bufferRef.current = null;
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
          dataType: preset.dataType || "Texto",
          required: preset.required !== false,
        })),
      ]);
      setSelectedTypeId(id);
      const newIndex = types.length;
      setTypePage(Math.floor(newIndex / TYPES_PER_PAGE));
    }
    setDraftType(null);
  }

  function removeType(id) {
    if (types.length === 1) return;
    setTypes((current) => current.filter((type) => type.id !== id));
    setFields((current) => current.filter((field) => field.documentTypeId !== id));
    if (importTypeId === id) setImportTypeId("");
    if (selectedTypeId === id) {
      const remaining = types.filter((t) => t.id !== id);
      setSelectedTypeId(remaining[0]?.id || "");
    }
    if (draftType?.id === id) setDraftType(null);
  }

  function saveField(event) {
    event.preventDefault();
    const name = draftField.name.trim();
    if (!name || !draftField.documentTypeId) return;
    const description = draftField.description.trim();
    const dataType = draftField.dataType || "Texto";
    const required = !!draftField.required;
    if (draftField.id) {
      setFields((current) =>
        current.map((field) =>
          field.id === draftField.id
            ? { ...field, name, description, documentTypeId: draftField.documentTypeId, dataType, required }
            : field
        )
      );
    } else {
      setFields((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          name,
          description,
          documentTypeId: draftField.documentTypeId,
          dataType,
          required,
        },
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
          <button
            type="button"
            className={module === "documento" ? "nav active" : "nav"}
            onClick={() => setModule("documento")}
          >
            <FileText size={16} /> Documento
          </button>
          <button
            type="button"
            className={module === "catalogo" ? "nav active" : "nav"}
            onClick={() => setModule("catalogo")}
          >
            <FolderOpen size={16} /> Campos y documentos
            <span className="nav-count">{types.length}</span>
          </button>
        </aside>

        <div className="workspace">
          {/* Módulo Documento: se mantiene montado con display para no perder el visor */}
          <div className={`module-pane ${module === "documento" ? "active" : ""}`}>
            <div className="toolbar">
              <div className="toolbar-title">
                <strong>{ready ? fileName : "Importar documento"}</strong>
                <span>{openType ? openType.name : "Primero elige el tipo de documento"}</span>
              </div>
              <label className="type-pick">
                Tipo
                <select
                  value={importTypeId}
                  onChange={(event) => {
                    setImportTypeId(event.target.value);
                    setError("");
                  }}
                >
                  <option value="">Seleccionar…</option>
                  {types.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="toolbar-actions">
                {ready && (
                  <button type="button" className="ghost" onClick={resetDocument}>
                    Cerrar
                  </button>
                )}
                <button type="button" className="primary" onClick={requestImport} disabled={busy || !importTypeId}>
                  {ready ? "Importar otro" : "Importar Word"}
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
                  <p className="kicker">Importar Word</p>
                  <h1>Arrastra un .docx o usa el botón</h1>
                  <p className="lead">
                    Elige el tipo arriba y luego importa. El documento quedará asociado a ese tipo.
                  </p>
                  <button
                    type="button"
                    className="primary large"
                    onClick={requestImport}
                    disabled={busy || !importTypeId}
                  >
                    {busy ? "Abriendo…" : importType ? `Importar como ${importType.name}` : "Selecciona un tipo arriba"}
                  </button>
                  {error && <p className="error">{error}</p>}
                </div>
              </main>
            )}

            <section ref={scrollerRef} className={`stage-wrap ${ready ? "visible" : ""}`}>
              {busy && <p className="status">Abriendo el documento…</p>}
              <div ref={stageRef} className="stage" />
            </section>
          </div>

          {/* Módulo Campos y documentos */}
          {module === "catalogo" && (
            <section className="catalog">
              <div className="toolbar">
                <div className="toolbar-title">
                  <strong>Campos y documentos</strong>
                  <span>Configura tipos de documento y los campos de cada uno</span>
                </div>
                <div className="toolbar-actions">
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => setDraftType({ id: null, name: "", description: "" })}
                  >
                    <Plus size={16} /> Tipo
                  </button>
                  <button
                    type="button"
                    className="primary"
                    disabled={!selectedTypeId}
                    onClick={() =>
                      setDraftField({
                        id: null,
                        name: "",
                        description: "",
                        documentTypeId: selectedTypeId,
                        dataType: "Texto",
                        required: true,
                      })
                    }
                  >
                    <Plus size={16} /> Campo
                  </button>
                </div>
              </div>

              <div className="catalog-scroll">
                {/* Tipos: una sola fila, 4 visibles, flechas */}
                <div className="types-section">
                  <div className="section-head">
                    <h2 className="section-label">
                      Tipos de documento
                      <span className="count-pill">{types.length}</span>
                    </h2>
                    {typePageCount > 1 && (
                      <div className="pager">
                        <button
                          type="button"
                          className="pager-btn"
                          disabled={typePage === 0}
                          onClick={() => setTypePage((p) => Math.max(0, p - 1))}
                          aria-label="Tipos anteriores"
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <span className="pager-info">
                          {typePage + 1} / {typePageCount}
                        </span>
                        <button
                          type="button"
                          className="pager-btn"
                          disabled={typePage >= typePageCount - 1}
                          onClick={() => setTypePage((p) => Math.min(typePageCount - 1, p + 1))}
                          aria-label="Tipos siguientes"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="types-row">
                    {visibleTypes.map((type) => {
                      const count = fields.filter((f) => f.documentTypeId === type.id).length;
                      const isActive = selectedTypeId === type.id;
                      return (
                        <article
                          key={type.id}
                          className={`type-card-v2 ${isActive ? "active" : ""}`}
                          onClick={() => setSelectedTypeId(type.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelectedTypeId(type.id);
                            }
                          }}
                        >
                          <div className="type-card-top">
                            <div className="type-card-text">
                              <strong>{type.name}</strong>
                              <span>{type.description || "Sin descripción"}</span>
                            </div>
                            <div className="type-card-actions" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                className="icon"
                                onClick={() => setDraftType(type)}
                                aria-label={`Editar ${type.name}`}
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                className="icon danger"
                                onClick={() => removeType(type.id)}
                                disabled={types.length === 1}
                                aria-label={`Eliminar ${type.name}`}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                          <div className="type-card-foot">
                            <span className="fields-count">{count} {count === 1 ? "campo" : "campos"}</span>
                            {isActive && <span className="active-tag">Activo</span>}
                          </div>
                        </article>
                      );
                    })}
                    {visibleTypes.length === 0 && (
                      <div className="types-empty">No hay tipos de documento. Crea el primero.</div>
                    )}
                  </div>
                </div>

                <div className="catalog-divider">
                  <span>Estructura del documento seleccionado</span>
                </div>

                {/* Campos del tipo seleccionado */}
                <div className="fields-panel">
                  <div className="fields-panel-head">
                    <div>
                      <h2>{selectedType?.name || "Campos"}</h2>
                      <p>{selectedType?.description || "Selecciona un tipo de documento"}</p>
                    </div>
                    <span className="count-pill">
                      {visibleFields.length} {visibleFields.length === 1 ? "campo" : "campos"}
                    </span>
                  </div>

                  <div className="fields-grid">
                    {visibleFields.length === 0 && (
                      <div className="fields-empty">
                        Este tipo todavía no tiene campos. Pulsa <strong>+ Campo</strong> para añadir el primero.
                      </div>
                    )}
                    {visibleFields.map((field) => (
                      <article key={field.id} className="field-card">
                        <div className="field-card-top">
                          <div>
                            <strong>{field.name}</strong>
                            <span>{field.description || "Sin descripción"}</span>
                          </div>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="icon"
                              onClick={() => setDraftField(field)}
                              aria-label={`Editar ${field.name}`}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon danger"
                              onClick={() => removeField(field.id)}
                              aria-label={`Eliminar ${field.name}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                        <div className="field-card-foot">
                          <span className={`data-badge ${DATA_TYPE_CLASS[field.dataType] || "badge-slate"}`}>
                            {field.dataType || "Texto"}
                          </span>
                          <span className={field.required ? "req-yes" : "req-no"}>
                            {field.required ? "Requerido" : "Opcional"}
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </div>

              {/* Modal inline: editar tipo */}
              {draftType && (
                <div className="modal-backdrop" onClick={() => setDraftType(null)}>
                  <form
                    className="modal-card"
                    onSubmit={saveType}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="modal-head">
                      <strong>{draftType.id ? "Editar tipo" : "Nuevo tipo"}</strong>
                      <button type="button" className="icon" onClick={() => setDraftType(null)} aria-label="Cerrar">
                        <X size={16} />
                      </button>
                    </div>
                    <label>
                      Nombre
                      <input
                        value={draftType.name}
                        onChange={(e) => setDraftType({ ...draftType, name: e.target.value })}
                        required
                        maxLength={80}
                        autoFocus
                      />
                    </label>
                    <label>
                      Descripción
                      <input
                        value={draftType.description}
                        onChange={(e) => setDraftType({ ...draftType, description: e.target.value })}
                        maxLength={140}
                      />
                    </label>
                    <div className="modal-actions">
                      <button type="button" className="ghost" onClick={() => setDraftType(null)}>
                        Cancelar
                      </button>
                      <button type="submit" className="primary">
                        {draftType.id ? "Guardar tipo" : "Crear tipo"}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Modal inline: editar campo */}
              {draftField && (
                <div className="modal-backdrop" onClick={() => setDraftField(null)}>
                  <form
                    className="modal-card"
                    onSubmit={saveField}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="modal-head">
                      <strong>{draftField.id ? "Editar campo" : "Nuevo campo"}</strong>
                      <button type="button" className="icon" onClick={() => setDraftField(null)} aria-label="Cerrar">
                        <X size={16} />
                      </button>
                    </div>
                    <label>
                      Tipo de documento
                      <select
                        value={draftField.documentTypeId}
                        onChange={(e) => setDraftField({ ...draftField, documentTypeId: e.target.value })}
                      >
                        {types.map((type) => (
                          <option key={type.id} value={type.id}>
                            {type.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Nombre
                      <input
                        value={draftField.name}
                        onChange={(e) => setDraftField({ ...draftField, name: e.target.value })}
                        required
                        maxLength={80}
                        autoFocus
                      />
                    </label>
                    <label>
                      Descripción
                      <input
                        value={draftField.description}
                        onChange={(e) => setDraftField({ ...draftField, description: e.target.value })}
                        maxLength={140}
                      />
                    </label>
                    <div className="modal-row">
                      <label>
                        Tipo de dato
                        <select
                          value={draftField.dataType || "Texto"}
                          onChange={(e) => setDraftField({ ...draftField, dataType: e.target.value })}
                        >
                          {DATA_TYPES.map((dt) => (
                            <option key={dt} value={dt}>
                              {dt}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="check-label">
                        <input
                          type="checkbox"
                          checked={!!draftField.required}
                          onChange={(e) => setDraftField({ ...draftField, required: e.target.checked })}
                        />
                        Obligatorio
                      </label>
                    </div>
                    <div className="modal-actions">
                      <button type="button" className="ghost" onClick={() => setDraftField(null)}>
                        Cancelar
                      </button>
                      <button type="submit" className="primary">
                        {draftField.id ? "Guardar campo" : "Crear campo"}
                      </button>
                    </div>
                  </form>
                </div>
              )}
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
