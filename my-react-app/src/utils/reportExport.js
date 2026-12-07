export function exportReportCSV({ filename, headers, rows }) {
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.map(esc).join(','), ...rows.map(r => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function printOrExportPDFReport({
  title,
  subtitle = '',
  filterSummary = '',
  summaryCards = [],
  columns = [],
  rows = [],
  mode = 'print', // 'print' | 'pdf'
}) {
  const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const dateTag = new Date().toISOString().split('T')[0];
  const docTitle = mode === 'pdf'
    ? `${title.replace(/[^a-zA-Z0-9]+/g, '_')}_${dateTag}`
    : `${title} - TECHAVO CCMS`;

  let printFrame = document.getElementById('report-print-pdf-frame');
  if (!printFrame) {
    printFrame = document.createElement('iframe');
    printFrame.id = 'report-print-pdf-frame';
    printFrame.style.position = 'fixed';
    printFrame.style.top = '-99999px';
    printFrame.style.left = '-99999px';
    printFrame.style.width = '0';
    printFrame.style.height = '0';
    printFrame.style.border = 'none';
    document.body.appendChild(printFrame);
  }

  const kpiHtml = summaryCards.length > 0
    ? `<div class="kpi-row">${summaryCards.map(c => `
        <div class="kpi-box">
          <div class="kpi-lbl">${c.label}</div>
          <div class="kpi-val">${c.value}</div>
        </div>`).join('')}</div>`
    : '';

  const theadHtml = `<tr>${columns.map(c => `<th>${c.label}</th>`).join('')}</tr>`;
  const tbodyHtml = rows.length > 0
    ? rows.map(r => `<tr>${columns.map(c => {
        const val = c.exportValue ? c.exportValue(r) : (r[c.key] ?? '—');
        return `<td>${val}</td>`;
      }).join('')}</tr>`).join('')
    : `<tr><td colspan="${columns.length}" style="text-align:center;padding:20px;color:#64748b;">No records found</td></tr>`;

  const doc = printFrame.contentWindow.document;
  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${docTitle}</title>
        <style>
          @page { size: A4 landscape; margin: 12mm; }
          * { box-sizing: border-box; font-family: 'Segoe UI', Arial, sans-serif; }
          body { margin: 0; padding: 0; color: #0f172a; background: #fff; }
          .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #2563eb; padding-bottom: 10px; margin-bottom: 14px; }
          .brand { font-size: 11px; font-weight: 700; color: #2563eb; text-transform: uppercase; letter-spacing: 0.06em; }
          .title { font-size: 20px; font-weight: 800; margin: 2px 0 0 0; }
          .sub { font-size: 12px; color: #475569; margin-top: 2px; }
          .meta { text-align: right; font-size: 11px; color: #475569; }
          .filters { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 7px 12px; font-size: 11.5px; color: #334155; margin-bottom: 12px; }
          .kpi-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin-bottom: 14px; }
          .kpi-box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #f8fafc; }
          .kpi-lbl { font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; }
          .kpi-val { font-size: 15px; font-weight: 800; color: #0f172a; margin-top: 2px; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
          th { background: #f1f5f9; font-weight: 700; color: #1e293b; text-transform: uppercase; font-size: 10px; }
          tr:nth-child(even) td { background: #f8fafc; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">TECHAVO CCMS · Smart Street Light Platform</div>
            <h1 class="title">${title}</h1>
            ${subtitle ? `<div class="sub">${subtitle}</div>` : ''}
          </div>
          <div class="meta">
            <div>Generated: ${timestamp} IST</div>
            <div>Total Records: ${rows.length}</div>
          </div>
        </div>
        ${filterSummary ? `<div class="filters"><strong>Filters:</strong> ${filterSummary}</div>` : ''}
        ${kpiHtml}
        <table>
          <thead>${theadHtml}</thead>
          <tbody>${tbodyHtml}</tbody>
        </table>
      </body>
    </html>
  `);
  doc.close();

  setTimeout(() => {
    printFrame.contentWindow.focus();
    printFrame.contentWindow.print();
  }, 200);
}

