import React from 'react';
import { BookOpen, Home, Play, RotateCcw, Trophy, X } from 'lucide-react';
import type { GameState } from '../game/types';
import { HorsePawnSvg } from './TabletopIcons';

export const RulesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-[#02040c]/80 p-4"
    role="dialog"
    aria-modal="true"
    aria-label="Luật Chơi Cờ Cá Ngựa Lật Kèo"
  >
    <div className="cosmos-panel animate-pop-in w-full max-w-2xl max-h-[88dvh] overflow-y-auto rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-5 h-5 text-[#7dd3fc]" />
          <h2 className="font-display text-2xl font-extrabold text-[#f1f5ff]">
            Luật Cờ Cá Ngựa Lật Kèo (15 Giây)
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng luật chơi"
          className="w-9 h-9 rounded-full bg-[#121c3c] hover:bg-[#1b2a58] flex items-center justify-center text-[#d6e3ff] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-[#0c132d] border border-white/10 p-3.5 space-y-1.5">
          <h3 className="font-display font-bold text-[#7dd3fc]">1. Chạm Ngựa 3D & Tách/Gộp 2 Viên</h3>
          <p className="text-[#c8d6f4] leading-relaxed">
            Ra <strong>1, 6 hoặc Đôi</strong> để xuất ngựa! Nhập 2 mặt xúc xắc thật rồi <strong>chạm trực tiếp ngựa 3D</strong> hoặc <strong>ô đích phát sáng</strong> trên bàn để gộp tổng phi dài hoặc tách 2 viên cho 2 ngựa cùng chạy.
          </p>
        </div>

        <div className="rounded-xl bg-[#0c132d] border border-white/10 p-3.5 space-y-1.5">
          <h3 className="font-display font-bold text-[#f5d07a]">2. Đôi, Tổng 7 & Thẻ Bẻ ±1</h3>
          <p className="text-[#c8d6f4] leading-relaxed">
            <strong>Đôi</strong> được thêm 1 lượt (nhưng <strong>3 Đôi liên tiếp</strong> làm ngựa dẫn đầu bay về chuồng!). <strong>Tổng 7</strong> đổi <em>Luật Trường Đua</em> toàn bàn. Dùng <strong>Thẻ Bẻ ±1</strong> chỉnh nút tạo cú đá thần sầu!
          </p>
        </div>

        <div className="rounded-xl bg-[#0c132d] border border-white/10 p-3.5 space-y-1.5">
          <h3 className="font-display font-bold text-[#fb7185]">3. Đá Ngựa, Ô An Toàn & Gài Mìn</h3>
          <p className="text-[#c8d6f4] leading-relaxed">
            Đáp trúng ngựa đối thủ là <strong>ĐÁ BAY VỀ CHUỒNG</strong> (trừ ô <strong>Sao An Toàn</strong> hoặc ngựa có <strong>Khiên Giáp</strong>). Vào ô <strong>Gài Mìn</strong> để đặt bẫy ngay trên bàn cờ 3D!
          </p>
        </div>

        <div className="rounded-xl bg-[#0c132d] border border-white/10 p-3.5 space-y-1.5">
          <h3 className="font-display font-bold text-[#c084fc]">4. Ô Đặc Biệt & Về Chuồng Đích</h3>
          <p className="text-[#c8d6f4] leading-relaxed">
            Đáp <strong>Vọt +4</strong> để bật lò xo, <strong>Tài Xỉu</strong> cược phóng +5/+10 bước, <strong>Đấu Tay Đôi</strong> hạ K.O. đối thủ và <strong>Lật Kèo</strong> rút 10 lá bài siêu lầy. Đưa hết ngựa vào bậc Đích trước là vô địch!
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="w-full min-h-[46px] rounded-xl bg-[#e9d29c] hover:bg-[#f4e0b2] text-[#080c1c] font-bold text-base cursor-pointer"
      >
        Đã hiểu — Lên ngựa ngay!
      </button>
    </div>
  </div>
);

