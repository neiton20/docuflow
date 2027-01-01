/**
 * Client-side DOCX text replacement.
 * Replaces exact placeholder strings in word/document.xml (and headers/footers)
 * while leaving the rest of the package intact so styles and structure survive.
 *
 * Limitation: text split across multiple <w:t> runs is not always replaced.
 * Works reliably when the selected fragment lives in a single text node or
 * consecutive simple runs of the same paragraph.
 */

import JSZip from "jszip";

const XML_PARTS = [
  "word/document.xml",
  "word/header1.xml",
  "word/header2.xml",
  "word/header3.xml",
  "word/footer1.xml",
  "word/footer2.xml",
  "word/footer3.xml",
];

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, """)
    .replace(/'/g, "'");
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function replaceInXml(xml, search, replacement) {
  if (!search) return { xml, count: 0 };
  const safeSearch = escapeXml(search);
  const safeReplacement = escapeXml(replacement);
  let count = 0;
  let result = xml;

  const fullNode = new RegExp(
    `(<w:t(?:\\s[^>]*)?>)\\s*${escapeRegExp(safeSearch)}\\s*(</w:t>)`,
    "g"
  );
  result = result.replace(fullNode, (_, open, close) => {
    count += 1;
    const space =
      replacement.startsWith(" ") || replacement.endsWith(" ")
        ? ' xml:space="preserve"'
        : "";
    const openTag = open.includes("xml:space")
      ? open
      : open.replace(/>$/, `${space}>`);
    return `${openTag}${safeReplacement}${close}`;
  });

  if (count > 0) return { xml: result, count };

  const partial = new RegExp(
    `(<w:t(?:\\s[^>]*)?>)([^<]*?)${escapeRegExp(safeSearch)}([^<]*?)(</w:t>)`,
    "g"
  );
  result = result.replace(partial, (match, open, before, after, close) => {
    count += 1;
    const text = before + safeReplacement + after;
    const needsSpace = text.startsWith(" ") || text.endsWith(" ");
    const openTag =
      needsSpace && !open.includes("xml:space")
        ? open.replace(/>$/, ' xml:space="preserve">')
        : open;
    return `${openTag}${text}${close}`;
  });

  return { xml: result, count };
}

export async function fillDocx(buffer, replacements) {
  const zip = await JSZip.loadAsync(buffer);
  const unique = [];
  const seen = new Set();
  for (const item of replacements) {
    const key = item.selectedText;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }

  for (const part of XML_PARTS) {
    const file = zip.file(part);
    if (!file) continue;
    let xml = await file.async("string");
    for (const { selectedText, value } of unique) {
      const { xml: next } = replaceInXml(xml, selectedText, value ?? "");
      xml = next;
    }
    zip.file(part, xml);
  }

  return zip.generateAsync({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename || "documento.docx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
