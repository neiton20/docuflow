import { api, download, upload } from "../../../api";

export const listTemplates = () => api("/templates");

export const getTemplate = (templateId) => api(`/templates/${templateId}`);

export const uploadTemplate = (file, name) =>
  upload("/templates", file, { name });

export const createField = (templateId, payload) =>
  api(`/templates/${templateId}/fields`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateField = (templateId, fieldId, payload) =>
  api(`/templates/${templateId}/fields/${fieldId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteField = (templateId, fieldId) =>
  api(`/templates/${templateId}/fields/${fieldId}`, { method: "DELETE" });

export const generateDocument = (templateId, values, outputName) =>
  api(`/templates/${templateId}/generate`, {
    method: "POST",
    body: JSON.stringify({ values, output_name: outputName }),
  });

export const downloadGeneratedDocument = (downloadUrl, filename) =>
  download(downloadUrl, filename);

export const downloadOriginalTemplate = (templateId, filename) =>
  download(`/templates/${templateId}/original`, filename);

export const listSubmissions = (templateId) =>
  api(`/templates/${templateId}/submissions`);
