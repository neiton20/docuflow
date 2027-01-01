import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle, Check, ChevronRight, Download, FilePlus2, FileText, Plus, Sparkles,
  Trash2, UploadCloud, WandSparkles
} from "lucide-react";

import {
  createField,
  deleteField,
  downloadGeneratedDocument,
  downloadOriginalTemplate,
  generateDocument,
  getTemplate,
  listSubmissions,
  listTemplates,
  uploadTemplate,
} from "./api/plantillas";
import DocumentoPreview from "./components/DocumentoPreview";
import FormularioDinamico from "./components/FormularioDinamico";
import "./Plantillas.css";

const FIELD_TYPES = [
  ["text", "Texto"],
  ["number", "Número"],
  ["currency", "Moneda"],
  ["date", "Fecha"],
  ["email", "Correo electrónico"],
  ["checkbox", "Casilla Sí/No"],
];

const toCodePointOffset = (value, utf16Offset) =>
  Array.from(value.slice(0, utf16Offset)).length;

const makeFieldKey = (label) =>
  label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);

export default function PlantillasPage() {
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [selection, setSelection] = useState(null);
  const [showFieldForm, setShowFieldForm] = useState(false);
  const [view, setView] = useState("editor");
  const [fieldForm, setFieldForm] = useState({
    label: "",
    field_key: "",
    field_type: "text",
    required: false,
    help_text: "",
  });
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const blocksById = useMemo(
    () => new Map((selectedTemplate?.blocks || []).map((block) => [block.block_id, block])),
    [selectedTemplate]
  );

  async function refreshTemplates() {
    const rows = await listTemplates();
    setTemplates(rows);
    if (selectedTemplate) {
      const current = rows.find((item) => item.id === selectedTemplate.id);
      if (!current) setSelectedTemplate(null);
    }
  }

  useEffect(() => {
    refreshTemplates().catch((error) => setNotice({ type: "error", text: error.message }));
  }, []);

  async function openTemplate(templateId) {
    setBusy(true);
    setNotice(null);
    setSelection(null);
    setShowFieldForm(false);
    setView("editor");
    try {
      const [detail, history] = await Promise.all([
        getTemplate(templateId),
        listSubmissions(templateId),
      ]);
      setSelectedTemplate(detail);
      setSubmissions(history);
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".docx")) {
      setNotice({ type: "error", text: "Selecciona un documento Word .docx." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const created = await uploadTemplate(file, file.name.replace(/\.docx$/i, ""));
      await refreshTemplates();
      await openTemplate(created.id);
      setNotice({ type: "success", text: "Plantilla importada. Ya puedes seleccionar texto para crear campos." });
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setBusy(false);
    }
  }

  function handleTextSelection() {
    if (!selectedTemplate || view !== "editor") return;
    const selectionObject = window.getSelection();
    if (!selectionObject || !selectionObject.rangeCount || !selectionObject.toString().trim()) return;

    const range = selectionObject.getRangeAt(0);
    const startElement = range.startContainer.nodeType === Node.ELEMENT_NODE
      ? range.startContainer
      : range.startContainer.parentElement;
    const endElement = range.endContainer.nodeType === Node.ELEMENT_NODE
      ? range.endContainer
      : range.endContainer.parentElement;
    const startBlock = startElement?.closest?.("[data-block-id]");
    const endBlock = endElement?.closest?.("[data-block-id]");

    if (!startBlock || !endBlock || startBlock !== endBlock) {
      setNotice({ type: "error", text: "Selecciona texto dentro de un solo párrafo o celda de tabla." });
      return;
    }

    const blockId = startBlock.dataset.blockId;
    const block = blocksById.get(blockId);
    if (!block?.editable) {
      setNotice({ type: "error", text: "Ese párrafo contiene elementos que todavía no se pueden vincular." });
      return;
    }

    try {
      const startRange = range.cloneRange();
      startRange.selectNodeContents(startBlock);
      startRange.setEnd(range.startContainer, range.startOffset);
      const endRange = range.cloneRange();
      endRange.selectNodeContents(startBlock);
      endRange.setEnd(range.endContainer, range.endOffset);

      const start = toCodePointOffset(block.text, startRange.toString().length);
      const end = toCodePointOffset(block.text, endRange.toString().length);
      const selectedText = Array.from(block.text).slice(start, end).join("");

      if (end <= start || selectedText !== selectionObject.toString()) {
        setNotice({ type: "error", text: "No se pudo determinar con precisión el texto seleccionado. Inténtalo de nuevo." });
        return;
      }

      setSelection({
        block_id: blockId,
        start_offset: start,
        end_offset: end,
        selected_text: selectedText,
      });
      setFieldForm({
        label: "",
        field_key: "",
        field_type: "text",
        required: false,
        help_text: "",
      });
      setShowFieldForm(true);
      setNotice(null);
    } catch {
      setNotice({ type: "error", text: "No se pudo interpretar esa selección. Selecciona texto dentro de un mismo párrafo." });
    }
  }

  async function saveField(event) {
    event.preventDefault();
    if (!selection || !selectedTemplate) return;
    setBusy(true);
    let saved = false;
    try {
      const fieldKey = fieldForm.field_key || makeFieldKey(fieldForm.label);
      await createField(selectedTemplate.id, {
        ...selection,
        ...fieldForm,
        field_key: fieldKey,
        help_text: fieldForm.help_text || null,
      });
      await openTemplate(selectedTemplate.id);
      saved = true;
      setNotice({ type: "success", text: "Campo guardado y vinculado al documento original." });
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setBusy(false);
      if (saved) setShowFieldForm(false);
    }
  }

  async function removeField(fieldId) {
    if (!selectedTemplate) return;
    setBusy(true);
    try {
      await deleteField(selectedTemplate.id, fieldId);
      await openTemplate(selectedTemplate.id);
      setNotice({ type: "success", text: "Campo eliminado." });
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerate(values, outputName) {
    if (!selectedTemplate) return;
    setBusy(true);
    try {
      const result = await generateDocument(selectedTemplate.id, values, outputName);
      await downloadGeneratedDocument(result.download_url, result.output_name);
      setSubmissions(await listSubmissions(selectedTemplate.id));
      setNotice({ type: "success", text: "Documento Word generado y descargado." });
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="df-templates-page">
      <div className="df-templates-heading">
        <div>
          <span className="eyebrow">BIBLIOTECA DOCUMENTAL</span>
          <h1>Plantillas Word</h1>
          <p>Importa un DOCX, vincula fragmentos de texto con campos y genera documentos completados.</p>
        </div>
        <label className="df-button df-button-primary df-upload-control">
          <UploadCloud size={15} /> {busy ? "Procesando..." : "Importar plantilla DOCX"}
          <input type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={busy} onChange={handleUpload} />
        </label>
      </div>

      {notice && (
        <div className={`df-notice ${notice.type}`}>
          {notice.type === "success" ? <Check size={15} /> : <AlertCircle size={15} />}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="df-workspace">
        <aside className="df-template-list">
          <div className="df-panel-title"><h3>Tus plantillas</h3><span>{templates.length}</span></div>
          <div className="df-template-items">
            {templates.map((item) => (
              <button
                type="button"
                key={item.id}
                className={`df-template-item ${selectedTemplate?.id === item.id ? "active" : ""}`}
                onClick={() => openTemplate(item.id)}
              >
                <span className="df-template-icon"><FileText size={17} /></span>
                <span className="df-template-meta">
                  <b>{item.name}</b>
                  <small>{item.field_count} campos · {(item.size / 1024).toFixed(0)} KB</small>
                </span>
                <ChevronRight size={14} />
              </button>
            ))}
            {!templates.length && (
              <div className="df-template-empty">Todavía no has importado plantillas. Sube tu primer archivo Word para comenzar.</div>
            )}
          </div>
        </aside>

        <div className="df-editor-panel">
          {!selectedTemplate ? (
            <div className="df-editor-empty">
              <div className="df-empty-icon"><FilePlus2 size={23} /></div>
              <h3>Empieza con una plantilla Word</h3>
              <p>Importa un DOCX para ver su texto, seleccionar fragmentos y definir los campos que después aparecerán en un formulario.</p>
              <label className="df-button df-button-secondary df-upload-control" style={{ marginTop: 16 }}>
                <Plus size={15} /> Seleccionar archivo DOCX
                <input type="file" accept=".docx" disabled={busy} onChange={handleUpload} />
              </label>
            </div>
          ) : view === "form" ? (
            <FormularioDinamico
              template={selectedTemplate}
              onBack={() => setView("editor")}
              onGenerate={handleGenerate}
              busy={busy}
            />
          ) : (
            <>
              <div className="df-editor-header">
                <div>
                  <span className="eyebrow">EDITOR DE PLANTILLA</span>
                  <h2>{selectedTemplate.name}</h2>
                  <p>{selectedTemplate.original_name} · {(selectedTemplate.size / 1024).toFixed(1)} KB</p>
                </div>
                <div className="df-editor-actions">
                  <button className="df-button df-button-secondary" type="button" onClick={() => downloadOriginalTemplate(selectedTemplate.id, selectedTemplate.original_name).catch((error) => setNotice({ type: "error", text: error.message }))}>
                    <Download size={14} /> Descargar original
                  </button>
                  <button className="df-button df-button-secondary" type="button" onClick={() => setView("form")} disabled={!selectedTemplate.fields.length}>
                    <WandSparkles size={14} /> Completar formulario
                  </button>
                </div>
              </div>

              <div className="df-editor-toolbar">
                <span className="df-toolbar-status"><Sparkles size={14} /> Selecciona texto con el ratón para convertirlo en un campo</span>
                <span className="df-toolbar-status">{selectedTemplate.fields.length} campos definidos</span>
              </div>
              <div className="df-editor-note">
                Esta primera versión permite vincular texto normal de párrafos y celdas de tablas. Encabezados, pies, cuadros de texto, imágenes y elementos avanzados de Word se conservan en el archivo original, pero todavía no son seleccionables.
              </div>

              <DocumentoPreview blocks={selectedTemplate.blocks || []} onSelection={handleTextSelection} />

              {showFieldForm && selection && (
                <form className="df-field-create" onSubmit={saveField}>
                  <h3>Crear campo a partir de la selección</h3>
                  <div className="df-selection-quote">“{selection.selected_text}”</div>
                  <div className="df-field-grid">
                    <label>Etiqueta visible
                      <input required minLength="2" maxLength="120" value={fieldForm.label} onChange={(event) => {
                        const label = event.target.value;
                        setFieldForm((current) => ({ ...current, label, field_key: current.field_key ? current.field_key : makeFieldKey(label) }));
                      }} placeholder="Ej. Nombre del cliente" />
                    </label>
                    <label>Clave interna
                      <input required pattern="[a-z][a-z0-9_]{1,63}" value={fieldForm.field_key} onChange={(event) => setFieldForm((current) => ({ ...current, field_key: event.target.value }))} placeholder="nombre_cliente" />
                    </label>
                    <label>Tipo de dato
                      <select value={fieldForm.field_type} onChange={(event) => setFieldForm((current) => ({ ...current, field_type: event.target.value }))}>
                        {FIELD_TYPES.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                      </select>
                    </label>
                    <label>Ayuda para el formulario
                      <input maxLength="500" value={fieldForm.help_text} onChange={(event) => setFieldForm((current) => ({ ...current, help_text: event.target.value }))} placeholder="Ej. Escribe el nombre completo" />
                    </label>
                  </div>
                  <label className="df-field-check"><input type="checkbox" checked={fieldForm.required} onChange={(event) => setFieldForm((current) => ({ ...current, required: event.target.checked }))} /> Campo obligatorio</label>
                  <div className="df-field-form-actions">
                    <button className="df-button df-button-secondary" type="button" onClick={() => { setShowFieldForm(false); setSelection(null); }}>Cancelar</button>
                    <button className="df-button df-button-primary" type="submit" disabled={busy || fieldForm.field_key.length < 2}><Plus size={14} /> Guardar campo</button>
                  </div>
                </form>
              )}

              <div className="df-fields-section">
                <h3>Campos vinculados ({selectedTemplate.fields.length})</h3>
                {selectedTemplate.fields.length ? (
                  <div className="df-field-list">
                    {selectedTemplate.fields.map((field) => (
                      <div className="df-field-row" key={field.id}>
                        <span className="df-template-icon"><FileText size={14} /></span>
                        <span className="df-field-row-main">
                          <b>{field.label} {field.required && <span className="df-required">*</span>}</b>
                          <small><span className="df-field-key">{field.field_key}</span> · {field.field_type} · “{field.selected_text}”</small>
                        </span>
                        <div className="df-field-row-actions">
                          <button className="df-button df-button-danger df-button-small" type="button" disabled={busy} onClick={() => removeField(field.id)} aria-label={`Eliminar campo ${field.label}`}><Trash2 size={13} /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : <div className="df-empty-fields">Aún no hay campos. Selecciona una palabra o frase del documento para crear el primero.</div>}
              </div>

              {!!submissions.length && (
                <div className="df-history">
                  <h3>Documentos generados</h3>
                  {submissions.map((item) => (
                    <div className="df-history-row" key={item.id}>
                      <span>{item.output_name}</span>
                      <span>{new Date(item.created_at).toLocaleString()}</span>
                      <button className="df-button df-button-secondary df-button-small" type="button" onClick={() => downloadGeneratedDocument(item.download_url, item.output_name).catch((error) => setNotice({ type: "error", text: error.message }))}>
                        <Download size={12} /> Descargar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
