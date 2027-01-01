import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  DATA_TYPES,
  DATA_TYPE_CLASS,
  FIELD_PRESETS,
  saveFields,
  saveTypes,
} from "../shared/storage";

const TYPES_PER_PAGE = 4;

/** Módulo independiente: Campos y documentos */
export default function CatalogoModule({ types, setTypes, fields, setFields }) {
  const [selectedTypeId, setSelectedTypeId] = useState(types[0]?.id || "");
  const [draftType, setDraftType] = useState(null);
  const [draftField, setDraftField] = useState(null);
  const [typePage, setTypePage] = useState(0);

  useEffect(() => { saveTypes(types); }, [types]);
  useEffect(() => { saveFields(fields); }, [fields]);

  useEffect(() => {
    if (!types.some((t) => t.id === selectedTypeId)) {
      setSelectedTypeId(types[0]?.id || "");
    }
  }, [types, selectedTypeId]);

  useEffect(() => {
    const maxPage = Math.max(0, Math.ceil(types.length / TYPES_PER_PAGE) - 1);
    if (typePage > maxPage) setTypePage(maxPage);
  }, [types.length, typePage]);

  const selectedType = types.find((t) => t.id === selectedTypeId);
  const visibleFields = useMemo(
    () => fields.filter((f) => f.documentTypeId === selectedTypeId),
    [fields, selectedTypeId]
  );
  const typePageCount = Math.max(1, Math.ceil(types.length / TYPES_PER_PAGE));
  const visibleTypes = types.slice(typePage * TYPES_PER_PAGE, typePage * TYPES_PER_PAGE + TYPES_PER_PAGE);

  function saveType(event) {
    event.preventDefault();
    const name = draftType.name.trim();
    if (!name) return;
    const description = draftType.description.trim();
    if (draftType.id) {
      setTypes((current) => current.map((t) => (t.id === draftType.id ? { ...t, name, description } : t)));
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
      setTypePage(Math.floor(types.length / TYPES_PER_PAGE));
    }
    setDraftType(null);
  }

  function removeType(id) {
    if (types.length === 1) return;
    setTypes((current) => current.filter((t) => t.id !== id));
    setFields((current) => current.filter((f) => f.documentTypeId !== id));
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
        current.map((f) =>
          f.id === draftField.id
            ? { ...f, name, description, documentTypeId: draftField.documentTypeId, dataType, required }
            : f
        )
      );
    } else {
      setFields((current) => [
        ...current,
        { id: crypto.randomUUID(), name, description, documentTypeId: draftField.documentTypeId, dataType, required },
      ]);
    }
    setSelectedTypeId(draftField.documentTypeId);
    setDraftField(null);
  }

  function removeField(id) {
    setFields((current) => current.filter((f) => f.id !== id));
    if (draftField?.id === id) setDraftField(null);
  }

  return (
    <section className="catalog">
      <div className="toolbar">
        <div className="toolbar-title">
          <strong>Campos y documentos</strong>
          <span>Configura tipos de documento y los campos de cada uno</span>
        </div>
        <div className="toolbar-actions">
          <button type="button" className="ghost" onClick={() => setDraftType({ id: null, name: "", description: "" })}>
            <Plus size={16} /> Tipo
          </button>
          <button type="button" className="primary" disabled={!selectedTypeId} onClick={() => setDraftField({ id: null, name: "", description: "", documentTypeId: selectedTypeId, dataType: "Texto", required: true })}>
            <Plus size={16} /> Campo
          </button>
        </div>
      </div>

      <div className="catalog-scroll">
        <div className="types-section">
          <div className="section-head">
            <h2 className="section-label">Tipos de documento <span className="count-pill">{types.length}</span></h2>
            {typePageCount > 1 && (
              <div className="pager">
                <button type="button" className="pager-btn" disabled={typePage === 0} onClick={() => setTypePage((p) => Math.max(0, p - 1))} aria-label="Tipos anteriores"><ChevronLeft size={16} /></button>
                <span className="pager-info">{typePage + 1} / {typePageCount}</span>
                <button type="button" className="pager-btn" disabled={typePage >= typePageCount - 1} onClick={() => setTypePage((p) => Math.min(typePageCount - 1, p + 1))} aria-label="Tipos siguientes"><ChevronRight size={16} /></button>
              </div>
            )}
          </div>
          <div className="types-row">
            {visibleTypes.map((type) => {
              const count = fields.filter((f) => f.documentTypeId === type.id).length;
              const isActive = selectedTypeId === type.id;
              return (
                <article key={type.id} className={`type-card-v2 ${isActive ? "active" : ""}`} onClick={() => setSelectedTypeId(type.id)} role="button" tabIndex={0}>
                  <div className="type-card-top">
                    <div className="type-card-text">
                      <strong>{type.name}</strong>
                      <span>{type.description || "Sin descripción"}</span>
                    </div>
                    <div className="type-card-actions" onClick={(e) => e.stopPropagation()}>
                      <button type="button" className="icon" onClick={() => setDraftType(type)} aria-label={`Editar ${type.name}`}><Pencil size={14} /></button>
                      <button type="button" className="icon danger" onClick={() => removeType(type.id)} disabled={types.length === 1} aria-label={`Eliminar ${type.name}`}><Trash2 size={14} /></button>
                    </div>
                  </div>
                  <div className="type-card-foot">
                    <span className="fields-count">{count} {count === 1 ? "campo" : "campos"}</span>
                    {isActive && <span className="active-tag">Activo</span>}
                  </div>
                </article>
              );
            })}
            {visibleTypes.length === 0 && <div className="types-empty">No hay tipos de documento. Crea el primero.</div>}
          </div>
        </div>

        <div className="catalog-divider"><span>Estructura del documento seleccionado</span></div>

        <div className="fields-panel">
          <div className="fields-panel-head">
            <div>
              <h2>{selectedType?.name || "Campos"}</h2>
              <p>{selectedType?.description || "Selecciona un tipo de documento"}</p>
            </div>
            <span className="count-pill">{visibleFields.length} {visibleFields.length === 1 ? "campo" : "campos"}</span>
          </div>
          <div className="fields-grid">
            {visibleFields.length === 0 && (
              <div className="fields-empty">Este tipo todavía no tiene campos. Pulsa <strong>+ Campo</strong> para añadir el primero.</div>
            )}
            {visibleFields.map((field) => (
              <article key={field.id} className="field-card">
                <div className="field-card-top">
                  <div>
                    <strong>{field.name}</strong>
                    <span>{field.description || "Sin descripción"}</span>
                  </div>
                  <div className="row-actions">
                    <button type="button" className="icon" onClick={() => setDraftField(field)} aria-label={`Editar ${field.name}`}><Pencil size={14} /></button>
                    <button type="button" className="icon danger" onClick={() => removeField(field.id)} aria-label={`Eliminar ${field.name}`}><Trash2 size={14} /></button>
                  </div>
                </div>
                <div className="field-card-foot">
                  <span className={`data-badge ${DATA_TYPE_CLASS[field.dataType] || "badge-slate"}`}>{field.dataType || "Texto"}</span>
                  <span className={field.required ? "req-yes" : "req-no"}>{field.required ? "Requerido" : "Opcional"}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>

      {draftType && (
        <div className="modal-backdrop" onClick={() => setDraftType(null)}>
          <form className="modal-card" onSubmit={saveType} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <strong>{draftType.id ? "Editar tipo" : "Nuevo tipo"}</strong>
              <button type="button" className="icon" onClick={() => setDraftType(null)} aria-label="Cerrar"><X size={16} /></button>
            </div>
            <label>Nombre<input value={draftType.name} onChange={(e) => setDraftType({ ...draftType, name: e.target.value })} required maxLength={80} autoFocus /></label>
            <label>Descripción<input value={draftType.description} onChange={(e) => setDraftType({ ...draftType, description: e.target.value })} maxLength={140} /></label>
            <div className="modal-actions">
              <button type="button" className="ghost" onClick={() => setDraftType(null)}>Cancelar</button>
              <button type="submit" className="primary">{draftType.id ? "Guardar tipo" : "Crear tipo"}</button>
            </div>
          </form>
        </div>
      )}

      {draftField && (
        <div className="modal-backdrop" onClick={() => setDraftField(null)}>
          <form className="modal-card" onSubmit={saveField} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <strong>{draftField.id ? "Editar campo" : "Nuevo campo"}</strong>
              <button type="button" className="icon" onClick={() => setDraftField(null)} aria-label="Cerrar"><X size={16} /></button>
            </div>
            <label>Tipo de documento
              <select value={draftField.documentTypeId} onChange={(e) => setDraftField({ ...draftField, documentTypeId: e.target.value })}>
                {types.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
              </select>
            </label>
            <label>Nombre<input value={draftField.name} onChange={(e) => setDraftField({ ...draftField, name: e.target.value })} required maxLength={80} autoFocus /></label>
            <label>Descripción<input value={draftField.description} onChange={(e) => setDraftField({ ...draftField, description: e.target.value })} maxLength={140} /></label>
            <div className="modal-row">
              <label>Tipo de dato
                <select value={draftField.dataType || "Texto"} onChange={(e) => setDraftField({ ...draftField, dataType: e.target.value })}>
                  {DATA_TYPES.map((dt) => <option key={dt} value={dt}>{dt}</option>)}
                </select>
              </label>
              <label className="check-label">
                <input type="checkbox" checked={!!draftField.required} onChange={(e) => setDraftField({ ...draftField, required: e.target.checked })} />
                Obligatorio
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="ghost" onClick={() => setDraftField(null)}>Cancelar</button>
              <button type="submit" className="primary">{draftField.id ? "Guardar campo" : "Crear campo"}</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
