import { useCallback, useState } from "react";
import { FileText, FolderOpen } from "lucide-react";
import DocumentoModule from "./modules/documento";
import CatalogoModule from "./modules/catalogo";
import { loadFields, loadTypes } from "./modules/shared/storage";

/**
 * Shell de la aplicación.
 * Solo orquesta navegación entre módulos independientes.
 */
export default function App() {
  const [module, setModule] = useState("documento");
  const [types, setTypes] = useState(loadTypes);
  const [fields, setFields] = useState(loadFields);
  const [pageInfo, setPageInfo] = useState(null);

  const onPageInfo = useCallback((info) => setPageInfo(info), []);

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="mark">W</span>
          <div>
            <strong>DocuFlow</strong>
            <span>Documentos</span>
          </div>
        </div>
        {pageInfo && (
          <div className="page-pill" aria-live="polite">
            Página {pageInfo.page} de {pageInfo.pageCount}
          </div>
        )}
      </header>

      <div className="body">
        <aside className="sidebar">
          <p className="side-label">Módulos</p>
          <button
            type="button"
            className={module === "documento" ? "nav active" : "nav"}
            onClick={() => setModule("documento")}
          >
            <FileText size={16} /> Documento
          </button>
          <button
            type="button"
            className={module === "catalogo" ? "nav active" : "nav"}
            onClick={() => setModule("catalogo")}
          >
            <FolderOpen size={16} /> Campos y documentos
            <span className="nav-count">{types.length}</span>
          </button>
        </aside>

        <div className="workspace">
          {/* Documento permanece montado (display) para no perder el visor */}
          <DocumentoModule
            types={types}
            fields={fields}
            active={module === "documento"}
            onPageInfo={onPageInfo}
          />

          {module === "catalogo" && (
            <CatalogoModule types={types} setTypes={setTypes} fields={fields} setFields={setFields} />
          )}
        </div>
      </div>
    </div>
  );
}
