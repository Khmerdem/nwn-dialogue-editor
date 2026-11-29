import React, { useState } from 'react';
import { Search, X, Plus, Check } from 'lucide-react';

export function PatternsHubModal({
  isOpen,
  isLoading,
  hubPatterns,
  activePatterns,
  onClose,
  onAddPatternToDialogue,
}) {
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) return null;

  const query = searchQuery.trim().toLowerCase();
  const filtered = hubPatterns.filter(
    (pat) =>
      (pat.charName || '').toLowerCase().includes(query) ||
      (pat.charTag || '').toLowerCase().includes(query)
  );

  const isAlreadyAdded = (hubPat) =>
    activePatterns.some(
      (p) =>
        p.id === hubPat.id ||
        (p.charName === hubPat.charName && p.charTag === hubPat.charTag)
    );

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.72)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: '#1a1d24',
          border: '1px solid #323f4b',
          borderRadius: '10px',
          width: '440px',
          maxWidth: '92vw',
          padding: '18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ fontSize: '15px', color: '#f5f7fa', margin: 0 }}>
            Хаб паттернов персонажей ({hubPatterns.length})
          </h3>
          <button className="icon-btn" onClick={onClose} title="Закрыть">
            <X size={16} />
          </button>
        </div>

        <div className="search-box" style={{ width: '100%' }}>
          <Search size={15} className="search-icon" />
          <input
            className="search-input"
            type="text"
            placeholder="Поиск по имени или тегу НПС..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
          />
          {searchQuery && (
            <button
              className="search-clear-btn"
              onClick={() => setSearchQuery('')}
              title="Очистить поиск"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div style={{ maxHeight: '320px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {isLoading ? (
            <div style={{ fontSize: '13px', color: '#9aa5b1', padding: '12px 0' }}>
              Загрузка хаба персонажей...
            </div>
          ) : hubPatterns.length === 0 ? (
            <div style={{ fontSize: '13px', color: '#9aa5b1', padding: '12px 0' }}>
              В хабе пока пусто. Нажмите «В паттерн» на любой реплике НПС, чтобы добавить персонажа в общую базу!
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ fontSize: '13px', color: '#9aa5b1', padding: '12px 0' }}>
              По запросу «{searchQuery}» ничего не найдено.
            </div>
          ) : (
            filtered.map((pat) => {
              const added = isAlreadyAdded(pat);
              return (
                <div
                  key={pat.id}
                  className="pattern-item"
                  style={{
                    marginBottom: 0,
                    cursor: added ? 'default' : 'pointer',
                    opacity: added ? 0.65 : 1,
                  }}
                  onClick={() => {
                    if (!added) onAddPatternToDialogue(pat);
                  }}
                >
                  <div className="pattern-info">
                    <span className="pattern-name">{pat.charName || 'Без имени'}</span>
                    <span className="pattern-tag">
                      {pat.charTag || 'no_tag'} • #{pat.id}
                    </span>
                  </div>
                  {added ? (
                    <span style={{ fontSize: '11px', color: '#34d399', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Check size={13} /> В диалоге
                    </span>
                  ) : (
                    <button className="btn" style={{ padding: '4px 10px', fontSize: '12px' }}>
                      <Plus size={13} /> Добавить
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
