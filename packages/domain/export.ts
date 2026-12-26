import { strToU8, zipSync } from "fflate";
type Rows = Record<string, unknown>[];
function matrix(rows: Rows) {
  const keys = Object.keys(rows[0] || {});
  return [keys, ...rows.map((r) => keys.map((k) => String(r[k] ?? "")))];
}
export function csv(rows: Rows) {
  return matrix(rows)
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            (/^\s*[=+@-]/.test(v) ? "'" : "") +
            v.replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
}
function escape(s: string) {
  return (
    s
      // oxlint-disable-next-line no-control-regex
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
  );
}
export function workbook(groups: Record<string, Rows>) {
  const ns = "http://schemas.openxmlformats.org/",
    sheet = ns + "spreadsheetml/2006/main",
    rel = ns + "officeDocument/2006/relationships";
  const xml = (v: string) =>
    strToU8('<?xml version="1.0" encoding="UTF-8"?>' + v);
  const rows = Object.entries(groups).flatMap(([title, data]) => [
    [title],
    ...matrix(data),
    [],
  ]);
  return zipSync({
    "[Content_Types].xml": xml(
      `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/report.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    ),
    "_rels/.rels": xml(
      `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    "xl/workbook.xml": xml(
      `<workbook xmlns="${sheet}" xmlns:r="${rel}"><sheets><sheet name="Fin" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": xml(
      `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/report.xml"/></Relationships>`,
    ),
    "xl/worksheets/report.xml": xml(
      `<worksheet xmlns="${sheet}"><sheetData>${rows.map((row) => "<row>" + row.map((v) => '<c t="inlineStr"><is><t>' + escape(v) + "</t></is></c>").join("") + "</row>").join("")}</sheetData></worksheet>`,
    ),
  });
}
