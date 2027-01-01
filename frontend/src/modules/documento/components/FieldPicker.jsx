import { X } from "lucide-react";
import { colorForField } from "../helpers";

export default function FieldPicker({ picker, typeFields, onAssign, onRemoveMark, onClose }) {
  if (!picker) return null;

  return (
    <div
      className="field-picker"
      style={{ left: picker.x, top: picker.y }}
      role="dialog"
      aria-label="Asignar campo"
    >
      <div className="field-picker-head">
        <strong>{picker.mode === "edit" ? "Cambiar campo" : "Asignar campo"}</strong>
        <button type="button" className="icon" onClick={onClose} aria-label="Cerrar">
          <X size={14} />
        </button>
      </div>
      {picker.mode === "assign" && picker.selectedText && (
        <p className="field-picker-snippet">
          «{picker.selectedText.slice(0, 80)}
          {picker.selectedText.length > 80 ? "…" : ""}»
        </p>
      )}
      {typeFields.length === 0 ? (
        <p className="field-picker-empty">
          No hay campos en este tipo. Crea alguno en Campos y documentos.
        </p>
      ) : (
        <ul className="field-picker-list">
          {typeFields.map((field) => {
            const current =
              picker.mode === "edit" && picker.mark?.dataset.fieldId === field.id;
            const color = colorForField(field.id);
            return (
              <li key={field.id}>
                <button
                  type="button"
                  className={`field-picker-item ${current ? "current" : ""}`}
                  onClick={() => onAssign(field)}
                >
                  <span
                    className="field-swatch"
                    style={{ background: color.bg, borderColor: color.border }}
                  />
                  <span className="field-picker-name">{field.name}</span>
                  {field.required && <span className="field-picker-req">req</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {picker.mode === "edit" && (
        <button type="button" className="field-picker-remove" onClick={onRemoveMark}>
          Quitar sombreado
        </button>
      )}
    </div>
  );
}
