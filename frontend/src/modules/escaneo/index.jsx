import { useEffect, useMemo, useRef, useState } from "react";
import { renderAsync } from "docx-preview";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  FormInput,
  Trash2,
  X,
} from "lucide-react";
import {
  deletePack,
  loadPackBuffer,
  loadPackMeta,
} from "../shared/storage";
import { downloadBlob, fillDocx } from "../shared/docxFill";
import EscanearDocumentos from "./components/EscanearDocumentos";

function repairTables(root) {
  root.querySelectorAll("table").forEach((table) => {
    const rows = [...table.rows];
    if (!rows.length) return;
    const colCount = Math.max(
      ...rows.map((row) => [...row.cells].reduce((count, cell) => count + (cell.colSpan || 1), 0))
    );
    if (colCount < 2) return;
    table.style.tableLayout = "fixed";
    table.style.width = "100%";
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

function applyValuesToDom(host, mappings, values) {
  if (!host) return;
  host.querySelectorAll("mark.field-mark").forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
    parent.removeChild(mark);
    parent.normalize?.();
  });

  mappings.forEach((m) => {
    const value = values[m.fieldId];
    const display = value === undefined || value === null || value === "" ? m.selectedText : String(value);
    const search = m.selectedText;
    if (!search) return;

    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const idx = node.nodeValue.indexOf(search);
      if (idx === -1) continue;
      if (node.parentElement?.closest?.("mark.field-mark")) continue;
      try {
        const range = document.createRange();
        range.setStart(node, idx);
        range.setEnd(node, idx + search.length);
        const mark = document.createElement("mark");
        mark.className = "field-mark filled";
        mark.dataset.fieldId = m.fieldId;
        mark.dataset.fieldName = m.fieldName;
        mark.title = m.fieldName;
        mark.textContent = display;
        range.deleteContents();
        range.insertNode(mark);
      } catch {
        /* ignore */
      }
      break;
    }
  });
}

