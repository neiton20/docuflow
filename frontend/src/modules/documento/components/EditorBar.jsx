import { Save, Upload, X } from "lucide-react";

export default function EditorBar({
  activeDoc,
  openType,
  packName,
  setPackName,
  docsCount,
  busy,
  saving,
  notice,
  error,
  onClearBanner,
  onReset,
  onAddDocs,
  onSave,
}) {
  return (
    <>
      <div className="toolbar">
        <div className="toolbar-title">
          <strong>{activeDoc?.name || "Plantilla"}</strong>
          <span>
            {openType ? openType.name : "Plantilla"} · selecciona texto y clic derecho para
            asignar campo
          </span>
        </div>
        <div className="toolbar-actions">
          <button type="button" className="ghost" onClick={onReset}>
            Cerrar
          </button>
          <button type="button" className="ghost" onClick={onAddDocs} disabled={busy}>
            <Upload size={15} /> Añadir documentos
          </button>
          <button
            type="button"
            className="primary"
            onClick={onSave}
            disabled={busy || saving || !docsCount}
          >
            <Save size={15} /> {saving ? "Guardando…" : "Guardar plantilla"}
          </button>
        </div>
      </div>

      <div className="pack-save-bar">
        <label className="pack-name-field">
          Nombre del paquete
          <input
            value={packName}
            onChange={(e) => setPackName(e.target.value)}
            placeholder={openType?.name || "Ej. Certificación de ingresos"}
          />
        </label>
        <span className="pack-save-hint">
          {docsCount} documento{docsCount === 1 ? "" : "s"} · al guardar queda disponible en
          Escaneo y Llenado
        </span>
      </div>

      {(notice || error) && (
        <div className={`inline-banner ${error ? "error" : "success"}`}>
          {error || notice}
          <button type="button" className="icon" onClick={onClearBanner} aria-label="Cerrar">
            <X size={14} />
          </button>
        </div>
      )}
    </>
  );
}
