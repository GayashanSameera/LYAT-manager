/**
 * Real file exports. The prototype has no backend, but a browser can build a
 * file itself — so "Export" downloads an actual CSV rather than showing a toast
 * and pretending. Excel opens these directly.
 */
export function exportCsv(filename: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) return false
  const headers = Object.keys(rows[0])
  const escape = (v: unknown) => {
    const s = v == null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(',')),
  ].join('\n')

  download(`${filename}.csv`, new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }))
  return true
}

/**
 * A print-ready HTML document opened in a new window with the print dialog —
 * the browser's own "Save as PDF" is the PDF engine.
 */
export function exportPdf(title: string, bodyHtml: string) {
  const win = window.open('', '_blank', 'width=900,height=1200')
  if (!win) return false
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<style>
  @page { size: A4; margin: 16mm; }
  body { font-family: 'Barlow', -apple-system, sans-serif; color: #141822; font-size: 11pt; }
  h1 { font-family: 'Antic Didone', Georgia, serif; font-size: 20pt; margin: 0 0 4pt; }
  .sub { color: #7A7061; font-size: 10pt; margin-bottom: 16pt; }
  table { border-collapse: collapse; width: 100%; font-size: 9.5pt; margin-bottom: 14pt; }
  th { background: #FAF7EE; text-align: left; border: 1px solid #E8DCBC; padding: 5px 7px; }
  td { border: 1px solid #EDEBE4; padding: 5px 7px; }
  .right { text-align: right; }
  .brand { width: 26px; height: 26px; border-radius: 7px; background: #E6AE00; display: inline-block; }
</style></head><body>${bodyHtml}</body></html>`)
  win.document.close()
  win.focus()
  setTimeout(() => win.print(), 400)
  return true
}

function download(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Rows → an HTML table for the PDF exporter. */
export function htmlTable(headers: string[], rows: (string | number)[][], rightAlign: number[] = []) {
  return `<table><thead><tr>${headers
    .map((h) => `<th>${h}</th>`)
    .join('')}</tr></thead><tbody>${rows
    .map(
      (r) =>
        `<tr>${r
          .map((c, i) => `<td class="${rightAlign.includes(i) ? 'right' : ''}">${c}</td>`)
          .join('')}</tr>`,
    )
    .join('')}</tbody></table>`
}
