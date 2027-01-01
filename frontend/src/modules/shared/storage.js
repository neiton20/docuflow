const TYPES_KEY = "docuflow.doctypes.v1";
const FIELDS_KEY = "docuflow.fields.v2";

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
