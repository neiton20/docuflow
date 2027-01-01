import { useCallback, useState } from "react";
import { FileText, FolderOpen } from "lucide-react";
import PlantillasModule from "./modules/plantillas";
import CatalogoModule from "./modules/catalogo";
import { loadFields, loadTypes } from "./modules/shared/storage";

/**
 * Shell de la aplicación.
 * Solo orquesta navegación entre módulos independientes.
 */
export default function App() {
  const [module, setModule] = useState("plantillas");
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
            <span>Plantillas</span>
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
            className={module === "plantillas" ? "nav active" : "nav"}
            onClick={() => setModule("plantillas")}
          >
            <FileText size={16} /> Plantillas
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
          {/* Plantillas permanece montado para no perder el visor al cambiar de módulo */}
          <PlantillasModule
            types={types}
            fields={fields}
            active={module === "plantillas"}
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