export default function EscaneoModule({ active }) {
  const [packs, setPacks] = useState(() => loadPackMeta());
  const [selectedId, setSelectedId] = useState(null);
  const [step, setStep] = useState("list");
  const [values, setValues] = useState({});
  const [activeDocIndex, setActiveDocIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [buffers, setBuffers] = useState({});
  const stageRef = useRef(null);
  const scrollerRef = useRef(null);

  const pack = useMemo(() => packs.find((p) => p.id === selectedId) || null, [packs, selectedId]);
  const documents = pack?.documents || [];
  const activeDoc = documents[activeDocIndex] || null;

  const formFields = useMemo(() => {
    if (!pack) return [];
    const map = new Map();
    for (const doc of pack.documents || []) {
      for (const m of doc.mappings || []) {
        if (!m.fieldId) continue;
        if (!map.has(m.fieldId)) {
          map.set(m.fieldId, {
            fieldId: m.fieldId,
            fieldName: m.fieldName,
            required: !!m.required,
            dataType: m.dataType || "Texto",
            selectedText: m.selectedText,
            docs: [doc.originalName],
          });
        } else {
          const entry = map.get(m.fieldId);
          if (!entry.docs.includes(doc.originalName)) entry.docs.push(doc.originalName);
        }
      }
    }
    return [...map.values()];
  }, [pack]);

  useEffect(() => {
    if (active) setPacks(loadPackMeta());
  }, [active]);

  async function openPack(id) {
    setError("");
    setSelectedId(id);
    setStep("form");
    setActiveDocIndex(0);
    setValues({});
    setBuffers({});
    setBusy(true);
    try {
      const meta = loadPackMeta().find((p) => p.id === id);
      if (!meta) throw new Error("Paquete no encontrado");
      const loaded = {};
      for (const doc of meta.documents || []) {
        const buf = await loadPackBuffer(id, doc.id);
        if (!buf) throw new Error(`No se encontró el archivo «${doc.originalName}»`);
        loaded[doc.id] = buf;
      }
      setBuffers(loaded);
      const initial = {};
      const map = new Map();
      for (const doc of meta.documents || []) {
        for (const m of doc.mappings || []) {
          if (m.fieldId && !map.has(m.fieldId)) map.set(m.fieldId, m);
        }
      }
      for (const f of map.values()) initial[f.fieldId] = "";
      setValues(initial);
    } catch (err) {
      setError(err?.message || "No se pudo abrir el paquete");
      setStep("list");
      setSelectedId(null);
    } finally {
      setBusy(false);
    }
  }

  function backToList() {
    setStep("list");
    setSelectedId(null);
    setBuffers({});
    setValues({});
    setError("");
    if (stageRef.current) stageRef.current.innerHTML = "";
  }

  function updateValue(fieldId, value) {
    setValues((current) => ({ ...current, [fieldId]: value }));
  }

  function applyScanned(found) {
    setValues((current) => {
      const next = { ...current };
      for (const [fieldId, value] of Object.entries(found || {})) {
        if (fieldId in next) next[fieldId] = value;
      }
      return next;
    });
    setError("");
  }

  function validateForm() {
    for (const f of formFields) {
      if (f.required && !String(values[f.fieldId] ?? "").trim()) {
        return `El campo «${f.fieldName}» es obligatorio.`;
      }
    }
    return null;
  }

  async function goPreview() {
    const problem = validateForm();
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setStep("preview");
    setActiveDocIndex(0);
  }

  useEffect(() => {
    if (step !== "preview" || !activeDoc || !buffers[activeDoc.id]) return;
    let cancelled = false;
    (async () => {
      setBusy(true);
      const host = stageRef.current;
      if (!host) {
        setBusy(false);
        return;
      }
      host.innerHTML = "";
      try {
        await renderAsync(buffers[activeDoc.id], host, null, {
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
        });
        if (cancelled) return;
        repairTables(host);
        numberPages(host);
        applyValuesToDom(host, activeDoc.mappings || [], values);
      } catch (err) {
        if (!cancelled) setError(err?.message || "No se pudo previsualizar el documento");
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [step, activeDocIndex, activeDoc?.id, buffers, values]);

  async function downloadCurrent() {
    if (!activeDoc || !buffers[activeDoc.id]) return;
    setBusy(true);
    setError("");
    try {
      const replacements = (activeDoc.mappings || []).map((m) => ({
        selectedText: m.selectedText,
        value: values[m.fieldId] ?? "",
      }));
      const blob = await fillDocx(buffers[activeDoc.id], replacements);
      downloadBlob(blob, activeDoc.originalName);
    } catch (err) {
      setError(err?.message || "No se pudo generar el documento");
    } finally {
      setBusy(false);
    }
  }

  async function downloadAll() {
    if (!pack) return;
    setBusy(true);
    setError("");
    try {
      for (const doc of pack.documents || []) {
        const buf = buffers[doc.id];
        if (!buf) continue;
        const replacements = (doc.mappings || []).map((m) => ({
          selectedText: m.selectedText,
          value: values[m.fieldId] ?? "",
        }));
        const blob = await fillDocx(buf, replacements);
        downloadBlob(blob, doc.originalName);
        await new Promise((r) => setTimeout(r, 350));
      }
    } catch (err) {
      setError(err?.message || "No se pudieron descargar todos los documentos");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("¿Eliminar este paquete guardado? No se puede deshacer.")) return;
    await deletePack(id);
    setPacks(loadPackMeta());
    if (selectedId === id) backToList();
  }

  function inputTypeFor(dataType) {
    if (dataType === "Fecha") return "date";
    if (dataType === "Número" || dataType === "Moneda") return "number";
    return "text";
  }

  if (!active) return null;

  return (
    <div className="module-pane active escaneo-pane">
      {step === "list" && (
        <div className="escaneo-list">
          <div className="toolbar">
            <div className="toolbar-title">
              <strong>Escaneo y Llenado</strong>
              <span>Elige una plantilla guardada, completa el formulario y descarga los documentos</span>
            </div>
          </div>

          <div className="escaneo-scroll">
            {packs.length === 0 ? (
              <div className="escaneo-empty">
                <FileText size={28} />
                <h2>Aún no hay plantillas guardadas</h2>
                <p>
                  Ve al módulo <strong>Plantillas</strong>, importa uno o varios Word, asigna campos y pulsa{" "}
                  <strong>Guardar plantilla</strong>.
                </p>
              </div>
            ) : (
              <div className="pack-grid">
                {packs.map((p) => (
                  <article key={p.id} className="pack-card">
                    <div className="pack-card-top">
                      <div className="pack-card-icon">
                        <FileText size={20} />
                      </div>
                      <div className="pack-card-text">
                        <strong>{p.name}</strong>
                        <span>
                          {p.documentCount} documento{p.documentCount === 1 ? "" : "s"} · {p.fieldCount} campo
                          {p.fieldCount === 1 ? "" : "s"}
                        </span>
                        <span className="pack-card-date">
                          {p.typeName ? `${p.typeName} · ` : ""}
                          {new Date(p.updatedAt || p.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="icon danger"
                        onClick={() => handleDelete(p.id)}
                        aria-label={`Eliminar ${p.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="pack-card-docs">
                      {(p.documents || []).map((d) => (
                        <span key={d.id} className="pack-doc-chip">
                          {d.originalName}
                        </span>
                      ))}
                    </div>
                    <div className="pack-card-actions">
                      <button type="button" className="primary" onClick={() => openPack(p.id)} disabled={busy}>
                        <FormInput size={15} /> Completar formulario
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            {error && <p className="error" style={{ marginTop: 16 }}>{error}</p>}
          </div>
        </div>
      )}

      {step === "form" && pack && (
        <div className="escaneo-form-view">
          <div className="toolbar">
            <div className="toolbar-title">
              <strong>{pack.name}</strong>
              <span>Completa los campos. Se aplicarán a todos los documentos del paquete.</span>
            </div>
            <div className="toolbar-actions">
              <button type="button" className="ghost" onClick={backToList}>
                <ChevronLeft size={15} /> Volver
              </button>
              <button type="button" className="primary" onClick={goPreview} disabled={busy || !formFields.length}>
                <Eye size={15} /> Vista previa y descargar
              </button>
            </div>
          </div>

          <div className="escaneo-form-body">
            <aside className="escaneo-docs-side">
              <h3>Documentos del paquete</h3>
              <ol className="escaneo-doc-list">
                {documents.map((d, i) => (
                  <li key={d.id}>
                    <span className="escaneo-doc-num">{i + 1}</span>
                    <span className="escaneo-doc-name">{d.originalName}</span>
                    <span className="escaneo-doc-maps">{d.mappings?.length || 0} campos</span>
                  </li>
                ))}
              </ol>
            </aside>

            <div className="escaneo-form-card">
              <div className="escaneo-form-heading">
                <span className="eyebrow">FORMULARIO</span>
                <h2>Datos a completar</h2>
                <p>Los campos obligatorios están marcados con asterisco. Un mismo valor se reutiliza en todos los documentos que lo usen.</p>
              </div>

              <EscanearDocumentos fields={formFields} disabled={!formFields.length} onFilled={applyScanned} />

              {formFields.length === 0 ? (
                <div className="fields-empty">Esta plantilla no tiene campos configurados.</div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    goPreview();
                  }}
                >
                  <div className="escaneo-fields">
                    {formFields.map((f) => (
                      <label key={f.fieldId} className="escaneo-field">
                        <span>
                          {f.fieldName}
                          {f.required && <b className="req-star"> *</b>}
                        </span>
                        <input
                          type={inputTypeFor(f.dataType)}
                          step={f.dataType === "Moneda" ? "0.01" : f.dataType === "Número" ? "any" : undefined}
                          required={f.required}
                          value={values[f.fieldId] ?? ""}
                          onChange={(e) => updateValue(f.fieldId, e.target.value)}
                          placeholder={f.selectedText || f.fieldName}
                        />
                        <small>
                          {f.dataType}
                          {f.docs?.length > 1 ? ` · aparece en ${f.docs.length} documentos` : ""}
                          {f.selectedText ? ` · sustituye «${f.selectedText.slice(0, 40)}${f.selectedText.length > 40 ? "…" : ""}»` : ""}
                        </small>
                      </label>
                    ))}
                  </div>
                  {error && <p className="error">{error}</p>}
                  <div className="escaneo-form-actions">
                    <button type="button" className="ghost" onClick={backToList}>
                      Cancelar
                    </button>
                    <button type="submit" className="primary" disabled={busy}>
                      <Check size={15} /> Aceptar y previsualizar
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {step === "preview" && pack && (
        <div className="escaneo-preview-view">
          <div className="toolbar">
            <div className="toolbar-title">
              <strong>{pack.name}</strong>
              <span>Revisa el resultado y descarga con el nombre original</span>
            </div>
            <div className="toolbar-actions">
              <button type="button" className="ghost" onClick={() => setStep("form")}>
                <ChevronLeft size={15} /> Editar datos
              </button>
              <button type="button" className="ghost" onClick={downloadCurrent} disabled={busy || !activeDoc}>
                <Download size={15} /> Descargar este
              </button>
              <button type="button" className="primary" onClick={downloadAll} disabled={busy}>
                <Download size={15} /> Descargar todos
              </button>
            </div>
          </div>

          <div className="doc-tabs" role="tablist" aria-label="Documentos generados">
            {documents.map((d, i) => (
              <button
                key={d.id}
                type="button"
                role="tab"
                aria-selected={i === activeDocIndex}
                className={`doc-tab ${i === activeDocIndex ? "active" : ""}`}
                onClick={() => setActiveDocIndex(i)}
              >
                <FileText size={14} />
                <span className="doc-tab-label">
                  {i + 1}. {d.originalName.replace(/\.docx$/i, "")}
                </span>
              </button>
            ))}
          </div>

          {error && (
            <div className="inline-banner error">
              {error}
              <button type="button" className="icon" onClick={() => setError("")} aria-label="Cerrar">
                <X size={14} />
              </button>
            </div>
          )}

          <div className="escaneo-preview-nav">
            <button
              type="button"
              className="ghost"
              disabled={activeDocIndex <= 0}
              onClick={() => setActiveDocIndex((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft size={15} /> Anterior
            </button>
            <span>
              Documento {activeDocIndex + 1} de {documents.length}
              {activeDoc ? ` · ${activeDoc.originalName}` : ""}
            </span>
            <button
              type="button"
              className="ghost"
              disabled={activeDocIndex >= documents.length - 1}
              onClick={() => setActiveDocIndex((i) => Math.min(documents.length - 1, i + 1))}
            >
              Siguiente <ChevronRight size={15} />
            </button>
          </div>

          <section ref={scrollerRef} className="stage-wrap visible">
            {busy && <p className="status">Generando vista previa…</p>}
            <div ref={stageRef} className="stage" />
          </section>
        </div>
      )}
    </div>
  );
}
