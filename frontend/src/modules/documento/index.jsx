import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { savePack } from "../shared/storage";
import {
  colorForField,
  collectMappings,
  applyMappingsToDom,
  wrapRangeWithMark,
  unwrapMark,
  renderBuffer,
} from "./helpers";
import ImportScreen from "./components/ImportScreen";
import DocTabs from "./components/DocTabs";
import EditorBar from "./components/EditorBar";
import FieldPicker from "./components/FieldPicker";

export default function DocumentoModule({ types, fields, active, onPageInfo, onPackSaved }) {
  const multiInputRef = useRef(null);
  const stageRef = useRef(null);
  const scrollerRef = useRef(null);

  const [docs, setDocs] = useState([]);
  const [activeDocId, setActiveDocId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [ready, setReady] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [importTypeId, setImportTypeId] = useState("");
  const [typePage, setTypePage] = useState(0);
  const [typeSearch, setTypeSearch] = useState("");
  const [showTypeSearch, setShowTypeSearch] = useState(false);
  const [picker, setPicker] = useState(null);
  const [packName, setPackName] = useState("");
  const [saving, setSaving] = useState(false);

  const activeDoc = docs.find((d) => d.id === activeDocId);
  const openTypeId = activeDoc?.typeId || importTypeId;
  const openType = types.find((t) => t.id === openTypeId);
  const typeFields = fields.filter((f) => f.documentTypeId === openTypeId);

  useEffect(() => {
    if (onPageInfo) onPageInfo(ready && active ? { page, pageCount } : null);
  }, [ready, active, page, pageCount, onPageInfo]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!ready || !scroller) return undefined;
    const onScroll = () => {
      const pages = [...scroller.querySelectorAll("section.docx")];
      if (!pages.length) return;
      const marker = scroller.getBoundingClientRect().top + 120;
      let current = 1;
      pages.forEach((sheet, index) => {
        if (sheet.getBoundingClientRect().top <= marker) current = index + 1;
      });
      setPage(current);
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [ready, pageCount, active, activeDocId]);

  useEffect(() => {
    const host = stageRef.current;
    if (!ready || !host) return undefined;
    function onContextMenu(event) {
      const mark = event.target.closest?.("mark.field-mark");
      if (mark) {
        event.preventDefault();
        setPicker({
          mode: "edit",
          mark,
          x: Math.min(event.clientX, window.innerWidth - 260),
          y: Math.min(event.clientY + 4, window.innerHeight - 40),
        });
        return;
      }
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return;
      const range = sel.getRangeAt(0);
      if (!host.contains(range.commonAncestorContainer)) return;
      const selected = range.toString().trim();
      if (!selected) return;
      event.preventDefault();
      setPicker({
        mode: "assign",
        range: range.cloneRange(),
        selectedText: selected,
        x: Math.min(event.clientX, window.innerWidth - 260),
        y: Math.min(event.clientY + 4, window.innerHeight - 40),
      });
    }
    host.addEventListener("contextmenu", onContextMenu);
    return () => host.removeEventListener("contextmenu", onContextMenu);
  }, [ready, openTypeId, activeDocId]);

  useEffect(() => {
    if (!picker) return undefined;
    function onKey(e) {
      if (e.key === "Escape") setPicker(null);
    }
    function onDown(e) {
      if (!e.target.closest?.(".field-picker")) setPicker(null);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [picker]);

  async function showDoc(doc) {
    if (!doc) return;
    flushSync(() => {
      setBusy(true);
      setError("");
      setReady(true);
      setPage(1);
      setPicker(null);
      setActiveDocId(doc.id);
    });
    await new Promise((r) => requestAnimationFrame(r));
    const host = stageRef.current;
    if (!host) {
      setError("No se pudo preparar el visor del documento.");
      setBusy(false);
      return;
    }
    try {
      await renderBuffer(host, doc.buffer, setPageCount);
      if (doc.mappings?.length) applyMappingsToDom(host, doc.mappings);
    } catch (err) {
      setError(
        err?.message ? "No se pudo abrir este Word: " + err.message : "No se pudo abrir este Word."
      );
    }
    setBusy(false);
  }

  function persistCurrentMappings() {
    if (!activeDocId || !stageRef.current) return;
    const mappings = collectMappings(stageRef.current).map((m) => {
      const field = fields.find((f) => f.id === m.fieldId);
      return {
        ...m,
        required: field ? !!field.required : false,
        dataType: field?.dataType || "Texto",
      };
    });
    setDocs((current) =>
      current.map((d) => (d.id === activeDocId ? { ...d, mappings } : d))
    );
  }

  async function addFiles(fileList) {
    const list = [...(fileList || [])].filter((f) => f.name.toLowerCase().endsWith(".docx"));
    if (!list.length) {
      setError("Solo se aceptan documentos Word .docx.");
      return;
    }
    if (!importTypeId && !docs.length) {
      setError("Elige el tipo de documento antes de importar.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    const typeId = importTypeId || docs[0]?.typeId || "";
    const next = [];
    for (const file of list) {
      next.push({
        id: crypto.randomUUID(),
        name: file.name,
        buffer: await file.arrayBuffer(),
        typeId: typeId,
        mappings: [],
      });
    }
    setDocs((current) => [...current, ...next]);
    const type = types.find((t) => t.id === typeId);
    if (!packName && type) setPackName(type.name);
    if (next[0]) await showDoc(next[0]);
    setBusy(false);
    if (next.length > 1) {
      setNotice(
        next.length + " documentos añadidos. Configura los campos de cada uno y guarda el paquete."
      );
    }
  }

  function requestMultiImport() {
    if (!importTypeId && !docs.length) {
      setError("Elige el tipo de documento antes de importar.");
      return;
    }
    setError("");
    multiInputRef.current?.click();
  }

  async function switchDoc(docId) {
    if (docId === activeDocId) return;
    persistCurrentMappings();
    const doc = docs.find((d) => d.id === docId);
    if (doc) await showDoc(doc);
  }

  function removeDoc(docId) {
    persistCurrentMappings();
    setDocs((current) => {
      const next = current.filter((d) => d.id !== docId);
      if (activeDocId === docId) {
        if (next.length) queueMicrotask(() => showDoc(next[0]));
        else {
          setReady(false);
          setActiveDocId("");
          if (stageRef.current) stageRef.current.innerHTML = "";
        }
      }
      return next;
    });
  }

  function resetAll() {
    setDocs([]);
    setActiveDocId("");
    setReady(false);
    setError("");
    setNotice("");
    setPage(1);
    setPageCount(0);
    setPicker(null);
    setPackName("");
    if (stageRef.current) stageRef.current.innerHTML = "";
  }

  function assignField(field) {
    if (!picker) return;
    if (picker.mode === "assign" && picker.range) {
      try {
        wrapRangeWithMark(picker.range, field.id, field.name);
      } catch {
        /* invalid range */
      }
      window.getSelection()?.removeAllRanges();
    } else if (picker.mode === "edit" && picker.mark) {
      picker.mark.dataset.fieldId = field.id;
      picker.mark.dataset.fieldName = field.name;
      picker.mark.title = field.name;
      const color = colorForField(field.id);
      picker.mark.style.background = color.bg;
      picker.mark.style.boxShadow = "inset 0 -2px 0 " + color.border;
    }
    setPicker(null);
    setTimeout(persistCurrentMappings, 0);
  }

  function removeMark() {
    if (picker?.mode === "edit" && picker.mark) unwrapMark(picker.mark);
    setPicker(null);
    setTimeout(persistCurrentMappings, 0);
  }

  async function handleSavePack() {
    persistCurrentMappings();
    await new Promise((r) => setTimeout(r, 0));
    const snapshot = docs.map((d) => {
      if (d.id === activeDocId && stageRef.current) {
        const live = collectMappings(stageRef.current).map((m) => {
          const field = fields.find((f) => f.id === m.fieldId);
          return {
            ...m,
            required: field ? !!field.required : false,
            dataType: field?.dataType || "Texto",
          };
        });
        return { ...d, mappings: live };
      }
      return d;
    });
    if (!snapshot.length) {
      setError("Importa al menos un documento antes de guardar.");
      return;
    }
    const totalMaps = snapshot.reduce((n, d) => n + (d.mappings?.length || 0), 0);
    if (!totalMaps) {
      setError("Asigna al menos un campo (selecciona texto y clic derecho) antes de guardar.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const buffers = {};
      snapshot.forEach((d) => {
        buffers[d.id] = d.buffer;
      });
      const type = types.find((t) => t.id === (snapshot[0].typeId || importTypeId));
      const entry = await savePack({
        name: packName || type?.name || snapshot[0].name.replace(/\.docx$/i, ""),
        typeId: type?.id || null,
        typeName: type?.name || null,
        documents: snapshot.map((d) => ({
          id: d.id,
          originalName: d.name,
          mappings: d.mappings || [],
        })),
        buffers: buffers,
      });
      setNotice(
        "Paquete \u00ab" + entry.name + "\u00bb guardado con " + entry.documentCount +
        " documento(s) y " + entry.fieldCount + " campo(s). Disponible en Escaneo y Llenado."
      );
      onPackSaved?.(entry);
    } catch (err) {
      setError(err?.message || "No se pudo guardar el paquete.");
    } finally {
      setSaving(false);
    }
  }

  const mappingCount = (doc) => {
    if (doc.id === activeDocId && stageRef.current) {
      return stageRef.current.querySelectorAll("mark.field-mark").length;
    }
    return doc.mappings?.length || 0;
  };

  return (
    <div className={"module-pane " + (active ? "active" : "")}>
      {ready && (
        <EditorBar
          activeDoc={activeDoc}
          openType={openType}
          packName={packName}
          setPackName={setPackName}
          docsCount={docs.length}
          busy={busy}
          saving={saving}
          notice={notice}
          error={error}
          onClearBanner={() => {
            setError("");
            setNotice("");
          }}
          onReset={resetAll}
          onAddDocs={requestMultiImport}
          onSave={handleSavePack}
        />
      )}

      {ready && docs.length > 0 && (
        <DocTabs
          docs={docs}
          activeDocId={activeDocId}
          mappingCount={mappingCount}
          onSwitch={switchDoc}
          onRemove={removeDoc}
          onAdd={requestMultiImport}
        />
      )}

      {!ready && (
        <ImportScreen
          types={types}
          fields={fields}
          importTypeId={importTypeId}
          setImportTypeId={(id) => {
            setImportTypeId(id);
            setError("");
          }}
          setPackName={setPackName}
          typePage={typePage}
          setTypePage={setTypePage}
          typeSearch={typeSearch}
          setTypeSearch={setTypeSearch}
          showTypeSearch={showTypeSearch}
          setShowTypeSearch={setShowTypeSearch}
          busy={busy}
          error={error}
          dragOver={dragOver}
          setDragOver={setDragOver}
          onAddFiles={addFiles}
          onRequestMulti={requestMultiImport}
        />
      )}

      <section
        ref={scrollerRef}
        className={"stage-wrap " + (ready ? "visible" : "")}
        style={ready ? undefined : { display: "none" }}
      >
        {busy && ready && <p className="status">Abriendo la plantilla…</p>}
        <div ref={stageRef} className="stage" />
      </section>

      <FieldPicker
        picker={picker}
        typeFields={typeFields}
        onAssign={assignField}
        onRemoveMark={removeMark}
        onClose={() => setPicker(null)}
      />

      <input
        ref={multiInputRef}
        type="file"
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        multiple
        hidden
        onChange={(e) => {
          const picked = [...(e.target.files || [])];
          e.target.value = "";
          if (picked.length) addFiles(picked);
        }}
      />
    </div>
  );
}
