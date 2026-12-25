import React from 'react';
import { Dices } from 'lucide-react';
import type { DieValue } from '../game/types';
import { DieFaceSvg } from './TabletopIcons';

const FACES: DieValue[] = [1, 2, 3, 4, 5, 6];

interface DicePadProps {
  die1: DieValue | null;
  die2: DieValue | null;
  onSelect: (slot: 1 | 2, value: DieValue) => void;
  onQuickRandom?: () => void;
  label1?: string;
  label2?: string;
  compact?: boolean;
  stacked?: boolean;
  disabled?: boolean;
}

export const DicePad: React.FC<DicePadProps> = ({
  die1,
  die2,
  onSelect,
  onQuickRandom,
  label1 = 'Viên xúc xắc 1',
  label2 = 'Viên xúc xắc 2',
  compact = false,
  stacked = false,
  disabled = false,
}) => {
  const iconSize = compact ? 28 : 32;

  return (
    <div className="space-y-2.5">
      <div className={`grid grid-cols-1 ${stacked ? '' : 'md:grid-cols-2'} gap-2.5`}>
        {/* Die 1 row */}
        <div className="rounded-xl bg-[#0b1128] border border-white/10 p-2.5">
          <div className="flex items-center justify-between mb-1.5 px-0.5">
            <span className="text-xs font-semibold text-[#a5b9e2]">{label1}</span>
            <span className="text-xs font-mono-num text-[#f5d07a] font-bold">
              {die1 ? `Mặt ${die1}` : '—'}
            </span>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {FACES.map((face) => {
              const active = die1 === face;
              return (
                <button
                  key={face}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelect(1, face)}
                  aria-label={`${label1} mặt ${face}`}
                  aria-pressed={active}
                  className={`die-face-btn flex items-center justify-center rounded-lg min-h-[40px] p-1 focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${
                    active
                      ? 'bg-[#e8f4ff] ring-2 ring-[#38bdf8] -translate-y-0.5'
                      : 'bg-[#e8edf7] hover:bg-white'
                  } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <DieFaceSvg value={face} size={iconSize} selected={active} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Die 2 row */}
        <div className="rounded-xl bg-[#0b1128] border border-white/10 p-2.5">
          <div className="flex items-center justify-between mb-1.5 px-0.5">
            <span className="text-xs font-semibold text-[#a5b9e2]">{label2}</span>
            <span className="text-xs font-mono-num text-[#f5d07a] font-bold">
              {die2 ? `Mặt ${die2}` : '—'}
            </span>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {FACES.map((face) => {
              const active = die2 === face;
              return (
                <button
                  key={face}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelect(2, face)}
                  aria-label={`${label2} mặt ${face}`}
                  aria-pressed={active}
                  className={`die-face-btn flex items-center justify-center rounded-lg min-h-[40px] p-1 focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${
                    active
                      ? 'bg-[#e8f4ff] ring-2 ring-[#38bdf8] -translate-y-0.5'
                      : 'bg-[#e8edf7] hover:bg-white'
                  } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <DieFaceSvg value={face} size={iconSize} selected={active} />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {onQuickRandom && !disabled && (
        <div className="flex items-center justify-between text-xs text-[#91a5d4] px-0.5">
          <span>Tung 2 viên thật trên bàn rồi chạm số tương ứng.</span>
          <button
            type="button"
            onClick={onQuickRandom}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#131e44] hover:bg-[#1c2b5e] border border-[#7dd3fc]/30 text-[#dbe6ff] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Dices className="w-3.5 h-3.5 text-[#7dd3fc]" />
            Tung ngẫu nhiên
          </button>
        </div>
      )}
    </div>
  );
};
