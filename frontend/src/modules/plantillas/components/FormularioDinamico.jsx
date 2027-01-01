import { useState } from "react";
import { ArrowLeft, Download, FileCheck2 } from "lucide-react";

export default function FormularioDinamico({ template, onBack, onGenerate, busy }) {
  const [values, setValues] = useState({});
  const [outputName, setOutputName] = useState(`${template.name} - completado`);

  function update(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="df-form-view">
      <div className="df-editor-toolbar">
        <button className="df-link-button" type="button" onClick={onBack}><ArrowLeft size={15} /> Volver al editor</button>
        <span className="df-toolbar-status"><FileCheck2 size={14} /> Formulario generado desde los campos de la plantilla</span>
      </div>
      <div className="df-form-card">
        <div className="df-form-heading">
          <span className="df-kicker">COMPLETAR PLANTILLA</span>
          <h2>{template.name}</h2>
          <p>Completa los datos. Los campos obligatorios están marcados con un asterisco.</p>
        </div>
        {template.fields.length ? (
          <form onSubmit={(event) => { event.preventDefault(); onGenerate(values, outputName); }}>
            <div className="df-dynamic-fields">
              {template.fields.map((field) => (
                <label className="df-dynamic-field" key={field.id}>
                  <span>{field.label}{field.required && <b className="df-required"> *</b>}</span>
                  {field.field_type === "checkbox" ? (
                    <span className="df-checkbox-control">
                      <input type="checkbox" checked={Boolean(values[field.field_key])} onChange={(event) => update(field.field_key, event.target.checked)} />
                      Sí
                    </span>
                  ) : (
                    <input
                      required={field.required}
                      type={field.field_type === "currency" || field.field_type === "number" ? "number" : field.field_type}
                      step={field.field_type === "currency" ? "0.01" : field.field_type === "number" ? "any" : undefined}
                      value={values[field.field_key] ?? ""}
                      onChange={(event) => update(field.field_key, event.target.value)}
                      placeholder={field.help_text || `Introduce ${field.label.toLowerCase()}`}
                    />
                  )}
                  <small>Clave: {field.field_key} · Texto vinculado: “{field.selected_text}”</small>
                </label>
              ))}
            </div>
            <label className="df-output-name">
              Nombre del archivo generado
              <input value={outputName} onChange={(event) => setOutputName(event.target.value)} />
            </label>
            <div className="df-form-actions">
              <button type="button" className="df-button df-button-secondary" onClick={onBack}>Cancelar</button>
              <button type="submit" className="df-button df-button-primary" disabled={busy || !template.fields.length}>
                <Download size={15} /> {busy ? "Generando Word..." : "Generar documento Word"}
              </button>
            </div>
          </form>
        ) : (
          <div className="df-empty-fields">Primero selecciona texto en el documento y crea al menos un campo.</div>
        )}
      </div>
    </div>
  );
}
