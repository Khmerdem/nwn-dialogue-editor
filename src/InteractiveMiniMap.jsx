import React, { useState, useRef, useEffect } from 'react';
import { MiniMap } from '@xyflow/react';
import { NODE_TYPES, CANVAS_CONFIG } from './constants';

const MIN_OFFSET_SCALE = 0.25;
const MAX_OFFSET_SCALE = 8;
const DEFAULT_OFFSET_SCALE = 1.5;

export function InteractiveMiniMap() {
  const [offsetScale, setOffsetScale] = useState(DEFAULT_OFFSET_SCALE);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return undefined;

    const handleWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();

      const factor = e.deltaY < 0 ? 0.8 : 1.25;
      setOffsetScale((prev) => {
        const next = Number((prev * factor).toFixed(2));
        return Math.min(MAX_OFFSET_SCALE, Math.max(MIN_OFFSET_SCALE, next));
      });
    };

    el.addEventListener('wheel', handleWheel, { passive: false, capture: true });
    return () => el.removeEventListener('wheel', handleWheel, { capture: true });
  }, []);

  return (
    <div
      ref={wrapperRef}
      style={{
        position: 'absolute',
        right: '16px',
        bottom: '16px',
        zIndex: 10,
      }}
      title="Колёсико мыши — масштаб мини-карты; зажать ЛКМ — перемещение по карте"
    >
      <MiniMap
        pannable
        zoomable={false}
        offsetScale={offsetScale}
        nodeStrokeWidth={3}
        nodeStrokeColor="#14171d"
        nodeColor={(n) => {
          if (n.type === NODE_TYPES.PLAYER) return CANVAS_CONFIG.PLAYER_MINIMAP_COLOR;
          if (n.type === NODE_TYPES.COMMENT) return CANVAS_CONFIG.COMMENT_MINIMAP_COLOR;
          if (n.type === NODE_TYPES.LINK) return CANVAS_CONFIG.LINK_MINIMAP_COLOR;
          return CANVAS_CONFIG.NPC_MINIMAP_COLOR;
        }}
        style={{
          position: 'relative',
          right: 0,
          bottom: 0,
          margin: 0,
          backgroundColor: CANVAS_CONFIG.MINIMAP_BG,
          width: 240,
          height: 180,
          borderRadius: '8px',
          border: '1px solid #3e4c59',
        }}
      />
      {offsetScale !== DEFAULT_OFFSET_SCALE && (
        <button
          type="button"
          onClick={() => setOffsetScale(DEFAULT_OFFSET_SCALE)}
          title="Сбросить масштаб мини-карты"
          style={{
            position: 'absolute',
            top: '6px',
            left: '6px',
            padding: '2px 6px',
            fontSize: '10px',
            fontFamily: 'monospace',
            backgroundColor: 'rgba(20, 23, 29, 0.85)',
            color: '#fbbf24',
            border: '1px solid #3e4c59',
            borderRadius: '4px',
            cursor: 'pointer',
            zIndex: 20,
          }}
        >
          ×{Number((DEFAULT_OFFSET_SCALE / offsetScale).toFixed(1))} ↺
        </button>
      )}
    </div>
  );
}
