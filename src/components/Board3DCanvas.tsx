import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { GameState } from '../game/types';
import type { CameraPresetId } from '../game3d/coords';
import { RoyalBoardScene, type SpatialAnchor } from '../game3d/RoyalBoardScene';

interface Board3DCanvasProps {
  state: GameState;
  cameraPreset: CameraPresetId;
  shakeNonce: number;
  onSelectHorse: (horseId: number) => void;
  onExecuteMove: (moveId: string) => void;
  onPlaceMine: (trackIndex: number) => void;
}

const TONE_CLASSES: Record<SpatialAnchor['tone'], string> = {
  cyan: 'bg-[#091126]/95 border-[#38bdf8]/75 text-[#e0f2fe] hover:bg-[#102042]',
  gold: 'bg-[#1a1408]/95 border-[#f5c96b]/85 text-[#fef3c7] hover:bg-[#2a200c]',
  rose: 'bg-[#260b14]/95 border-[#fb7185]/85 text-[#ffe4e6] hover:bg-[#3b1120]',
  teal: 'bg-[#071f22]/95 border-[#2dd4bf]/80 text-[#ccfbf1] hover:bg-[#0d3338]',
  violet: 'bg-[#170e2e]/95 border-[#c084fc]/80 text-[#f3e8ff] hover:bg-[#241647]',
};

export const Board3DCanvas: React.FC<Board3DCanvasProps> = ({
  state,
  cameraPreset,
  shakeNonce,
  onSelectHorse,
  onExecuteMove,
  onPlaceMine,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<RoyalBoardScene | null>(null);
  const [anchors, setAnchors] = useState<SpatialAnchor[]>([]);

  const callbacksRef = useRef({ onSelectHorse, onExecuteMove, onPlaceMine });
  callbacksRef.current = { onSelectHorse, onExecuteMove, onPlaceMine };

  // Mount WebGLRenderer & Cosmic 3D Scene exactly ONCE for the entire app lifetime
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = new RoyalBoardScene(el, {
      onSelectHorse: (id) => callbacksRef.current.onSelectHorse(id),
      onExecuteMove: (moveId) => callbacksRef.current.onExecuteMove(moveId),
      onPlaceMine: (idx) => callbacksRef.current.onPlaceMine(idx),
      onSpatialAnchorsChange: (next) => setAnchors(next),
    });
    sceneRef.current = controller;

    return () => {
      controller.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.syncState(state);
  }, [state]);

  useEffect(() => {
    sceneRef.current?.setCameraPreset(cameraPreset);
  }, [cameraPreset]);

  useEffect(() => {
    if (shakeNonce > 0) {
      sceneRef.current?.triggerImpactShake(0.6);
    }
  }, [shakeNonce]);

  const bindAnchorRef = useCallback((id: string) => {
    return (node: HTMLButtonElement | null) => {
      sceneRef.current?.registerAnchorElement(id, node);
    };
  }, []);

  return (
    <>
      <div
        ref={mountRef}
        data-testid="royal-3d-canvas"
        className="fixed inset-0 w-full h-full bg-[#040712] select-none"
        aria-label="Bàn Cờ Cá Ngựa 3D Vũ Trụ"
      />

      {/* Lightweight 3D-Projected Floating Spatial Move Pills (Zero 60Hz React Re-renders) */}
      {state.screen === 'playing' && anchors.length > 0 && (
        <div
          className="fixed inset-0 z-10 pointer-events-none overflow-hidden"
          aria-label="Điểm chạm trực tiếp trên bàn cờ 3D"
        >
          {anchors.map((a) => (
            <button
              key={a.id}
              ref={bindAnchorRef(a.id)}
              type="button"
              data-spatial-anchor={a.id}
              onClick={() => {
                if (a.kind === 'move' && a.moveId) {
                  onExecuteMove(a.moveId);
                } else if (a.kind === 'horse' && a.horseId !== undefined) {
                  onSelectHorse(a.horseId);
                }
              }}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                opacity: 0,
                willChange: 'transform',
              }}
              className={`min-h-[34px] px-2.5 py-1 rounded-full border text-[11px] sm:text-xs font-extrabold tracking-tight shadow-lg cursor-pointer whitespace-nowrap transition-colors inline-flex items-center gap-1 ${TONE_CLASSES[a.tone]}`}
            >
              <span>{a.label}</span>
              {a.sublabel && (
                <span className="text-[10px] font-bold opacity-85">· {a.sublabel}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </>
  );
};
