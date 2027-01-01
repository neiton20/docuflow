const TYPES_KEY = "docuflow.doctypes.v1";
const FIELDS_KEY = "docuflow.fields.v2";
const PACKS_META_KEY = "docuflow.packs.meta.v1";
const IDB_NAME = "docuflow.v1";
const IDB_STORE = "pack-files";

export const DEFAULT_TYPES = [
  { id: "certificacion-ingresos", name: "Certificación de ingresos", description: "Acredita los ingresos de una persona." },
  { id: "constancia-trabajo", name: "Constancia de trabajo", description: "Confirma el vínculo laboral." },
  { id: "autorizacion", name: "Autorización", description: "Autoriza una gestión o un trámite." },
];

export const FIELD_PRESETS = [
  { key: "nombre", name: "Nombre", description: "Nombre de la persona", dataType: "Texto", required: true },
  { key: "cedula", name: "Cédula", description: "Documento de identidad", dataType: "Identificación", required: true },
  { key: "fecha", name: "Fecha", description: "Fecha de emisión", dataType: "Fecha", required: true },
  { key: "direccion", name: "Dirección", description: "Dirección", dataType: "Dirección", required: false },
];

export const DATA_TYPES = ["Texto", "Identificación", "Fecha", "Dirección", "Número", "Moneda"];

export const DATA_TYPE_CLASS = {
  Texto: "badge-slate",
  Identificación: "badge-blue",
  Fecha: "badge-amber",
  Dirección: "badge-emerald",
  Número: "badge-indigo",
  Moneda: "badge-teal",
};

export function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function seedFields(types) {
  return types.flatMap((type) =>
    FIELD_PRESETS.map((preset) => ({
      id: `${type.id}-${preset.key}`,
      documentTypeId: type.id,
      name: preset.name,
      description: preset.description,
      dataType: preset.dataType || "Texto",
      required: preset.required !== false,
    }))
  );
}

export function normalizeFields(list) {
  return list.map((field) => ({
    dataType: "Texto",
    required: true,
    ...field,
  }));
}

export function loadTypes() {
  return readJson(TYPES_KEY, DEFAULT_TYPES);
}

export function loadFields() {
  const stored = readJson(FIELDS_KEY, null);
  if (stored) return normalizeFields(stored);
  return seedFields(DEFAULT_TYPES);
}

export function saveTypes(types) {
  localStorage.setItem(TYPES_KEY, JSON.stringify(types));
}

export function saveFields(fields) {
  localStorage.setItem(FIELDS_KEY, JSON.stringify(fields));
}

function openIdb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("No se pudo abrir IndexedDB"));
  });
}

async function idbPut(key, value) {
  const db = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Error al guardar en IndexedDB"));
  });
}

async function idbGet(key) {
  const db = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error("Error al leer IndexedDB"));
  });
}

async function idbDelete(key) {
  const db = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Error al borrar de IndexedDB"));
  });
}

export function loadPackMeta() {
  return readJson(PACKS_META_KEY, []);
}

function savePackMeta(list) {
  localStorage.setItem(PACKS_META_KEY, JSON.stringify(list));
}

export async function savePack({ id, name, typeId, typeName, documents, buffers }) {
  const packId = id || crypto.randomUUID();
  const metaDocs = [];

  for (const doc of documents) {
    const buf = buffers[doc.id] || buffers.get?.(doc.id);
    if (!buf) throw new Error(`Falta el archivo de «${doc.originalName}»`);
    const storageKey = `pack:${packId}:doc:${doc.id}`;
    await idbPut(storageKey, buf);
    metaDocs.push({
      id: doc.id,
      originalName: doc.originalName,
      size: buf.byteLength || buf.size || 0,
      mappings: (doc.mappings || []).map((m) => ({
        fieldId: m.fieldId,
        fieldName: m.fieldName,
        selectedText: m.selectedText,
        required: !!m.required,
        dataType: m.dataType || "Texto",
      })),
    });
  }

  const entry = {
    id: packId,
    name: (name || typeName || "Plantilla").trim().slice(0, 120),
    typeId: typeId || null,
    typeName: typeName || null,
    documentCount: metaDocs.length,
    fieldCount: metaDocs.reduce((n, d) => n + d.mappings.length, 0),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    documents: metaDocs,
  };

  const list = loadPackMeta().filter((p) => p.id !== packId);
  list.unshift(entry);
  savePackMeta(list);
  return entry;
}

export async function loadPackBuffer(packId, docId) {
  return idbGet(`pack:${packId}:doc:${docId}`);
}

export async function deletePack(packId) {
  const list = loadPackMeta();
  const pack = list.find((p) => p.id === packId);
  if (pack) {
    for (const doc of pack.documents || []) {
      await idbDelete(`pack:${packId}:doc:${doc.id}`);
    }
  }
  savePackMeta(list.filter((p) => p.id !== packId));
}

export function getPack(packId) {
  return loadPackMeta().find((p) => p.id === packId) || null;
}
