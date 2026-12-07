import { FileText, Download, Printer, RefreshCw } from 'lucide-react';
import { exportReportCSV, printOrExportPDFReport } from '../../utils/reportExport.js';

export default function ReportPageLayout({
  title,
  subtitle,
  icon: Icon,
  filters,
  filterSummary = '',
  summaryCards = [],
  columns = [],
  rows = [],
  loading = false,
  onGenerate,
  csvFilename = 'report',
  emptyMessage = 'No records found. Adjust filters and click Generate Report.',
}) {
  const handleCSV = () => {
    exportReportCSV({
      filename: csvFilename,
      headers: columns.map(c => c.label),
      rows: rows.map(r => columns.map(c => (c.exportValue ? c.exportValue(r) : (r[c.key] ?? '')))),
    });
  };

  const handlePrint = () => {
    printOrExportPDFReport({
      title,
      subtitle,
      filterSummary,
      summaryCards,
      columns,
      rows,
      mode: 'print',
    });
  };

  const handleExportPDF = () => {
    printOrExportPDFReport({
      title,
      subtitle,
      filterSummary,
      summaryCards,
      columns,
      rows,
      mode: 'pdf',
    });
  };

  return (
    <div style={{ width: '100%' }}>
      {/* Page Header */}
      <div className="page-header" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {Icon && <Icon size={20} color="var(--brand)" />} {title}
          </h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {onGenerate && (
            <button type="button" className="btn btn-primary btn-sm" onClick={onGenerate} disabled={loading}>
              <RefreshCw size={13} className={loading ? 'spin' : ''} /> {loading ? 'Generating...' : 'Generate Report'}
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportPDF} disabled={rows.length === 0}>
            <FileText size={13} /> Export PDF
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handlePrint} disabled={rows.length === 0}>
            <Printer size={13} /> Print
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleCSV} disabled={rows.length === 0}>
            <Download size={13} /> Export CSV
          </button>
        </div>
      </div>

      {/* Wide Filter Bar */}
      {filters && (
        <div className="card" style={{ padding: '14px 16px', marginBottom: 16 }}>
          {filters}
        </div>
      )}

      {/* Summary KPI Cards */}
      {summaryCards.length > 0 && (
        <div className="kpi-grid" style={{ marginBottom: 16 }}>
          {summaryCards.map((c) => (
            <div className="kpi-card" key={c.label} style={{ '--kpi-accent': c.color || 'var(--brand)' }}>
              <div className="kpi-label">{c.label}</div>
              <div className="kpi-value" style={{ color: c.color || 'var(--text-primary)' }}>{c.value}</div>
              {c.sub && <div className="kpi-sub">{c.sub}</div>}
            </div>
          ))}
        </div>
      )}

      {/* Full-Width Report Table */}
      <div className="card" style={{ width: '100%' }}>
        <div className="card-header">
          <div className="card-title">{title} ({rows.length} records)</div>
        </div>
        {loading ? (
          <div className="loading-spinner"><div className="spinner" /> Generating Report...</div>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c.label}>{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={row.id ?? i}>
                    {columns.map((c) => (
                      <td key={c.label} className={c.dim ? 'dim' : ''}>
                        {c.render ? c.render(row) : (row[c.key] ?? '—')}
                      </td>
                    ))}
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={columns.length} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                      {emptyMessage}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

