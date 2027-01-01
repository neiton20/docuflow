import { FileText, AlertTriangle } from "lucide-react";

export default function DocumentoPreview({ blocks, onSelection }) {
  return (
    <div className="df-document-preview" onMouseUp={onSelection}>
      <div className="df-paper">
        <div className="df-paper-header">
          <span><FileText size={14} /> Vista de lectura del DOCX</span>
          <span>{blocks.length} bloques de texto</span>
        </div>
        <div className="df-paper-content">
          {blocks.map((block, index) => (
            <article
              className={`df-doc-block ${block.editable ? "" : "df-doc-block-unsupported"}`}
              data-block-id={block.block_id}
              key={block.block_id}
            >
              <div className="df-block-meta">
                <span>{block.kind === "table_cell" ? "Tabla" : "Párrafo"} · {index + 1}</span>
                {!block.editable && <span className="df-block-warning"><AlertTriangle size={11} /> Solo lectura</span>}
              </div>
              <p>{block.text || " "}</p>
              {block.warning && <small className="df-block-help">{block.warning}</small>}
            </article>
          ))}
          {!blocks.length && <div className="df-preview-empty">Este documento no contiene párrafos de texto compatibles.</div>}
        </div>
      </div>
    </div>
  );
}
