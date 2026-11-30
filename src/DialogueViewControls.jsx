import React, { useState, useRef, useEffect } from 'react';
import { ArrowUpDown, LayoutGrid, List, ChevronDown } from 'lucide-react';

export const SORT_FIELDS = {
  NAME: 'name',
  CREATED: 'created',
  UPDATED: 'updated',
};

export const VIEW_MODES = {
  ICONS: 'icons',
  LIST: 'list',
};

const SORT_OPTIONS = [
  { id: SORT_FIELDS.NAME, label: 'Имени' },
  { id: SORT_FIELDS.CREATED, label: 'Дате создания' },
  { id: SORT_FIELDS.UPDATED, label: 'Дате обновления' },
];

export function DialogueViewControls({
  sortField,
  sortOrder,
  onSelectSort,
  viewMode,
  onSelectViewMode,
}) {
  const [openDropdown, setOpenDropdown] = useState(null); // 'sort' | 'view' | null
  const containerRef = useRef(null);

  useEffect(() => {
    if (!openDropdown) return undefined;
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpenDropdown(null);
      }
    };
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, [openDropdown]);

  const activeSortLabel = SORT_OPTIONS.find((opt) => opt.id === sortField)?.label || 'Имени';
  const orderArrow = sortOrder === 'asc' ? '↑' : '↓';

  return (
    <div ref={containerRef} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      {/* Вкладка: Сортировать по */}
      <div style={{ position: 'relative' }}>
        <button
          type="button"
          className="btn"
          style={{ padding: '6px 10px', fontSize: '12px' }}
          onClick={() => setOpenDropdown((prev) => (prev === 'sort' ? null : 'sort'))}
        >
          <ArrowUpDown size={13} color="#fbbf24" />
          <span>
            Сортировать по: {activeSortLabel} {orderArrow}
          </span>
          <ChevronDown size={13} />
        </button>

        {openDropdown === 'sort' && (
          <div
            style={{
              position: 'absolute',
              top: 'calc(100% + 4px)',
              right: 0,
              width: '215px',
              backgroundColor: '#1e222b',
              border: '1px solid #3e4c59',
              borderRadius: '8px',
              boxShadow: '0 10px 24px rgba(0, 0, 0, 0.7)',
              padding: '4px',
              display: 'flex',
              flexDirection: 'column',
              gap: '2px',
              zIndex: 120,
            }}
          >
            {SORT_OPTIONS.map((opt) => {
              const isActive = sortField === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className="context-menu-item"
                  onClick={() => {
                    onSelectSort(opt.id);
                    setOpenDropdown(null);
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        width: '7px',
                        height: '7px',
                        borderRadius: '50%',
                        backgroundColor: isActive ? '#fbbf24' : 'transparent',
                        border: isActive ? 'none' : '1px solid #52606d',
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ color: isActive ? '#fbbf24' : '#e4e7eb' }}>{opt.label}</span>
                  </span>
                  {isActive && (
                    <span style={{ fontSize: '11px', color: '#9aa5b1', fontFamily: 'monospace' }}>
                      {sortOrder === 'asc' ? '↑ возр.' : '↓ убыв.'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Вкладка: Вид */}
      <div style={{ position: 'relative' }}>
        <button
          type="button"
          className="btn"
          style={{ padding: '6px 10px', fontSize: '12px' }}
          onClick={() => setOpenDropdown((prev) => (prev === 'view' ? null : 'view'))}
        >
          {viewMode === VIEW_MODES.ICONS ? (
            <LayoutGrid size={13} color="#38bdf8" />
          ) : (
            <List size={13} color="#38bdf8" />
          )}
          <span>Вид: {viewMode === VIEW_MODES.ICONS ? 'Иконки' : 'Список'}</span>
          <ChevronDown size={13} />
        </button>

        {openDropdown === 'view' && (
          <div
            style={{
              position: 'absolute',
              top: 'calc(100% + 4px)',
              right: 0,
              width: '165px',
              backgroundColor: '#1e222b',
              border: '1px solid #3e4c59',
              borderRadius: '8px',
              boxShadow: '0 10px 24px rgba(0, 0, 0, 0.7)',
              padding: '4px',
              display: 'flex',
              flexDirection: 'column',
              gap: '2px',
              zIndex: 120,
            }}
          >
            <button
              type="button"
              className="context-menu-item"
              onClick={() => {
                onSelectViewMode(VIEW_MODES.ICONS);
                setOpenDropdown(null);
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    width: '7px',
                    height: '7px',
                    borderRadius: '50%',
                    backgroundColor: viewMode === VIEW_MODES.ICONS ? '#38bdf8' : 'transparent',
                    border: viewMode === VIEW_MODES.ICONS ? 'none' : '1px solid #52606d',
                  }}
                />
                <span>Иконки</span>
              </span>
            </button>

            <button
              type="button"
              className="context-menu-item"
              onClick={() => {
                onSelectViewMode(VIEW_MODES.LIST);
                setOpenDropdown(null);
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    width: '7px',
                    height: '7px',
                    borderRadius: '50%',
                    backgroundColor: viewMode === VIEW_MODES.LIST ? '#38bdf8' : 'transparent',
                    border: viewMode === VIEW_MODES.LIST ? 'none' : '1px solid #52606d',
                  }}
                />
                <span>Список</span>
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
