import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { TOKEN_CATEGORIES, CANVAS_CONFIG } from './constants';

function insertAtCursorInActiveElement(tokenText) {
  const el = document.activeElement;
  if (!el || (el.tagName !== 'TEXTAREA' && el.tagName !== 'INPUT')) {
    return false;
  }

  // Не вставляем в поле ввода самого кастомного токена или названия файла
  if (!el.classList.contains('nodrag')) {
    return false;
  }

  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? el.value.length;
  const nextValue = el.value.slice(0, start) + tokenText + el.value.slice(end);

  // Вызываем нативный сеттер React, чтобы он корректно обновил state карточки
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

export function TokensPanel({ tokensByCategory, onAddToken }) {
  const [activeTab, setActiveTab] = useState(TOKEN_CATEGORIES[0].id);
  const [newToken, setNewToken] = useState('');
  const [feedbackToken, setFeedbackToken] = useState(null);

  const currentTokens = tokensByCategory[activeTab] || [];

  const handleTokenAction = (token) => {
    const inserted = insertAtCursorInActiveElement(token);
    navigator.clipboard.writeText(token).catch(() => {});

    setFeedbackToken(token);
    setTimeout(() => setFeedbackToken(null), CANVAS_CONFIG.COPY_FEEDBACK_MS);

    if (!inserted) {
      // Если фокус не в ноде, токен просто скопирован в буфер
    }
  };

  const handleTokenSubmit = (e) => {
    e.preventDefault();
    const formatted = newToken.trim();
    if (formatted) {
      onAddToken(activeTab, formatted);
    }
    setNewToken('');
  };

  return (
    <div>
      <h2>Токены NWN (вставка / копия)</h2>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '4px',
          marginBottom: '10px',
        }}
      >
        {TOKEN_CATEGORIES.map((cat) => {
          const isActive = activeTab === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setActiveTab(cat.id)}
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

       <div
        className="tokens-grid"
        style={{ maxHeight: '165px', overflowY: 'auto', paddingRight: '4px' }}
      >
        {currentTokens.map((tok) => (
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

      <form className="token-input-row" onSubmit={handleTokenSubmit}>
        <input
          placeholder="<CustomToken>"
          value={newToken}
          onChange={(e) => setNewToken(e.target.value)}
        />
        <button type="submit" className="btn" style={{ padding: '4px 10px' }}>
          +
        </button>
      </form>
    </div>
  );
}
