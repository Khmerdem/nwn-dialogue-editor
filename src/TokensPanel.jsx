import React, { useState } from 'react';
import { Check, Search, X, ChevronDown, ChevronRight } from 'lucide-react';
import { TOKEN_CATEGORIES, CANVAS_CONFIG } from './constants';

function insertAtCursorInActiveElement(tokenText) {
  const el = document.activeElement;
  if (!el || (el.tagName !== 'TEXTAREA' && el.tagName !== 'INPUT')) {
    return false;
  }

  if (!el.classList.contains('nodrag')) {
    return false;
  }

  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? el.value.length;
  const nextValue = el.value.slice(0, start) + tokenText + el.value.slice(end);

  const prototype =
    el.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const nativeValueSetter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;

  if (nativeValueSetter) {
    nativeValueSetter.call(el, nextValue);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    const nextCursorPos = start + tokenText.length;
    el.setSelectionRange(nextCursorPos, nextCursorPos);
    return true;
  }

  return false;
}

export function TokensPanel({ tokensByCategory }) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState(TOKEN_CATEGORIES.id);
  const [searchQuery, setSearchQuery] = useState('');
  const [feedbackToken, setFeedbackToken] = useState(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleTokens = normalizedQuery
    ? Object.values(tokensByCategory)
        .flat()
        .filter((tok) => tok.toLowerCase().includes(normalizedQuery))
    : tokensByCategory[activeTab] || [];

  const handleTokenAction = (token) => {
    insertAtCursorInActiveElement(token);
    navigator.clipboard.writeText(token).catch(() => {});

    setFeedbackToken(token);
    setTimeout(() => setFeedbackToken(null), CANVAS_CONFIG.COPY_FEEDBACK_MS);
  };

  return (
    <div>
      <button
        type="button"
        className="sidebar-section-toggle"
        onClick={() => setIsCollapsed((prev) => !prev)}
        title={isCollapsed ? 'Развернуть раздел' : 'Свернуть раздел'}
      >
        <span>Токены NWN (вставка / копия)</span>
        {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
      </button>

      {!isCollapsed && (
        <>
          <div className="search-box" style={{ width: '100%', marginBottom: '10px' }}>
            <Search size={14} className="search-icon" />
            <input
              className="search-input"
              type="text"
              style={{ padding: '6px 26px 6px 30px', fontSize: '12px' }}
              placeholder="Поиск токена..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearchQuery('')}
                title="Очистить поиск"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '4px',
              marginBottom: '10px',
              opacity: normalizedQuery ? 0.5 : 1,
            }}
          >
            {TOKEN_CATEGORIES.map((cat) => {
              const isActive = !normalizedQuery && activeTab === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setSearchQuery('');
                    setActiveTab(cat.id);
                  }}
                  style={{
                    padding: '4px 7px',
                    fontSize: '11px',
                    borderRadius: '5px',
                    border: isActive ? '1px solid #fbbf24' : '1px solid #323f4b',
                    backgroundColor: isActive ? 'rgba(251, 191, 36, 0.15)' : '#1a1d24',
                    color: isActive ? '#fbbf24' : '#9aa5b1',
                    cursor: 'pointer',
                    fontWeight: isActive ? 600 : 400,
                  }}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {visibleTokens.length === 0 ? (
            <div style={{ fontSize: '11px', color: '#9aa5b1', padding: '6px 0' }}>
              По запросу «{searchQuery}» токены не найдены.
            </div>
          ) : (
            <div
              className="tokens-grid"
              style={{ maxHeight: '185px', overflowY: 'auto', paddingRight: '4px' }}
            >
              {visibleTokens.map((tok) => (
                <button
                  key={tok}
                  type="button"
                  className="token-chip"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleTokenAction(tok)}
                  title="Вставить в текст карточки (или скопировать)"
                >
                  {feedbackToken === tok ? <Check size={10} style={{ display: 'inline' }} /> : tok}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
