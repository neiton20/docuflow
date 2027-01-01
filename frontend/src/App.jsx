import { useEffect, useMemo, useState } from "react";
import {
  Activity, Archive, ArrowDownToLine, ArrowRight, Bell, BriefcaseBusiness,
  Check, ChevronDown, CircleHelp, Clock3, FilePlus2, Files, FolderOpen,
  LayoutDashboard, LogOut, Menu, Plus, Search, Settings2, ShieldCheck,
  Sparkles, UploadCloud, Users, X
} from "lucide-react";
import { api, download, getToken, setToken, upload } from "./api";
import PlantillasPage from "./modules/plantillas";

const initials = (name = "") => name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();

function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState("register");
  const [form, setForm] = useState({ name: "", organization_name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const data = await api(mode === "register" ? "/auth/register" : "/auth/login", {
        method: "POST", body: JSON.stringify(mode === "register" ? form : { email: form.email, password: form.password })
      });
      setToken(data.access_token); onAuth(data.user);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <main className="auth-shell">
    <section className="auth-story">
      <div className="brand brand-light"><span className="brand-mark"><Files size={19}/></span><span>docuflow</span></div>
      <div className="story-copy">
        <span className="eyebrow">TU ESPACIO DE TRABAJO DOCUMENTAL</span>
        <h1>Menos tareas repetidas.<br/><em>Más trabajo bien hecho.</em></h1>
        <p>Organiza clientes, reúne la información y prepara tus documentos desde un solo lugar.</p>
      </div>
      <div className="story-footer"><ShieldCheck size={15}/> Tus documentos permanecen bajo tu control.</div>
    </section>
    <section className="auth-panel">
      <div className="auth-card">
        <div className="mobile-brand brand"><span className="brand-mark"><Files size={19}/></span><span>docuflow</span></div>
        <span className="eyebrow">BIENVENIDO</span>
        <h2>{mode === "register" ? "Crea tu espacio" : "Qué bueno verte de nuevo"}</h2>
        <p className="muted">{mode === "register" ? "Configura tu cuenta para comenzar a organizar tu trabajo." : "Ingresa a tu espacio de trabajo documental."}</p>
        <form onSubmit={submit} className="auth-form">
          {mode === "register" && <>
            <label>Tu nombre<input required minLength="2" value={form.name} onChange={e => update("name", e.target.value)} placeholder="Ej. María Pérez"/></label>
            <label>Nombre del despacho o equipo<input required minLength="2" value={form.organization_name} onChange={e => update("organization_name", e.target.value)} placeholder="Ej. Estudio Contable"/></label>
          </>}
          <label>Correo electrónico<input required type="email" value={form.email} onChange={e => update("email", e.target.value)} placeholder="nombre@empresa.com"/></label>
          <label>Contraseña<input required minLength="10" type="password" value={form.password} onChange={e => update("password", e.target.value)} placeholder="Mínimo 10 caracteres"/></label>
          {error && <div className="form-error">{error}</div>}
          <button className="button button-primary button-wide" disabled={busy}>{busy ? "Un momento..." : mode === "register" ? "Crear mi espacio" : "Iniciar sesión"}<ArrowRight size={16}/></button>
        </form>
        <p className="auth-switch">{mode === "register" ? "¿Ya tienes una cuenta?" : "¿Aún no tienes una cuenta?"} <button onClick={() => {setMode(mode === "register" ? "login" : "register"); setError("");}}>{mode === "register" ? "Inicia sesión" : "Crear cuenta"}</button></p>
        <div className="auth-note"><ShieldCheck size={15}/> La IA es opcional. Puedes comenzar trabajando manualmente.</div>
      </div>
    </section>
  </main>;
}

function AppShell({ user, onLogout }) {
  const [section, setSection] = useState("overview");
  const [clients, setClients] = useState([]);
  const [cases, setCases] = useState([]);
  const [selectedCase, setSelectedCase] = useState(null);
  const [files, setFiles] = useState([]);
  const [search, setSearch] = useState("");
  const [showClientForm, setShowClientForm] = useState(false);
  const [showCaseForm, setShowCaseForm] = useState(false);
  const [clientForm, setClientForm] = useState({ name: "", email: "", phone: "", tax_id: "" });
  const [caseForm, setCaseForm] = useState({ client_id: "", title: "", description: "" });
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    try {
      const [clientRows, caseRows] = await Promise.all([api("/clients"), api("/cases")]);
      setClients(clientRows); setCases(caseRows);
    } catch (err) { setError(err.message); }
  }
  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    if (!selectedCase) { setFiles([]); return; }
    api(`/cases/${selectedCase.id}/files`).then(setFiles).catch(err => setError(err.message));
  }, [selectedCase]);
  useEffect(() => {
    if (!notice && !error) return;
    const timer = setTimeout(() => { setNotice(""); setError(""); }, 4200);
    return () => clearTimeout(timer);
  }, [notice, error]);

  const filteredClients = useMemo(() => clients.filter(c => c.name.toLowerCase().includes(search.toLowerCase()) || (c.tax_id || "").toLowerCase().includes(search.toLowerCase())), [clients, search]);
  const openCases = cases.filter(c => c.status === "open").length;

  async function createClient(event) {
    event.preventDefault(); setBusy(true);
    try {
      await api("/clients", { method: "POST", body: JSON.stringify({ ...clientForm, email: clientForm.email || null, phone: clientForm.phone || null, tax_id: clientForm.tax_id || null }) });
      setClientForm({ name: "", email: "", phone: "", tax_id: "" }); setShowClientForm(false);
      await refresh(); setNotice("Cliente creado correctamente.");
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  async function createCase(event) {
    event.preventDefault(); setBusy(true);
    try {
      await api("/cases", { method: "POST", body: JSON.stringify({ ...caseForm, client_id: Number(caseForm.client_id) }) });
      setCaseForm({ client_id: "", title: "", description: "" }); setShowCaseForm(false);
      await refresh(); setSection("cases"); setNotice("Expediente creado correctamente.");
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  async function handleUpload(event) {
    const file = event.target.files?.[0];
    if (!file || !selectedCase) return;
    try {
      await upload(`/cases/${selectedCase.id}/files`, file);
      setFiles(await api(`/cases/${selectedCase.id}/files`));
      setNotice("Archivo incorporado al expediente.");
    } catch (err) { setError(err.message); }
    event.target.value = "";
  }

  return <div className="app-layout">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark"><Files size={19}/></span><span>docuflow</span></div>
      <div className="workspace-switch"><span className="workspace-avatar">{initials(user.organization || "DF")}</span><span className="workspace-name"><b>{user.organization || "Mi espacio"}</b><small>Espacio de trabajo</small></span><ChevronDown size={15}/></div>
      <span className="nav-label">ESPACIO DE TRABAJO</span>
      <nav className="side-nav">
        <button className={section === "overview" ? "active" : ""} onClick={() => {setSection("overview"); setSelectedCase(null);}}><LayoutDashboard size={17}/>Resumen</button>
        <button className={section === "clients" ? "active" : ""} onClick={() => {setSection("clients"); setSelectedCase(null);}}><Users size={17}/>Clientes<span className="nav-count">{clients.length}</span></button>
        <button className={section === "cases" ? "active" : ""} onClick={() => {setSection("cases"); setSelectedCase(null);}}><FolderOpen size={17}/>Expedientes<span className="nav-count">{cases.length}</span></button>
        <button className={section === "templates" ? "active" : ""} onClick={() => {setSection("templates"); setSelectedCase(null);}}><Files size={17}/>Plantillas</button>
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card"><div className="help-icon"><CircleHelp size={17}/></div><b>¿Necesitas ayuda?</b><p>Estamos construyendo una forma más sencilla de trabajar con documentos.</p></div>
        <button className="profile-row" onClick={onLogout}><span className="profile-avatar">{initials(user.name)}</span><span className="profile-info"><b>{user.name}</b><small>{user.email}</small></span><LogOut size={16}/></button>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div className="breadcrumbs"><span>DocuFlow</span><span>/</span><b>{section === "overview" ? "Resumen" : section === "clients" ? "Clientes" : section === "templates" ? "Plantillas" : "Expedientes"}</b></div>
        <div className="top-actions"><span className="status-pill"><i/> Sistema operativo</span><button className="icon-button" aria-label="Notificaciones"><Bell size={18}/></button><span className="top-avatar">{initials(user.name)}</span></div>
      </header>

      <div className="content-area">
        {notice && <div className="toast success"><Check size={16}/>{notice}<button onClick={() => setNotice("")}><X size={15}/></button></div>}
        {error && <div className="toast danger">{error}<button onClick={() => setError("")}><X size={15}/></button></div>}
        {selectedCase ? <section>
          <button className="back-link" onClick={() => setSelectedCase(null)}>← Volver a expedientes</button>
          <div className="page-heading"><div><span className="eyebrow">EXPEDIENTE · {selectedCase.client_name}</span><h1>{selectedCase.title}</h1><p>Archivos y documentación asociados a este proceso.</p></div><label className="button button-primary upload-button"><UploadCloud size={16}/> Incorporar archivo<input type="file" accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png,.txt" onChange={handleUpload}/></label></div>
          <div className="section-card">
            <div className="card-heading"><div><h3>Documentos del expediente</h3><p>Los archivos originales se guardan en el almacenamiento local del servidor.</p></div><span className="subtle-count">{files.length} archivos</span></div>
            {files.length ? <div className="file-list">{files.map(file => <div className="file-row" key={file.id}><span className="file-icon"><Files size={18}/></span><span className="file-meta"><b>{file.name}</b><small>{(file.size / 1024).toFixed(1)} KB · {new Date(file.created_at).toLocaleDateString()}</small></span><button className="icon-button" onClick={() => download(`/files/${file.id}/download`, file.name).catch(err => setError(err.message))} aria-label="Descargar archivo"><ArrowDownToLine size={17}/></button></div>)}</div> : <div className="empty-state"><div className="empty-icon"><UploadCloud size={24}/></div><b>Aún no hay documentos</b><p>Incorpora un archivo para comenzar a reunir la información de este expediente.</p><label className="button button-secondary upload-button">Seleccionar archivo<input type="file" accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png,.txt" onChange={handleUpload}/></label></div>}
          </div>
        </section> : section === "templates" ? <PlantillasPage /> : section === "overview" ? <section>
          <div className="welcome-row"><div><span className="eyebrow">TU ESPACIO DE TRABAJO</span><h1>Hola, {user.name.split(" ")[0]} <span className="wave">✳</span></h1><p>Esto es lo que está pasando en tu espacio hoy.</p></div><button className="button button-primary" onClick={() => setShowCaseForm(true)}><Plus size={17}/> Nuevo expediente</button></div>
          <div className="metric-grid">
            <div className="metric-card"><div className="metric-top"><span>Clientes registrados</span><span className="metric-icon violet"><Users size={18}/></span></div><strong>{clients.length}</strong><small>En tu espacio de trabajo</small></div>
            <div className="metric-card"><div className="metric-top"><span>Expedientes totales</span><span className="metric-icon blue"><FolderOpen size={18}/></span></div><strong>{cases.length}</strong><small>Procesos documentales</small></div>
            <div className="metric-card"><div className="metric-top"><span>En curso</span><span className="metric-icon amber"><Activity size={18}/></span></div><strong>{openCases}</strong><small>Expedientes abiertos</small></div>
          </div>
          <div className="dashboard-grid">
            <div className="section-card recent-card"><div className="card-heading"><div><h3>Expedientes recientes</h3><p>Continúa donde lo dejaste.</p></div><button className="text-button" onClick={() => setSection("cases")}>Ver todos <ArrowRight size={14}/></button></div>
              {cases.length ? <div className="case-list">{cases.slice(0,5).map(item => <button className="case-row" key={item.id} onClick={() => setSelectedCase(item)}><span className="case-symbol"><BriefcaseBusiness size={18}/></span><span className="case-info"><b>{item.title}</b><small>{item.client_name}</small></span><span className="case-date"><Clock3 size={13}/>{new Date(item.created_at).toLocaleDateString()}</span><ArrowRight size={15}/></button>)}</div> : <div className="empty-inline"><FolderOpen size={22}/><span><b>Tu espacio está listo.</b><small>Crea un expediente para comenzar.</small></span><button onClick={() => setShowCaseForm(true)}>Crear</button></div>}
            </div>
            <div className="section-card quick-card"><div className="quick-art"><div className="art-sheet"><span/><span/><span/><i/></div><Sparkles size={20}/></div><span className="eyebrow">UN PRIMER PASO</span><h3>Todo empieza con un expediente.</h3><p>Reúne documentos y organiza la información de cada proceso en un mismo lugar.</p><button className="button button-secondary button-wide" onClick={() => setShowCaseForm(true)}>Crear expediente <ArrowRight size={15}/></button></div>
          </div>
        </section> : section === "clients" ? <section>
          <div className="page-heading"><div><span className="eyebrow">DIRECTORIO</span><h1>Clientes</h1><p>Administra las personas y empresas con las que trabaja tu equipo.</p></div><button className="button button-primary" onClick={() => setShowClientForm(true)}><Plus size={17}/> Nuevo cliente</button></div>
          <div className="toolbar"><div className="search-box"><Search size={16}/><input placeholder="Buscar por nombre o identificación..." value={search} onChange={e => setSearch(e.target.value)}/></div><span>{filteredClients.length} clientes</span></div>
          <div className="section-card table-card">{filteredClients.length ? <table><thead><tr><th>CLIENTE</th><th>IDENTIFICACIÓN</th><th>CONTACTO</th><th>EXPEDIENTES</th></tr></thead><tbody>{filteredClients.map(client => <tr key={client.id}><td><div className="table-person"><span className="client-avatar">{initials(client.name)}</span><b>{client.name}</b></div></td><td>{client.tax_id || "—"}</td><td>{client.email || client.phone || "—"}</td><td><span className="subtle-count">{cases.filter(c => c.client_id === client.id).length}</span></td></tr>)}</tbody></table> : <div className="empty-state"><div className="empty-icon"><Users size={23}/></div><b>{search ? "No encontramos coincidencias" : "Aún no tienes clientes"}</b><p>{search ? "Prueba con otro nombre o identificación." : "Registra tu primer cliente para organizar sus expedientes."}</p>{!search && <button className="button button-primary" onClick={() => setShowClientForm(true)}><Plus size={16}/> Crear primer cliente</button>}</div>}</div>
        </section> : <section>
          <div className="page-heading"><div><span className="eyebrow">TRABAJO DOCUMENTAL</span><h1>Expedientes</h1><p>Cada expediente reúne los documentos de un proceso concreto.</p></div><button className="button button-primary" onClick={() => setShowCaseForm(true)}><Plus size={17}/> Nuevo expediente</button></div>
          <div className="section-card">{cases.length ? <div className="case-list full-case-list">{cases.map(item => <button className="case-row" key={item.id} onClick={() => setSelectedCase(item)}><span className="case-symbol"><BriefcaseBusiness size={18}/></span><span className="case-info"><b>{item.title}</b><small>{item.client_name}</small></span><span className={`state-tag ${item.status}`}>{item.status === "open" ? "En curso" : item.status}</span><span className="case-date">{new Date(item.created_at).toLocaleDateString()}</span><ArrowRight size={15}/></button>)}</div> : <div className="empty-state"><div className="empty-icon"><FolderOpen size={23}/></div><b>No hay expedientes todavía</b><p>Cuando crees un expediente aparecerá aquí.</p><button className="button button-primary" onClick={() => setShowCaseForm(true)}><Plus size={16}/> Crear expediente</button></div>}</div>
        </section>}
      </div>
    </main>

    {(showClientForm || showCaseForm) && <div className="modal-backdrop" onMouseDown={e => {if(e.target === e.currentTarget){setShowClientForm(false);setShowCaseForm(false);}}}><div className="modal-card"><div className="modal-heading"><div><span className="eyebrow">{showClientForm ? "DIRECTORIO" : "TRABAJO DOCUMENTAL"}</span><h2>{showClientForm ? "Nuevo cliente" : "Nuevo expediente"}</h2></div><button className="icon-button" onClick={() => {setShowClientForm(false);setShowCaseForm(false);}}><X size={18}/></button></div>
      {showClientForm ? <form className="modal-form" onSubmit={createClient}><label>Nombre o razón social<input required minLength="2" value={clientForm.name} onChange={e => setClientForm({...clientForm,name:e.target.value})} placeholder="Nombre del cliente"/></label><div className="form-two"><label>Identificación<input value={clientForm.tax_id} onChange={e => setClientForm({...clientForm,tax_id:e.target.value})} placeholder="RIF / ID"/></label><label>Teléfono<input value={clientForm.phone} onChange={e => setClientForm({...clientForm,phone:e.target.value})} placeholder="+00 000 000"/></label></div><label>Correo electrónico<input type="email" value={clientForm.email} onChange={e => setClientForm({...clientForm,email:e.target.value})} placeholder="correo@ejemplo.com"/></label><div className="modal-actions"><button type="button" className="button button-ghost" onClick={() => setShowClientForm(false)}>Cancelar</button><button className="button button-primary" disabled={busy}>{busy ? "Guardando..." : "Guardar cliente"}</button></div></form> : <form className="modal-form" onSubmit={createCase}><label>Cliente<select required value={caseForm.client_id} onChange={e => setCaseForm({...caseForm,client_id:e.target.value})}><option value="">Selecciona un cliente</option>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Nombre del expediente<input required minLength="2" value={caseForm.title} onChange={e => setCaseForm({...caseForm,title:e.target.value})} placeholder="Ej. Declaración anual 2026"/></label><label>Descripción <span className="optional">Opcional</span><textarea rows="3" value={caseForm.description} onChange={e => setCaseForm({...caseForm,description:e.target.value})} placeholder="Añade un contexto breve..."/></label>{!clients.length && <div className="form-hint">Primero debes registrar al menos un cliente.</div>}<div className="modal-actions"><button type="button" className="button button-ghost" onClick={() => setShowCaseForm(false)}>Cancelar</button><button className="button button-primary" disabled={busy || !clients.length}>{busy ? "Guardando..." : "Crear expediente"}</button></div></form>}
    </div></div>}
  </div>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(getToken()));
  useEffect(() => {
    if (!getToken()) return;
    api("/auth/me").then(setUser).catch(() => setToken(null)).finally(() => setChecking(false));
  }, []);
  if (checking) return <div className="loading-screen"><span className="loader-mark"><Files size={21}/></span><span>Preparando tu espacio...</span></div>;
  if (!user) return <AuthScreen onAuth={setUser}/>;
  return <AppShell user={user} onLogout={() => {setToken(null);setUser(null);}}/>;
}
