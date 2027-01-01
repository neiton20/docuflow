import { ChevronLeft, ChevronRight, FileText, Search, Upload, X } from "lucide-react";
import { TYPES_PER_PAGE } from "../helpers";

export default function ImportScreen({
  types,
  fields,
  importTypeId,
  setImportTypeId,
  setPackName,
  typePage,
  setTypePage,
  typeSearch,
  setTypeSearch,
  showTypeSearch,
  setShowTypeSearch,
  busy,
  error,
  dragOver,
  setDragOver,
  onAddFiles,
  onRequestMulti,
}) {
  const importType = types.find((t) => t.id === importTypeId);
  const filteredTypes = typeSearch
    ? types.filter(
        (t) =>
          t.name.toLowerCase().includes(typeSearch.toLowerCase()) ||
          (t.description || "").toLowerCase().includes(typeSearch.toLowerCase())
      )
    : types;
  const typePageCount = Math.max(1, Math.ceil(filteredTypes.length / TYPES_PER_PAGE));
  const safePage = Math.min(typePage, typePageCount - 1);
  const visibleTypes = filteredTypes.slice(
    safePage * TYPES_PER_PAGE,
    safePage * TYPES_PER_PAGE + TYPES_PER_PAGE
  );
  const fieldCount = (typeId) => fields.filter((f) => f.documentTypeId === typeId).length;

  return (
    <div className="import-layout">
      <div className="import-main">
        <div className="import-heading">
          <h1>Importar plantillas</h1>
          <p>
            Elige el tipo, carga uno o varios archivos Word, asigna campos y guarda el paquete
            para usarlo en Escaneo y Llenado.
          </p>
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
              >
                <Search size={15} />
              </button>
              {filteredTypes.length > TYPES_PER_PAGE && (
                <div className="pager">
                  <button
                    type="button"
                    className="pager-btn"
                    disabled={safePage === 0}
                    onClick={() => setTypePage((p) => Math.max(0, p - 1))}
                    aria-label="Anteriores"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    className="pager-btn"
                    disabled={safePage >= typePageCount - 1}
                    onClick={() => setTypePage((p) => Math.min(typePageCount - 1, p + 1))}
                    aria-label="Siguientes"
                  >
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
                onChange={(e) => {
                  setTypeSearch(e.target.value);
                  setTypePage(0);
                }}
                placeholder="Filtrar tipos…"
                autoFocus
              />
              {typeSearch && (
                <button
                  type="button"
                  className="icon"
                  onClick={() => {
                    setTypeSearch("");
                    setTypePage(0);
                  }}
                  aria-label="Limpiar"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          )}

          <div className="import-types">
            {visibleTypes.length === 0 && (
              <div className="types-empty">No hay tipos que coincidan.</div>
            )}
            {visibleTypes.map((type) => {
              const count = fieldCount(type.id);
              return (
                <button
                  key={type.id}
                  type="button"
                  className={`import-type-card ${importTypeId === type.id ? "active" : ""}`}
                  onClick={() => {
                    setImportTypeId(type.id);
                    setPackName(type.name);
                  }}
                >
                  <strong>{type.name}</strong>
                  <span>
                    {count} {count === 1 ? "campo" : "campos"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="import-step">
          <div className="step-head">
            <div className="step-title">
              <span className="step-num">2</span>
              <span>Sube uno o varios archivos Word</span>
            </div>
            <span className="ext-badge">.docx · múltiple</span>
          </div>
          <div
            className={`import-drop ${dragOver ? "over" : ""} ${!importTypeId ? "disabled" : ""}`}
            onDragOver={(e) => {
              if (!importTypeId) return;
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const dropped = [...(e.dataTransfer.files || [])];
              if (importTypeId && dropped.length) onAddFiles(dropped);
            }}
            onClick={() => {
              if (importTypeId) onRequestMulti();
            }}
            role="button"
            tabIndex={0}
          >
            <div className="import-drop-icon">
              <FileText size={28} />
            </div>
            <p className="import-drop-title">
              Arrastra uno o varios <strong>.docx</strong> aquí
            </p>
            <p className="import-drop-sub">
              {importType
                ? `Se importarán como ${importType.name}. Puedes configurar campos en cada uno y guardarlos juntos.`
                : "Primero elige un tipo de documento arriba."}
            </p>
            <div className="import-drop-actions">
              <button
                type="button"
                className="primary"
                disabled={busy || !importTypeId}
                onClick={(e) => {
                  e.stopPropagation();
                  onRequestMulti();
                }}
              >
                <Upload size={15} />
                {busy
                  ? "Abriendo…"
                  : importType
                    ? `Importar como ${importType.name}`
                    : "Selecciona un tipo"}
              </button>
            </div>
            {error && <p className="error">{error}</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
