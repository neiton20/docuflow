import { useEffect, useRef, useState } from "react";
import { renderAsync } from "docx-preview";
import { ChevronLeft, ChevronRight, FileText, Search, Upload, X } from "lucide-react";

const TYPES_PER_PAGE = 4;

const MARK_COLORS = [
  { bg: "rgba(99, 102, 241, 0.22)", border: "rgba(99, 102, 241, 0.55)" },
  { bg: "rgba(16, 185, 129, 0.22)", border: "rgba(16, 185, 129, 0.55)" },
  { bg: "rgba(245, 158, 11, 0.25)", border: "rgba(245, 158, 11, 0.55)" },
  { bg: "rgba(236, 72, 153, 0.20)", border: "rgba(236, 72, 153, 0.50)" },
  { bg: "rgba(14, 165, 233, 0.22)", border: "rgba(14, 165, 233, 0.55)" },
  { bg: "rgba(168, 85, 247, 0.22)", border: "rgba(168, 85, 247, 0.55)" },
];

function colorForField(fieldId) {
  let hash = 0;
  const s = String(fieldId || "");
  for (let i = 0; i < s.length; i += 1) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return MARK_COLORS[hash % MARK_COLORS.length];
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

function wrapRangeWithMark(range, fieldId, fieldName) {
  const mark = document.createElement("mark");
  mark.className = "field-mark";
  mark.dataset.fieldId = fieldId;
  mark.dataset.fieldName = fieldName;
  mark.title = fieldName;
  const color = colorForField(fieldId);
  mark.style.background = color.bg;
  mark.style.boxShadow = `inset 0 -2px 0 ${color.border}`;
  try {
    range.surroundContents(mark);
  } catch {
    const frag = range.extractContents();
    mark.appendChild(frag);
    range.insertNode(mark);
  }
  return mark;
}

function unwrapMark(mark) {
  const parent = mark.parentNode;
  if (!parent) return;
  while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
  parent.removeChild(mark);
  parent.normalize?.();
}

/** Módulo Plantillas — importar Word y mapear campos sobre el texto. */
export default function DocumentoModule({ types, fields, active, onPageInfo }) {
  const inputRef = useRef(null);
  const stageRef = useRef(null);
  const scrollerRef = useRef(null);
  const bufferRef = useRef(null);

  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [importTypeId, setImportTypeId] = useState("");
  const [openTypeId, setOpenTypeId] = useState("");
  const [typePage, setTypePage] = useState(0);
  const [typeSearch, setTypeSearch] = useState("");
  const [showTypeSearch, setShowTypeSearch] = useState(false);
  const [picker, setPicker] = useState(null);

  const importType = types.find((t) => t.id === importTypeId);
  const openType = types.find((t) => t.id === openTypeId);
  const typeFields = fields.filter((f) => f.documentTypeId === openTypeId);

  const filteredTypes = typeSearch
    ? types.filter(
        (t) =>
          t.name.toLowerCase().includes(typeSearch.toLowerCase()) ||
          (t.description || "").toLowerCase().includes(typeSearch.toLowerCase())
      )
    : types;
  const typePageCount = Math.max(1, Math.ceil(filteredTypes.length / TYPES_PER_PAGE));
  const safePage = Math.min(typePage, typePageCount - 1);
  const visibleTypes = filteredTypes.slice(safePage * TYPES_PER_PAGE, safePage * TYPES_PER_PAGE + TYPES_PER_PAGE);

  useEffect(() => {
    if (typePage > typePageCount - 1) setTypePage(Math.max(0, typePageCount - 1));
  }, [typePage, typePageCount]);

  useEffect(() => {
    if (onPageInfo) onPageInfo(ready && active ? { page, pageCount } : null);
  }, [ready, active, page, pageCount, onPageInfo]);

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
  }, [ready, pageCount, active]);

  useEffect(() => {
    const host = stageRef.current;
    if (!ready || !host) return undefined;
    function onContextMenu(event) {
      const mark = event.target.closest?.("mark.field-mark");
      if (mark) {
        event.preventDefault();
        setPicker({
          mode: "edit",
          mark,
          x: Math.min(event.clientX, window.innerWidth - 260),
          y: Math.min(event.clientY + 4, window.innerHeight - 40),
        });
        return;
      }
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return;
      const range = sel.getRangeAt(0);
      if (!host.contains(range.commonAncestorContainer)) return;
      const selected = range.toString().trim();
      if (!selected) return;
      event.preventDefault();
      setPicker({
        mode: "assign",
        range: range.cloneRange(),
        selectedText: selected,
        x: Math.min(event.clientX, window.innerWidth - 260),
        y: Math.min(event.clientY + 4, window.innerHeight - 40),
      });
    }
    host.addEventListener("contextmenu", onContextMenu);
    return () => host.removeEventListener("contextmenu", onContextMenu);
  }, [ready, openTypeId]);

  useEffect(() => {
    if (!picker) return undefined;
    function onKey(e) {
      if (e.key === "Escape") setPicker(null);
    }
    function onDown(e) {
      if (e.target.closest?.(".field-picker")) return;
      setPicker(null);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [picker]);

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
    setPage(1);
    setPicker(null);
    bufferRef.current = buffer;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const ok = await renderBuffer(buffer);
    if (ok) setReady(true);
    setBusy(false);
  }

  useEffect(() => {
    if (!active || !ready || !bufferRef.current) return;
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
  }, [active]);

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
    setPicker(null);
    bufferRef.current = null;
    if (stageRef.current) stageRef.current.innerHTML = "";
  }

  function assignField(field) {
    if (!picker) return;
    if (picker.mode === "assign" && picker.range) {
      try {
        wrapRangeWithMark(picker.range, field.id, field.name);
      } catch {
        /* selection may have become invalid */
      }
      window.getSelection()?.removeAllRanges();
    } else if (picker.mode === "edit" && picker.mark) {
      picker.mark.dataset.fieldId = field.id;
      picker.mark.dataset.fieldName = field.name;
      picker.mark.title = field.name;
      const color = colorForField(field.id);
      picker.mark.style.background = color.bg;
      picker.mark.style.boxShadow = `inset 0 -2px 0 ${color.border}`;
    }
    setPicker(null);
  }

  function removeMark() {
    if (picker?.mode === "edit" && picker.mark) {
      unwrapMark(picker.mark);
    }
    setPicker(null);
  }

  const fieldCount = (typeId) => fields.filter((f) => f.documentTypeId === typeId).length;

  return (
    <div className={`module-pane ${active ? "active" : ""}`}>
      {ready && (
        <div className="toolbar">
          <div className="toolbar-title">
            <strong>{fileName}</strong>
            <span>
              {openType ? openType.name : "Plantilla"} · selecciona texto y clic derecho para asignar campo
            </span>
          </div>
          <div className="toolbar-actions">
            <button type="button" className="ghost" onClick={resetDocument}>Cerrar</button>
            <button type="button" className="primary" onClick={requestImport} disabled={busy || !importTypeId}>
              Importar otro
            </button>
          </div>
        </div>
      )}

      {!ready && (
        <div className="import-layout">
          <div className="import-main">
            <div className="import-heading">
              <h1>Importar plantilla</h1>
              <p>Selecciona el tipo de documento y carga un archivo de Word para mapear sus campos.</p>
            </div>

            <section className="import-step">
              <div className="step-head">
                <div className="step-title">
                  <span className="step-num">1</span>
                  <span>Elige el tipo de documento</span>
                </div>
                <div className="step-tools">
                  <span className="step-hint">Obligatorio</span>
                  <button
                    type="button"
                    className={`icon ${showTypeSearch ? "active-icon" : ""}`}
                    onClick={() => setShowTypeSearch((v) => !v)}
                    aria-label="Buscar tipo"
                    title="Filtrar tipos"
                  >
                    <Search size={15} />
                  </button>
                  {filteredTypes.length > TYPES_PER_PAGE && (
                    <div className="pager">
                      <button type="button" className="pager-btn" disabled={safePage === 0} onClick={() => setTypePage((p) => Math.max(0, p - 1))} aria-label="Anteriores">
                        <ChevronLeft size={16} />
                      </button>
                      <button type="button" className="pager-btn" disabled={safePage >= typePageCount - 1} onClick={() => setTypePage((p) => Math.min(typePageCount - 1, p + 1))} aria-label="Siguientes">
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {showTypeSearch && (
                <div className="type-search-bar">
                  <Search size={14} className="type-search-icon" />
                  <input
                    type="text"
                    value={typeSearch}
                    onChange={(e) => { setTypeSearch(e.target.value); setTypePage(0); }}
                    placeholder="Filtrar tipos…"
                    autoFocus
                  />
                  {typeSearch && (
                    <button type="button" className="icon" onClick={() => { setTypeSearch(""); setTypePage(0); }} aria-label="Limpiar">
                      <X size={14} />
                    </button>
                  )}
                </div>
              )}

              <div className="import-types">
                {visibleTypes.length === 0 && <div className="types-empty">No hay tipos que coincidan.</div>}
                {visibleTypes.map((type) => {
                  const count = fieldCount(type.id);
                  const activeCard = importTypeId === type.id;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      className={`import-type-card ${activeCard ? "active" : ""}`}
                      onClick={() => { setImportTypeId(type.id); setError(""); }}
                    >
                      <strong>{type.name}</strong>
                      <span>{count} {count === 1 ? "campo" : "campos"}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="import-step">
              <div className="step-head">
                <div className="step-title">
                  <span className="step-num">2</span>
                  <span>Sube tu archivo Word</span>
                </div>
                <span className="ext-badge">.docx</span>
              </div>
              <div
                className={`import-drop ${dragOver ? "over" : ""} ${!importTypeId ? "disabled" : ""}`}
                onDragOver={(event) => { if (!importTypeId) return; event.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragOver(false);
                  if (!importTypeId) return;
                  openFile(event.dataTransfer.files?.[0]);
                }}
                onClick={() => { if (importTypeId) requestImport(); }}
                role="button"
                tabIndex={0}
              >
                <div className="import-drop-icon"><FileText size={28} /></div>
                <p className="import-drop-title">Arrastra tu archivo <strong>.docx</strong> aquí</p>
                <p className="import-drop-sub">
                  {importType
                    ? `o haz clic para examinar tu equipo. Se importará como ${importType.name}.`
                    : "Primero elige un tipo de documento arriba."}
                </p>
                <button
                  type="button"
                  className="primary"
                  disabled={busy || !importTypeId}
                  onClick={(e) => { e.stopPropagation(); requestImport(); }}
                >
                  <Upload size={15} />
                  {busy ? "Abriendo…" : importType ? `Importar como ${importType.name}` : "Selecciona un tipo"}
                </button>
                {error && <p className="error">{error}</p>}
              </div>
            </section>
          </div>
        </div>
      )}

      <section
        ref={scrollerRef}
        className={`stage-wrap ${ready ? "visible" : ""}`}
        style={ready ? undefined : { display: "none" }}
      >
        {busy && ready && <p className="status">Abriendo la plantilla…</p>}
        <div ref={stageRef} className="stage" />
      </section>

      {picker && (
        <div className="field-picker" style={{ left: picker.x, top: picker.y }} role="dialog" aria-label="Asignar campo">
          <div className="field-picker-head">
            <strong>{picker.mode === "edit" ? "Cambiar campo" : "Asignar campo"}</strong>
            <button type="button" className="icon" onClick={() => setPicker(null)} aria-label="Cerrar">
              <X size={14} />
            </button>
          </div>
          {picker.mode === "assign" && picker.selectedText && (
            <p className="field-picker-snippet">
              «{picker.selectedText.slice(0, 80)}{picker.selectedText.length > 80 ? "…" : ""}»
            </p>
          )}
          {typeFields.length === 0 ? (
            <p className="field-picker-empty">No hay campos en este tipo. Crea alguno en Campos y documentos.</p>
          ) : (
            <ul className="field-picker-list">
              {typeFields.map((field) => {
                const current = picker.mode === "edit" && picker.mark?.dataset.fieldId === field.id;
                const color = colorForField(field.id);
                return (
                  <li key={field.id}>
                    <button type="button" className={`field-picker-item ${current ? "current" : ""}`} onClick={() => assignField(field)}>
                      <span className="field-swatch" style={{ background: color.bg, borderColor: color.border }} />
                      <span className="field-picker-name">{field.name}</span>
                      {field.required && <span className="field-picker-req">req</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {picker.mode === "edit" && (
            <button type="button" className="field-picker-remove" onClick={removeMark}>
              Quitar sombreado
            </button>
          )}
        </div>
      )}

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
