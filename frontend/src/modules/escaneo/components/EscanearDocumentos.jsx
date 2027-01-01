import { useRef, useState } from "react";
import { ScanLine, X } from "lucide-react";
import { extraerCamposDesdeFotos } from "../api/escanear";

export default function EscanearDocumentos({ fields, disabled, onFilled }) {
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function addPhotos(list) {
    const next = [...list].filter((file) => file.type.startsWith("image/"));
    if (!next.length) {
      setError("Adjunta fotos JPG, PNG o WEBP.");
      return;
    }
    setError("");
    setNotice("");
    setPhotos((current) => [...current, ...next].slice(0, 8));
    setOpen(true);
  }

  function removePhoto(index) {
    setPhotos((current) => current.filter((_, i) => i !== index));
  }

  async function scan() {
    if (!photos.length || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const values = await extraerCamposDesdeFotos(photos, fields);
      const filled = Object.keys(values).length;
      if (!filled) {
        setError("No se encontró en las fotos ningún dato de este formulario.");
        return;
      }
      onFilled(values);
      setNotice(
        filled === 1 ? "Se completó 1 campo desde las fotos." : `Se completaron ${filled} campos desde las fotos.`
      );
      setPhotos([]);
      setOpen(false);
    } catch (err) {
      setError(err?.message || "No se pudieron leer las fotos.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="scan-box">
      <div className="scan-box-row">
        <button
          type="button"
          className="ghost"
          disabled={disabled || busy}
          onClick={() => inputRef.current?.click()}
        >
          <ScanLine size={15} /> Escanear documentos
        </button>
        {notice && <span className="scan-notice">{notice}</span>}
      </div>

      {open && (
        <div className="scan-panel">
          <p>Adjunta fotos del documento. La IA rellena solo los campos que pueda leer.</p>
          {photos.length > 0 && (
            <ul className="scan-files">
              {photos.map((file, index) => (
                <li key={`${file.name}-${index}`}>
                  <span>{file.name}</span>
                  <button type="button" className="icon" onClick={() => removePhoto(index)} aria-label="Quitar foto">
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="scan-panel-actions">
            <button type="button" className="ghost" disabled={busy} onClick={() => inputRef.current?.click()}>
              {photos.length ? "Añadir otra" : "Elegir fotos"}
            </button>
            <button type="button" className="primary" disabled={busy || !photos.length} onClick={scan}>
              {busy ? "Leyendo…" : "Extraer datos"}
            </button>
          </div>
          {error && <p className="error">{error}</p>}
        </div>
      )}

      {!open && error && <p className="error">{error}</p>}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(e) => {
          const picked = [...(e.target.files || [])];
          e.target.value = "";
          if (picked.length) addPhotos(picked);
        }}
      />
    </div>
  );
}
