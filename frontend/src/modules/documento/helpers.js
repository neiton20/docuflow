import { renderAsync } from "docx-preview";

export const TYPES_PER_PAGE = 4;

export const MARK_COLORS = [
  { bg: "rgba(99, 102, 241, 0.22)", border: "rgba(99, 102, 241, 0.55)" },
  { bg: "rgba(16, 185, 129, 0.22)", border: "rgba(16, 185, 129, 0.55)" },
  { bg: "rgba(245, 158, 11, 0.25)", border: "rgba(245, 158, 11, 0.55)" },
  { bg: "rgba(236, 72, 153, 0.20)", border: "rgba(236, 72, 153, 0.50)" },
  { bg: "rgba(14, 165, 233, 0.22)", border: "rgba(14, 165, 233, 0.55)" },
  { bg: "rgba(168, 85, 247, 0.22)", border: "rgba(168, 85, 247, 0.55)" },
];

export function colorForField(fieldId) {
  let hash = 0;
  const s = String(fieldId || "");
  for (let i = 0; i < s.length; i += 1) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return MARK_COLORS[hash % MARK_COLORS.length];
}

export function repairTables(root) {
  root.querySelectorAll("table").forEach((table) => {
    const rows = [...table.rows];
    if (!rows.length) return;
    const colCount = Math.max(
      ...rows.map((row) => [...row.cells].reduce((count, cell) => count + (cell.colSpan || 1), 0))
    );
    if (colCount < 2) return;
    table.style.tableLayout = "fixed";
    table.style.width = "100%";
  });
}

export function numberPages(root) {
  const pages = [...root.querySelectorAll("section.docx")];
  pages.forEach((page, index) => {
    page.dataset.page = String(index + 1);
    let badge = page.querySelector(":scope > .page-badge");
    if (!badge) {
      badge = document.createElement("div");
      badge.className = "page-badge";
      page.appendChild(badge);
    }
    badge.textContent = `Página ${index + 1} de ${pages.length}`;
  });
  return pages.length;
}

export function wrapRangeWithMark(range, fieldId, fieldName) {
  const mark = document.createElement("mark");
  mark.className = "field-mark";
  mark.dataset.fieldId = fieldId;
  mark.dataset.fieldName = fieldName;
  mark.title = fieldName;
  const color = colorForField(fieldId);
  mark.style.background = color.bg;
  mark.style.boxShadow = `inset 0 -2px 0 ${color.border}`;
  try {
    range.surroundContents(mark);
  } catch {
    const frag = range.extractContents();
    mark.appendChild(frag);
    range.insertNode(mark);
  }
  return mark;
}

export function unwrapMark(mark) {
  const parent = mark.parentNode;
  if (!parent) return;
  while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
  parent.removeChild(mark);
  parent.normalize?.();
}

export function collectMappings(host) {
  if (!host) return [];
  return [...host.querySelectorAll("mark.field-mark")].map((mark) => ({
    fieldId: mark.dataset.fieldId,
    fieldName: mark.dataset.fieldName || mark.title || "",
    selectedText: (mark.textContent || "").trim(),
  }));
}

export function applyMappingsToDom(host, mappings) {
  mappings.forEach((m) => {
    if (!m.selectedText || !m.fieldId) return;
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const idx = node.nodeValue.indexOf(m.selectedText);
      if (idx === -1) continue;
      if (node.parentElement?.closest?.("mark.field-mark")) continue;
      try {
        const range = document.createRange();
        range.setStart(node, idx);
        range.setEnd(node, idx + m.selectedText.length);
        wrapRangeWithMark(range, m.fieldId, m.fieldName);
      } catch {
        /* ignore */
      }
      break;
    }
  });
}

export async function renderBuffer(host, buffer, setPageCount) {
  host.innerHTML = "";
  try {
    await renderAsync(buffer, host, null, {
      className: "docx",
      inWrapper: true,
      ignoreWidth: false,
      ignoreHeight: false,
      ignoreFonts: false,
      breakPages: true,
      ignoreLastRenderedPageBreak: false,
      experimental: true,
      trimXmlDeclaration: true,
      useBase64URL: true,
      renderHeaders: true,
      renderFooters: true,
      renderFootnotes: true,
      renderEndnotes: true,
    });
    repairTables(host);
    setPageCount(numberPages(host));
    return true;
  } catch (err) {
    host.innerHTML = "";
    setPageCount(0);
    throw err;
  }
}
