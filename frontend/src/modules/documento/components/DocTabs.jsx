import { FileText, X } from "lucide-react";

export default function DocTabs({ docs, activeDocId, mappingCount, onSwitch, onRemove, onAdd }) {
  return (
    <div className="doc-tabs" role="tablist" aria-label="Documentos del paquete">
      {docs.map((doc, index) => (
        <button
          key={doc.id}
          type="button"
          role="tab"
          aria-selected={doc.id === activeDocId}
          className={`doc-tab ${doc.id === activeDocId ? "active" : ""}`}
          onClick={() => onSwitch(doc.id)}
        >
          <FileText size={14} />
          <span className="doc-tab-label">
            {index + 1}. {doc.name.replace(/\.docx$/i, "")}
          </span>
          <span className="doc-tab-count">{mappingCount(doc)}</span>
          {docs.length > 1 && (
            <span
              className="doc-tab-remove"
              role="button"
              tabIndex={0}
              aria-label={`Quitar ${doc.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onRemove(doc.id);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  onRemove(doc.id);
                }
              }}
            >
              <X size={12} />
            </span>
          )}
        </button>
      ))}
      <button
        type="button"
        className="doc-tab doc-tab-add"
        onClick={onAdd}
        title="Añadir más documentos"
      >
        +
      </button>
    </div>
  );
}
