import React, { useState, useMemo } from 'react';
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Search, Inbox } from 'lucide-react';
import { SearchInput } from './FormControls';

export const DataTable = ({
  columns = [],
  data = [],
  loading = false,
  searchable = true,
  searchPlaceholder = 'Tabloda ara...',
  searchKeys = [], // array of object keys to search within
  defaultSortKey,
  defaultSortDir = 'asc',
  pageSizeOptions = [10, 25, 50],
  initialPageSize = 10,
  emptyTitle = 'Kayıt bulunamadı',
  emptyMessage = 'Arama kriterlerine uygun herhangi bir veri bulunmamaktadır.',
  headerActions,
  className = ''
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortKey, setSortKey] = useState(defaultSortKey || '');
  const [sortDir, setSortDir] = useState(defaultSortDir);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [currentPage, setCurrentPage] = useState(1);

  // Filtreleme
  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return data;
    const term = searchTerm.toLowerCase();

    return data.filter((item) => {
      if (searchKeys.length > 0) {
        return searchKeys.some((k) => {
          const val = item[k];
          return val != null && String(val).toLowerCase().includes(term);
        });
      }
      // Varsayılan: tüm objenin string alanlarında ara
      return Object.values(item).some((val) =>
        val != null && String(val).toLowerCase().includes(term)
      );
    });
  }, [data, searchTerm, searchKeys]);

  // Sıralama
  const sortedData = useMemo(() => {
    if (!sortKey) return filteredData;

    return [...filteredData].sort((a, b) => {
      let aVal = a[sortKey];
      let bVal = b[sortKey];

      if (aVal == null) return 1;
      if (bVal == null) return -1;

      if (typeof aVal === 'string') {
        const comp = aVal.localeCompare(bVal, 'tr');
        return sortDir === 'asc' ? comp : -comp;
      }

      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredData, sortKey, sortDir]);

  // Sayfalama
  const totalPages = Math.ceil(sortedData.length / pageSize) || 1;
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setCurrentPage(1);
  };

  return (
    <div className={`table-component ${className}`.trim()}>
      {/* Üst Filtre ve Aksiyon Çubuğu */}
      {(searchable || headerActions) && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '14px', flexWrap: 'wrap' }}>
          {searchable && (
            <div style={{ maxWidth: '320px', flex: 1, minWidth: '220px' }}>
              <SearchInput
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                onClear={() => {
                  setSearchTerm('');
                  setCurrentPage(1);
                }}
                placeholder={searchPlaceholder}
              />
            </div>
          )}
          {headerActions && <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>{headerActions}</div>}
        </div>
      )}

      {/* Tablo Konteyneri */}
      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              {columns.map((col, idx) => {
                const isSorted = sortKey === col.key;
                return (
                  <th
                    key={idx}
                    style={{
                      width: col.width,
                      textAlign: col.align || 'left',
                      cursor: col.sortable ? 'pointer' : 'default',
                      userSelect: 'none'
                    }}
                    onClick={() => col.sortable && handleSort(col.key)}
                  >
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <span>{col.title}</span>
                      {col.sortable && (
                        <span style={{ color: isSorted ? 'var(--brand)' : '#CBD5E1', display: 'flex' }}>
                          {isSorted && sortDir === 'desc' ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              // İskelet Yükleme
              Array.from({ length: 5 }).map((_, rIdx) => (
                <tr key={rIdx}>
                  {columns.map((_, cIdx) => (
                    <td key={cIdx}>
                      <div
                        style={{
                          height: '18px',
                          backgroundColor: '#E2E8F0',
                          borderRadius: '4px',
                          animation: 'pulse 1.5s infinite ease-in-out',
                          width: cIdx === 0 ? '40%' : '80%'
                        }}
                      />
                    </td>
                  ))}
                </tr>
              ))
            ) : paginatedData.length === 0 ? (
              // Boş Durum
              <tr>
                <td colSpan={columns.length} style={{ padding: '48px 16px', textAlign: 'center' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '44px', height: '44px', borderRadius: '50%', backgroundColor: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}>
                      <Inbox size={22} />
                    </div>
                    <div style={{ fontWeight: 600, color: 'var(--text-heading)', fontSize: '14px' }}>{emptyTitle}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '12.5px', maxWidth: '320px' }}>{emptyMessage}</div>
                  </div>
                </td>
              </tr>
            ) : (
              // Veri Satırları
              paginatedData.map((row, rowIdx) => (
                <tr key={rowIdx}>
                  {columns.map((col, colIdx) => (
                    <td key={colIdx} style={{ textAlign: col.align || 'left' }}>
                      {col.render ? col.render(row[col.key], row, rowIdx) : row[col.key] ?? '-'}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Sayfalama ve Özet Alt Çubuk */}
      {!loading && sortedData.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 4px', fontSize: '13px', color: 'var(--text-muted)', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>Toplam <strong>{sortedData.length}</strong> kayıttan</span>
            <span>
              <strong>{(currentPage - 1) * pageSize + 1}</strong> - <strong>{Math.min(currentPage * pageSize, sortedData.length)}</strong> arası gösteriliyor
            </span>
            <div style={{ marginLeft: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '12px' }}>Sayfa başına:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                style={{ width: '64px', height: '28px', padding: '2px 6px', fontSize: '12px' }}
              >
                {pageSizeOptions.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
          </div>

          {totalPages > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                title="Önceki Sayfa"
              >
                <ChevronLeft size={14} />
              </button>
              <span style={{ padding: '0 8px', fontWeight: 600, color: 'var(--text-heading)' }}>
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                title="Sonraki Sayfa"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
