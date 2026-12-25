import React, { useState } from 'react';
import { BookOpen, Play, Users } from 'lucide-react';
import { CORNER_PRESETS, getCornersForPlayerCount } from '../game/board';
import type { GameConfig } from '../game/types';
import { HorsePawnSvg, TitleEmblemSvg } from './TabletopIcons';

interface TitleScreenProps {
  onStart: (config: GameConfig) => void;
  onOpenRules: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ onStart, onOpenRules }) => {
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(2);
  const [namesByCorner, setNamesByCorner] = useState<string[]>(
    CORNER_PRESETS.map((p) => p.defaultName)
  );
  const [horsesPerPlayer, setHorsesPerPlayer] = useState<2 | 3 | 4>(3);

  const activeCorners = getCornersForPlayerCount(playerCount);

  const handleStart = (e?: React.FormEvent) => {
    e?.preventDefault();
    onStart({
      playerNames: activeCorners.map((c) => namesByCorner[c]),
      horsesPerPlayer,
    });
  };

  return (
    <main className="relative z-10 min-h-dvh w-full overflow-hidden text-[#f1f5ff] flex flex-col justify-between pointer-events-none">
      {/* Subtle deep-space left scrim letting the cosmic 3D arena & starfield shine */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#040712]/94 via-[#060b1f]/65 to-transparent pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#040712]/72 via-transparent to-[#040712]/30 pointer-events-none" />

      <div className="relative z-10 flex-1 flex items-center px-5 sm:px-10 lg:px-14 py-6">
        <div className="w-full max-w-[460px] space-y-5 pointer-events-auto">
          <div className="space-y-2">
            <TitleEmblemSvg className="w-full max-w-[390px] h-auto" />
            <p className="text-sm text-[#a6b8df] max-w-sm leading-relaxed text-balance">
              2 xúc xắc ngoài đời thực · chạm trực tiếp ngựa 3D để đi · tách/gộp nút, bẻ ±1, gài mìn và 10 lá Lật Kèo.
            </p>
          </div>

          <form
            onSubmit={handleStart}
            className="rounded-2xl cosmos-panel p-4 sm:p-5 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8fa5d6] mb-1.5">
                  <Users className="w-3.5 h-3.5 text-[#7dd3fc]" />
                  <span>Số đội đua</span>
                </div>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0a1026] border border-white/8">
                  {([2, 3, 4] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setPlayerCount(cnt)}
                      aria-pressed={playerCount === cnt}
                      className={`min-h-[38px] rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        playerCount === cnt
                          ? 'bg-[#e9d29c] text-[#080c1c]'
                          : 'text-[#b7c7eb] hover:bg-[#141e42]'
                      }`}
                    >
                      {cnt} người
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8fa5d6] mb-1.5">
                  Số ngựa mỗi đội
                </div>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0a1026] border border-white/8">
                  {([2, 3, 4] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setHorsesPerPlayer(n)}
                      aria-pressed={horsesPerPlayer === n}
                      className={`min-h-[38px] rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap px-2 cursor-pointer ${
                        horsesPerPlayer === n
                          ? 'bg-[#e9d29c] text-[#080c1c]'
                          : 'text-[#b7c7eb] hover:bg-[#141e42]'
                      }`}
                    >
                      {n} ngựa
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8fa5d6] mb-1.5">
                Tên đội
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeCorners.map((cornerIdx, idx) => {
                  const preset = CORNER_PRESETS[cornerIdx];
                  return (
                    <label
                      key={cornerIdx}
                      className="flex items-center gap-2 rounded-xl bg-[#0a1026] border border-white/10 px-2.5 py-2 focus-within:border-[#7dd3fc]"
                    >
                      <HorsePawnSvg color={preset.color} size={24} />
                      <span className="sr-only">Tên đội {idx + 1}</span>
                      <input
                        type="text"
                        maxLength={14}
                        value={namesByCorner[cornerIdx]}
                        onChange={(e) => {
                          const next = [...namesByCorner];
                          next[cornerIdx] = e.target.value;
                          setNamesByCorner(next);
                        }}
                        placeholder={preset.defaultName}
                        className="w-full bg-transparent text-sm font-bold text-[#f1f5ff] placeholder:text-[#6f82ad] focus:outline-none"
                      />
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-0.5">
              <button
                type="submit"
                data-start="true"
                className="flex-1 min-h-[48px] rounded-xl bg-[#e9d29c] hover:bg-[#f4e0b2] active:translate-y-0.5 text-[#080c1c] font-display font-extrabold text-base inline-flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Vào Đường Đua
              </button>
              <button
                type="button"
                onClick={onOpenRules}
                className="min-h-[48px] px-4 rounded-xl bg-[#111a3b] hover:bg-[#1a2757] border border-white/12 text-[#d6e3ff] font-bold text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4 text-[#7dd3fc]" />
                Luật 15s
              </button>
            </div>
          </form>
        </div>
      </div>

      <footer className="relative z-10 px-5 sm:px-10 lg:px-14 pb-4 text-[11px] text-[#7c90bd]">
        Chạm trực tiếp ngựa 3D để đi · Kéo xoay bàn tự do · Enter Bắt đầu · H Ẩn thanh · C Đổi góc
      </footer>
    </main>
  );
};
