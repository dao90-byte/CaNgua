import React, { useState } from 'react';
import { Check, Sparkles, Swords } from 'lucide-react';
import type {
  ActiveMiniGame,
  DieValue,
  Player,
  TaiXiuChoice,
} from '../game/types';
import { DicePad } from './DicePad';
import { DieFaceSvg, HorsePawnSvg } from './TabletopIcons';

const TWIST_ART_SRC = './src/assets/images/twist_card_art_1797662671365.jpg';

interface MiniGameModalProps {
  miniGame: ActiveMiniGame;
  currentPlayer: Player;
  players: Player[];
  onTaiXiuChoice: (choice: TaiXiuChoice) => void;
  onTaiXiuRoll: (d1: DieValue, d2: DieValue) => void;
  onDuelSelectTarget: (targetPlayerId: number) => void;
  onDuelRoll: (who: 'challenger' | 'opponent', d1: DieValue, d2: DieValue) => void;
  onTwistResolve: (diceRoll?: [DieValue, DieValue]) => void;
  onClose: () => void;
  onDiceTapSound: (val: number) => void;
}

const randomDie = (): DieValue => (Math.floor(Math.random() * 6) + 1) as DieValue;

export const MiniGameModal: React.FC<MiniGameModalProps> = ({
  miniGame,
  currentPlayer,
  players,
  onTaiXiuChoice,
  onTaiXiuRoll,
  onDuelSelectTarget,
  onDuelRoll,
  onTwistResolve,
  onClose,
  onDiceTapSound,
}) => {
  const [d1, setD1] = useState<DieValue | null>(null);
  const [d2, setD2] = useState<DieValue | null>(null);
  const [artFailed, setArtFailed] = useState(false);

  if (miniGame.kind === 'place_mine') return null;

  const handleSelect = (slot: 1 | 2, val: DieValue) => {
    onDiceTapSound(val);
    if (slot === 1) setD1(val);
    else setD2(val);
  };

  const handleQuickRoll = () => {
    const r1 = randomDie();
    const r2 = randomDie();
    onDiceTapSound(r1);
    setD1(r1);
    setD2(r2);
  };

  const resetLocalDice = () => {
    setD1(null);
    setD2(null);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#02040c]/80 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="cosmos-panel animate-pop-in w-full max-w-2xl rounded-2xl overflow-hidden">
        {/* TÀI XỈU BỨT TỐC */}
        {miniGame.kind === 'taixiu' && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl font-extrabold text-[#f1f5ff]">
                Tài Xỉu Bứt Tốc
              </h2>
              <p className="text-sm text-[#a6b8df]">
                {currentPlayer.name} chọn cửa rồi tung 2 xúc xắc thật: trúng cửa phóng +5 bước (Số 7 vọt +10 bước!), trật cửa trượt lùi 3 bước!
              </p>
            </div>

            {!miniGame.done ? (
              <>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'xiu', label: 'Xỉu (2–6)', sub: 'Phóng +5 bước' },
                      { id: 'seven', label: 'Số 7 Vàng', sub: 'Bay +10 bước!' },
                      { id: 'tai', label: 'Tài (8–12)', sub: 'Phóng +5 bước' },
                    ] as { id: TaiXiuChoice; label: string; sub: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onTaiXiuChoice(opt.id)}
                      className={`min-h-[54px] rounded-xl px-3 py-2 text-center transition-colors cursor-pointer border ${
                        miniGame.choice === opt.id
                          ? 'bg-[#e9d29c] border-[#f4e0b2] text-[#080c1c] font-extrabold'
                          : 'bg-[#0e1634] border-white/10 text-[#dbe6ff] hover:bg-[#172350]'
                      }`}
                    >
                      <div className="text-sm font-bold">{opt.label}</div>
                      <div className="text-xs opacity-80">{opt.sub}</div>
                    </button>
                  ))}
                </div>

                {miniGame.choice && (
                  <div className="space-y-3 pt-1">
                    <DicePad
                      die1={d1}
                      die2={d2}
                      onSelect={handleSelect}
                      onQuickRandom={handleQuickRoll}
                      compact
                    />
                    <button
                      type="button"
                      disabled={d1 === null || d2 === null}
                      onClick={() => {
                        if (d1 && d2) {
                          onTaiXiuRoll(d1, d2);
                          resetLocalDice();
                        }
                      }}
                      className="w-full min-h-[46px] rounded-xl font-bold text-base bg-[#e9d29c] hover:bg-[#f4e0b2] disabled:opacity-40 text-[#080c1c] transition-colors cursor-pointer"
                    >
                      Chốt kết quả Tài Xỉu {d1 && d2 ? `(${d1} + ${d2} = ${d1 + d2})` : ''}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-4 py-2 text-center">
                {miniGame.rolled && (
                  <div className="flex items-center justify-center gap-4">
                    <DieFaceSvg value={miniGame.rolled[0]} size={52} selected />
                    <span className="text-2xl font-bold text-[#7dd3fc]">+</span>
                    <DieFaceSvg value={miniGame.rolled[1]} size={52} selected />
                  </div>
                )}
                <p className="text-base sm:text-lg font-bold text-[#f5d07a]">
                  {miniGame.resultText}
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full min-h-[46px] rounded-xl font-bold text-base bg-[#e9d29c] hover:bg-[#f4e0b2] text-[#080c1c] transition-colors cursor-pointer"
                >
                  Tiếp tục cuộc đua
                </button>
              </div>
            )}
          </div>
        )}

        {/* ĐẤU TAY ĐÔI TRÊN ĐƯỜNG ĐUA */}
        {miniGame.kind === 'duel' && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-3 border-b border-white/10 pb-3">
              <Swords className="w-6 h-6 text-[#7dd3fc] shrink-0" />
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#f1f5ff]">
                  Đấu Tay Đôi · Hiệp {miniGame.round}
                </h2>
                <p className="text-sm text-[#a6b8df]">
                  Hai đội tung 2 xúc xắc thật: thắng vọt +4 bước, thua lùi 5 bước (cách biệt ≥ 5 nút bị K.O. về chuồng!).
                </p>
              </div>
            </div>

            {miniGame.resultText && !miniGame.done && (
              <div className="rounded-xl bg-[#18224a] border border-[#7dd3fc]/40 px-4 py-2.5 text-sm font-bold text-[#e0f2fe] text-center">
                {miniGame.resultText}
              </div>
            )}

            {miniGame.targetPlayerId === null ? (
              <div className="space-y-2.5">
                <div className="text-sm font-semibold text-[#c9d7f5]">
                  {currentPlayer.name} muốn thách đấu đội nào?
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {players
                    .filter(
                      (p) =>
                        p.id !== currentPlayer.id &&
                        p.horses.some((h) => h.status === 'track')
                    )
                    .map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onDuelSelectTarget(p.id)}
                        className="flex items-center gap-3 p-3.5 rounded-xl bg-[#0d1532] hover:bg-[#172350] border border-white/10 text-left transition-colors cursor-pointer"
                      >
                        <HorsePawnSvg color={p.color} size={32} />
                        <div>
                          <div className="font-bold text-[#f1f5ff]">{p.name}</div>
                          <div className="text-xs text-[#91a5d4]">
                            Ngựa dẫn đầu đang đua
                          </div>
                        </div>
                      </button>
                    ))}
                </div>
              </div>
            ) : !miniGame.done ? (
              (() => {
                const opponent = players.find((p) => p.id === miniGame.targetPlayerId)!;
                const rollingFor: 'challenger' | 'opponent' =
                  miniGame.challengerRoll === null ? 'challenger' : 'opponent';
                const roller = rollingFor === 'challenger' ? currentPlayer : opponent;

                return (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div
                        className={`rounded-xl p-3 border ${
                          rollingFor === 'challenger'
                            ? 'bg-[#142048] border-[#7dd3fc]'
                            : 'bg-[#0b1128] border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <HorsePawnSvg color={currentPlayer.color} size={24} />
                          <span className="font-bold text-sm truncate">{currentPlayer.name}</span>
                        </div>
                        <div className="mt-2 font-mono-num text-lg font-extrabold text-[#f5d07a]">
                          {miniGame.challengerRoll
                            ? `${miniGame.challengerRoll[0]} + ${miniGame.challengerRoll[1]} = ${
                                miniGame.challengerRoll[0] + miniGame.challengerRoll[1]
                              }`
                            : 'Đang tung...'}
                        </div>
                      </div>

                      <div
                        className={`rounded-xl p-3 border ${
                          rollingFor === 'opponent'
                            ? 'bg-[#142048] border-[#7dd3fc]'
                            : 'bg-[#0b1128] border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <HorsePawnSvg color={opponent.color} size={24} />
                          <span className="font-bold text-sm truncate">{opponent.name}</span>
                        </div>
                        <div className="mt-2 font-mono-num text-lg font-extrabold text-[#f5d07a]">
                          {miniGame.opponentRoll
                            ? `${miniGame.opponentRoll[0]} + ${miniGame.opponentRoll[1]} = ${
                                miniGame.opponentRoll[0] + miniGame.opponentRoll[1]
                              }`
                            : rollingFor === 'opponent'
                              ? 'Đang tung...'
                              : 'Chờ lượt'}
                        </div>
                      </div>
                    </div>

                    <DicePad
                      die1={d1}
                      die2={d2}
                      onSelect={handleSelect}
                      onQuickRandom={handleQuickRoll}
                      label1={`${roller.name} · Viên 1`}
                      label2={`${roller.name} · Viên 2`}
                      compact
                    />

                    <button
                      type="button"
                      disabled={d1 === null || d2 === null}
                      onClick={() => {
                        if (d1 && d2) {
                          onDuelRoll(rollingFor, d1, d2);
                          resetLocalDice();
                        }
                      }}
                      className="w-full min-h-[46px] rounded-xl font-bold text-base bg-[#e9d29c] hover:bg-[#f4e0b2] disabled:opacity-40 text-[#080c1c] transition-colors cursor-pointer"
                    >
                      Chốt lượt tung của {roller.name} {d1 && d2 ? `(${d1 + d2} nút)` : ''}
                    </button>
                  </div>
                );
              })()
            ) : (
              <div className="space-y-4 py-2 text-center">
                <p className="text-base sm:text-lg font-bold text-[#f5d07a]">{miniGame.resultText}</p>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full min-h-[46px] rounded-xl font-bold text-base bg-[#e9d29c] hover:bg-[#f4e0b2] text-[#080c1c] transition-colors cursor-pointer"
                >
                  Tiếp tục cuộc đua
                </button>
              </div>
            )}
          </div>
        )}

        {/* LÁ BÀI LẬT KÈO CỜ CÁ NGỰA */}
        {miniGame.kind === 'twist_card' && (
          <div className="grid grid-cols-1 sm:grid-cols-5">
            <div className="sm:col-span-2 relative min-h-[170px] bg-[#0b1026] flex items-center justify-center overflow-hidden">
              {!artFailed ? (
                <img
                  src={TWIST_ART_SRC}
                  alt="Minh họa lá bài Lật Kèo"
                  referrerPolicy="no-referrer"
                  onError={() => setArtFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-6 text-center text-[#7dd3fc]">
                  <Sparkles className="w-12 h-12 mx-auto mb-2" />
                  <div className="font-display font-bold">LÁ BÀI LẬT KÈO</div>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#090e20] via-transparent to-transparent sm:bg-gradient-to-r sm:from-transparent sm:to-[#090e20]/85" />
            </div>

            <div className="sm:col-span-3 p-5 sm:p-6 space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#7dd3fc]">
                  Lá Bài Lật Kèo · {miniGame.card.subtitle}
                </div>
                <h2 className="font-display text-2xl font-extrabold text-[#f1f5ff]">
                  {miniGame.card.title}
                </h2>
                <p className="text-sm text-[#c8d6f4] leading-relaxed">
                  {miniGame.card.description}
                </p>
              </div>

              {!miniGame.done ? (
                miniGame.card.needsDiceRoll ? (
                  <div className="space-y-3">
                    <DicePad
                      die1={d1}
                      die2={d2}
                      onSelect={handleSelect}
                      onQuickRandom={handleQuickRoll}
                      compact
                    />
                    <button
                      type="button"
                      disabled={d1 === null || d2 === null}
                      onClick={() => {
                        if (d1 && d2) {
                          onTwistResolve([d1, d2]);
                          resetLocalDice();
                        }
                      }}
                      className="w-full min-h-[46px] rounded-xl font-bold text-base bg-[#e9d29c] hover:bg-[#f4e0b2] disabled:opacity-40 text-[#080c1c] transition-colors cursor-pointer"
                    >
                      Kích hoạt lá bài!
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onTwistResolve()}
                    className="w-full min-h-[46px] rounded-xl font-bold text-base bg-[#e9d29c] hover:bg-[#f4e0b2] text-[#080c1c] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Check className="w-5 h-5" />
                    Thực thi Lật Kèo ngay!
                  </button>
                )
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl bg-[#0e1634] border border-[#7dd3fc]/35 p-3.5 text-sm font-bold text-[#e0f2fe]">
                    {miniGame.resultText}
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full min-h-[46px] rounded-xl font-bold text-base bg-[#e9d29c] hover:bg-[#f4e0b2] text-[#080c1c] transition-colors cursor-pointer"
                  >
                    Tiếp tục cuộc đua
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
