const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

export async function extraerCamposDesdeFotos(imagenes, campos) {
  const form = new FormData();
  imagenes.forEach((imagen) => form.append("imagenes", imagen));
  form.append(
    "campos",
    JSON.stringify(
      campos.map((campo) => ({
        fieldId: campo.fieldId,
        fieldName: campo.fieldName,
        dataType: campo.dataType,
        selectedText: campo.selectedText || "",
      }))
    )
  );

  let response;
  try {
    response = await fetch(`${API_URL}/escaneo/extraer`, { method: "POST", body: form });
  } catch {
    throw new Error("No se pudo conectar con el backend. ¿Está corriendo en el puerto 8000?");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.detail;
    throw new Error(typeof detail === "string" ? detail : "No se pudieron leer las fotos.");
  }
  return data.values && typeof data.values === "object" ? data.values : {};
}
