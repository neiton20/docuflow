/**
 * Client-side DOCX text replacement.
 * Replaces exact placeholder strings in word/document.xml (and headers/footers)
 * while leaving the rest of the package intact so styles and structure survive.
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
  const map = {
    "&": "&" + "amp;",
    "<": "&" + "lt;",
    ">": "&" + "gt;",
    '"': "&" + "quot;",
    "'": "&" + "apos;",
  };
  return String(value).replace(/[&<>"']/g, function (ch) {
    return map[ch];
  });
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function replaceInXml(xml, search, replacement) {
  if (!search) return { xml: xml, count: 0 };
  const safeSearch = escapeXml(search);
  const safeReplacement = escapeXml(replacement);
  let count = 0;
  let result = xml;

  const fullNode = new RegExp(
    "(<w:t(?:\\s[^>]*)?>)\\s*" + escapeRegExp(safeSearch) + "\\s*(</w:t>)",
    "g"
  );
  result = result.replace(fullNode, function (_match, open, close) {
    count += 1;
    const needsSpace =
      replacement.startsWith(" ") || replacement.endsWith(" ");
    const spaceAttr = needsSpace ? " xml:space=\"preserve\"" : "";
    const openTag = open.indexOf("xml:space") !== -1
      ? open
      : open.replace(/>$/, spaceAttr + ">");
    return openTag + safeReplacement + close;
  });

  if (count > 0) return { xml: result, count: count };

  const partial = new RegExp(
    "(<w:t(?:\\s[^>]*)?>)([^<]*?)" +
      escapeRegExp(safeSearch) +
      "([^<]*?)(</w:t>)",
    "g"
  );
  result = result.replace(partial, function (_match, open, before, after, close) {
    count += 1;
    const text = before + safeReplacement + after;
    const needsSpace = text.startsWith(" ") || text.endsWith(" ");
    const openTag =
      needsSpace && open.indexOf("xml:space") === -1
        ? open.replace(/>$/, " xml:space=\"preserve\">")
        : open;
    return openTag + text + close;
  });

  return { xml: result, count: count };
}

export async function fillDocx(buffer, replacements) {
  const zip = await JSZip.loadAsync(buffer);
  const unique = [];
  const seen = new Set();
  for (let i = 0; i < replacements.length; i += 1) {
    const item = replacements[i];
    const key = item.selectedText;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }

  for (let p = 0; p < XML_PARTS.length; p += 1) {
    const part = XML_PARTS[p];
    const file = zip.file(part);
    if (!file) continue;
    let xml = await file.async("string");
    for (let i = 0; i < unique.length; i += 1) {
      const item = unique[i];
      const next = replaceInXml(
        xml,
        item.selectedText,
        item.value == null ? "" : item.value
      );
      xml = next.xml;
    }
    zip.file(part, xml);
  }

  return zip.generateAsync({
    type: "blob",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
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
