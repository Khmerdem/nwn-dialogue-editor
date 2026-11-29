import React from 'react';
import { Panel, useReactFlow } from '@xyflow/react';
import {
  MousePointer2,
  Hand,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Lock,
  Unlock,
} from 'lucide-react';

export const TOOL_MODES = {
  SELECT: 'select',
  PAN: 'pan',
};

export function CanvasToolbar({ toolMode, onChangeToolMode, isLocked, onToggleLock }) {
  const { zoomIn, zoomOut, fitView } = useReactFlow();

  return (
    <Panel position="bottom-left" style={{ margin: '16px' }}>
      <div className="canvas-toolbar">
        <button
          type="button"
          className={`canvas-tool-btn ${toolMode === TOOL_MODES.SELECT ? 'active' : ''}`}
          onClick={() => onChangeToolMode(TOOL_MODES.SELECT)}
          title="Режим выделения (Стрелочка): рамка выделения ЛКМ, обзор колесиком"
        >
          <MousePointer2 size={17} />
        </button>

        <button
          type="button"
          className={`canvas-tool-btn ${toolMode === TOOL_MODES.PAN ? 'active' : ''}`}
          onClick={() => onChangeToolMode(TOOL_MODES.PAN)}
          title="Режим руки: перемещение полотна ЛКМ"
        >
          <Hand size={17} />
        </button>

        <div className="canvas-toolbar-divider" />

        <button
          type="button"
          className="canvas-tool-btn"
          onClick={() => zoomIn()}
          title="Приблизить (+)"
        >
          <ZoomIn size={17} />
        </button>

        <button
          type="button"
          className="canvas-tool-btn"
          onClick={() => zoomOut()}
          title="Отдалить (-)"
        >
          <ZoomOut size={17} />
        </button>

        <button
          type="button"
          className="canvas-tool-btn"
          onClick={() => fitView({ duration: 300 })}
          title="Вместить весь граф в экран"
        >
          <Maximize2 size={16} />
        </button>

        <div className="canvas-toolbar-divider" />

        <button
          type="button"
          className={`canvas-tool-btn ${isLocked ? 'active' : ''}`}
          onClick={onToggleLock}
          title={isLocked ? 'Разблокировать изменение нод' : 'Заблокировать положение и связи нод'}
        >
          {isLocked ? <Lock size={16} /> : <Unlock size={16} />}
        </button>
      </div>
    </Panel>
  );
}