export const PauseModal: React.FC<{
  state: GameState;
  onResume: () => void;
  onOpenRules: () => void;
  onRestart: () => void;
  onBackToTitle: () => void;
}> = ({ state, onResume, onOpenRules, onRestart, onBackToTitle }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-[#02040c]/80 p-4"
    role="dialog"
    aria-modal="true"
    aria-label="Tạm dừng trò chơi"
  >
    <div className="cosmos-panel animate-pop-in w-full max-w-md rounded-2xl p-6 space-y-5 text-center">
      <div>
        <h2 className="font-display text-3xl font-extrabold text-[#f1f5ff]">Tạm Dừng</h2>
        <p className="text-sm text-[#9db2df] mt-1 font-mono-num">
          Lượt #{state.turnNumber} · {state.horsesPerPlayer} ngựa/đội · {state.mines.length} mìn
        </p>
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={onResume}
          className="w-full min-h-[46px] rounded-xl bg-[#e9d29c] hover:bg-[#f4e0b2] text-[#080c1c] font-bold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          Tiếp Tục Cuộc Đua
        </button>
        <button
          type="button"
          onClick={onOpenRules}
          className="w-full min-h-[44px] rounded-xl bg-[#111a3b] hover:bg-[#1a2858] border border-white/10 text-[#d6e3ff] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <BookOpen className="w-4 h-4 text-[#7dd3fc]" />
          Xem Luật Chơi 15 Giây
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="w-full min-h-[44px] rounded-xl bg-[#111a3b] hover:bg-[#1a2858] border border-white/10 text-[#d6e3ff] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Đua Lại Ván Mới
        </button>
        <button
          type="button"
          onClick={onBackToTitle}
          className="w-full min-h-[44px] rounded-xl bg-transparent hover:bg-white/5 text-[#93a7d4] font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Home className="w-4 h-4" />
          Về Màn Hình Thiết Lập
        </button>
      </div>
    </div>
  </div>
);

export const VictoryModal: React.FC<{
  state: GameState;
  onPlayAgain: () => void;
  onBackToTitle: () => void;
}> = ({ state, onPlayAgain, onBackToTitle }) => {
  const ranked = [...state.players].sort((a, b) => {
    const aHome = a.horses.filter((h) => h.status === 'home').length;
    const bHome = b.horses.filter((h) => h.status === 'home').length;
    if (bHome !== aHome) return bHome - aHome;
    const aProg = a.horses.reduce((acc, h) => acc + Math.max(0, h.progress), 0);
    const bProg = b.horses.reduce((acc, h) => acc + Math.max(0, h.progress), 0);
    return bProg - aProg;
  });
  const winner = state.players.find((p) => p.id === state.winnerId) ?? ranked[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02040c]/84 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Kết quả chung cuộc"
    >
      <div className="cosmos-panel animate-pop-in w-full max-w-xl rounded-2xl border-[#f5d07a]/60 p-6 space-y-5">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#f5d07a]/15 border border-[#f5d07a]/60 text-[#f5d07a] mx-auto">
            <Trophy className="w-8 h-8" />
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#f1f5ff]">
            {winner.name} Vô Địch!
          </h2>
          <p className="text-sm text-[#9db2df] font-mono-num">
            Đưa trọn {state.horsesPerPlayer}/{state.horsesPerPlayer} ngựa về đích sau {state.turnNumber} lượt
          </p>
        </div>

        <div className="space-y-2">
          {ranked.map((p, idx) => {
            const homeCnt = p.horses.filter((h) => h.status === 'home').length;
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 border ${
                  p.id === winner.id
                    ? 'bg-[#141f46] border-[#f5d07a]/70'
                    : 'bg-[#0b1128] border-white/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-num font-extrabold text-[#f5d07a] w-5">
                    #{idx + 1}
                  </span>
                  <HorsePawnSvg color={p.color} size={28} />
                  <div className="min-w-0">
                    <div className="font-bold text-[#f1f5ff] truncate">{p.name}</div>
                    <div className="text-xs text-[#91a5d4] font-mono-num">
                      {p.stats.kicks} đá · {p.stats.doubles} đôi · {p.stats.twists} lật kèo · {p.stats.miniGamesWon} mini-game
                    </div>
                  </div>
                </div>
                <div className="font-mono-num text-lg font-extrabold text-[#f5d07a] shrink-0">
                  {homeCnt}/{state.horsesPerPlayer}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="min-h-[48px] rounded-xl bg-[#e9d29c] hover:bg-[#f4e0b2] text-[#080c1c] font-display font-extrabold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Đua Ván Mới
          </button>
          <button
            type="button"
            onClick={onBackToTitle}
            className="min-h-[48px] rounded-xl bg-[#111a3b] hover:bg-[#1a2858] border border-white/12 text-[#d6e3ff] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Đổi Số Đội
          </button>
        </div>
      </div>
    </div>
  );
};
