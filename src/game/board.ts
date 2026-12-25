import type {
  GlobalRuleId,
  GlobalRuleInfo,
  PlayerEmblem,
  TrackCoord,
  TrackTileType,
  TwistCard,
} from './types';

export const TRACK_LENGTH = 40;

// Exact 11x11 classic Cờ Cá Ngựa cross-shaped perimeter track (40 tiles: 0..39)
const RAW_COORDS: [number, number][] = [
  // Red quadrant (0..9): starts at (4,0), goes right to (4,4), up to (0,4), top turn (0,5)
  [4, 0], [4, 1], [4, 2], [4, 3], [4, 4],
  [3, 4], [2, 4], [1, 4], [0, 4], [0, 5],
  // Amber quadrant (10..19): starts at (0,6), goes down to (4,6), right to (4,10), right turn (5,10)
  [0, 6], [1, 6], [2, 6], [3, 6], [4, 6],
  [4, 7], [4, 8], [4, 9], [4, 10], [5, 10],
  // Blue quadrant (20..29): starts at (6,10), goes left to (6,6), down to (10,6), bottom turn (10,5)
  [6, 10], [6, 9], [6, 8], [6, 7], [6, 6],
  [7, 6], [8, 6], [9, 6], [10, 6], [10, 5],
  // Purple quadrant (30..39): starts at (10,4), goes up to (6,4), left to (6,0), left turn (5,0)
  [10, 4], [9, 4], [8, 4], [7, 4], [6, 4],
  [6, 3], [6, 2], [6, 1], [6, 0], [5, 0],
];

function getTileMeta(index: number): {
  type: TrackTileType;
  ownerCorner?: number;
  label?: string;
} {
  if (index === 0) return { type: 'start_gate', ownerCorner: 0, label: 'Cổng Đỏ' };
  if (index === 10) return { type: 'start_gate', ownerCorner: 1, label: 'Cổng Vàng' };
  if (index === 20) return { type: 'start_gate', ownerCorner: 2, label: 'Cổng Xanh' };
  if (index === 30) return { type: 'start_gate', ownerCorner: 3, label: 'Cổng Tím' };

  const mod = index % 10;
  if (mod === 2) return { type: 'turbo', label: 'Vọt +4' };
  if (mod === 4) return { type: 'safe_star', label: 'An Toàn' };
  if (mod === 5) return { type: 'mine_pad', label: 'Gài Mìn' };
  if (mod === 7) return { type: 'twist', label: 'Lật Kèo' };
  if (mod === 8) {
    return index === 8 || index === 28
      ? { type: 'duel', label: 'Đấu Đôi' }
      : { type: 'taixiu', label: 'Tài Xỉu' };
  }

  return { type: 'normal' };
}

export const TRACK_TILES: TrackCoord[] = RAW_COORDS.map(([row, col], index) => ({
  index,
  row,
  col,
  ...getTileMeta(index),
}));

// Colored Victory Stairways (slot 1..4, where 4 is closest to center crown [5,5])
export const HOME_STAIR_COORDS: Record<number, { slot: number; row: number; col: number }[]> = {
  // Corner 0 (Red, enters from [5,0] -> right towards [5,5])
  0: [
    { slot: 1, row: 5, col: 1 },
    { slot: 2, row: 5, col: 2 },
    { slot: 3, row: 5, col: 3 },
    { slot: 4, row: 5, col: 4 },
  ],
  // Corner 1 (Amber, enters from [0,5] -> down towards [5,5])
  1: [
    { slot: 1, row: 1, col: 5 },
    { slot: 2, row: 2, col: 5 },
    { slot: 3, row: 3, col: 5 },
    { slot: 4, row: 4, col: 5 },
  ],
  // Corner 2 (Blue, enters from [5,10] -> left towards [5,5])
  2: [
    { slot: 1, row: 5, col: 9 },
    { slot: 2, row: 5, col: 8 },
    { slot: 3, row: 5, col: 7 },
    { slot: 4, row: 5, col: 6 },
  ],
  // Corner 3 (Purple, enters from [10,5] -> up towards [5,5])
  3: [
    { slot: 1, row: 9, col: 5 },
    { slot: 2, row: 8, col: 5 },
    { slot: 3, row: 7, col: 5 },
    { slot: 4, row: 6, col: 5 },
  ],
};

export const CORNER_PRESETS: {
  corner: number;
  startTile: number;
  defaultName: string;
  color: string;
  lightBg: string;
  borderColor: string;
  emblem: PlayerEmblem;
}[] = [
  {
    corner: 0,
    startTile: 0,
    defaultName: 'Ngựa Đỏ',
    color: '#D93829',
    lightBg: '#FCE8E6',
    borderColor: '#DC2626',
    emblem: 'crown',
  },
  {
    corner: 1,
    startTile: 10,
    defaultName: 'Ngựa Vàng',
    color: '#D97706',
    lightBg: '#FEF3C7',
    borderColor: '#D97706',
    emblem: 'sun',
  },
  {
    corner: 2,
    startTile: 20,
    defaultName: 'Ngựa Xanh',
    color: '#2563EB',
    lightBg: '#DBEAFE',
    borderColor: '#2563EB',
    emblem: 'wave',
  },
  {
    corner: 3,
    startTile: 30,
    defaultName: 'Ngựa Tím',
    color: '#9333EA',
    lightBg: '#F3E8FF',
    borderColor: '#9333EA',
    emblem: 'clover',
  },
];

// Diagonal symmetry for 2 players (Red TL vs Blue BR)!
export function getCornersForPlayerCount(count: number): number[] {
  if (count === 2) return [0, 2];
  if (count === 3) return [0, 1, 2];
  return [0, 1, 2, 3];
}

export const GLOBAL_RULES: Record<GlobalRuleId, GlobalRuleInfo> = {
  normal: {
    id: 'normal',
    title: 'Đường Đua Chuẩn',
    description: 'Xuất chuồng bằng 1, 6 hoặc Đôi. Đáp ô Sao An Toàn không bị đá.',
  },
  turbo_plus1: {
    id: 'turbo_plus1',
    title: 'Ngựa Điên +1 Bước',
    description: 'Mỗi lần di chuyển ngựa tự động được cộng thêm +1 bước tăng tốc!',
  },
  kick_extra_turn: {
    id: 'kick_extra_turn',
    title: 'Đá Là Thưởng Lượt',
    description: 'Đá văng ngựa đối thủ về chuồng lập tức được tung thêm 1 lượt nữa!',
  },
  open_gates: {
    id: 'open_gates',
    title: 'Mở Toang Cổng Chuồng',
    description: 'Mọi mặt xúc xắc (1–6) đều có thể xuất chuồng ngựa mới ngay lập tức!',
  },
  no_safe_zones: {
    id: 'no_safe_zones',
    title: 'Hủy Ô An Toàn!',
    description: 'Tất cả ô Sao An Toàn tạm tắt — mọi ngựa trên đường đua đều có thể bị ĐÁ!',
  },
};

export const GLOBAL_RULE_ROTATION: GlobalRuleId[] = [
  'turbo_plus1',
  'kick_extra_turn',
  'open_gates',
  'no_safe_zones',
  'normal',
];

export const TWIST_CARDS: TwistCard[] = [
  {
    id: 'swap_frontrunner',
    title: 'Hoán Đổi Ngựa Chiến',
    subtitle: 'Cú Lật Kèo Kinh Điển',
    description: 'Đổi vị trí trên đường đua giữa ngựa này với con ngựa đang chạy xa nhất của đối thủ! (Nếu không có mục tiêu: vọt tiến +5 bước).',
  },
  {
    id: 'double_sprint',
    title: 'Săn Đôi Phóng Vọt',
    subtitle: 'Tung 2 Xúc Xắc Thật Ngay!',
    description: 'Tung 2 xúc xắc thật: ra ĐÔI ngựa bay thẳng +10 bước, ra tổng ≥ 8 tiến +5 bước, còn lại tiến +3 bước!',
    needsDiceRoll: true,
  },
  {
    id: 'free_spawn',
    title: 'Gọi Viện Binh',
    subtitle: 'Tăng Quân Thần Tốc',
    description: 'Xuất chuồng MIỄN PHÍ 1 ngựa đang nghỉ (nếu đã ra hết: ngựa hiện tại vọt tiến +6 bước)!',
  },
  {
    id: 'rocket_boost',
    title: 'Tên Lửa Hậu Thuẫn',
    subtitle: 'Bứt Phá Khó Tin',
    description: 'Con ngựa vừa đi lập tức phóng vọt thêm +6 bước (có thể đá đối thủ hoặc lao thẳng vào chuồng đích!).',
  },
  {
    id: 'black_hole',
    title: 'Hố Đen Kéo Lùi',
    subtitle: 'Phá Đám Toàn Bàn',
    description: 'Tất cả ngựa đối thủ đang chạy trên đường đua bị hút lùi 3 bước!',
  },
  {
    id: 'shield_armor',
    title: 'Giáp Ngựa Hoàng Kim',
    subtitle: 'Miễn Nhiễm 1 Cú Đá',
    description: 'Trang bị Khiên Giáp cho ngựa này (chặn 1 cú đá hoặc 1 quả mìn) + tiến thêm +2 bước!',
  },
  {
    id: 'reverse_turn',
    title: 'Bão Đảo Chiều UNO',
    subtitle: 'Xoay Ngược Lượt Chơi',
    description: 'Đảo ngược thứ tự lượt chơi của cả bàn và thưởng nóng cho ngựa này +3 bước!',
  },
  {
    id: 'extra_roll',
    title: 'Hồi Thể Lực Tức Thì',
    subtitle: 'Thêm 1 Lượt Tung Nữa',
    description: 'Ngựa sung sức! Bạn được THÊM 1 LƯỢT tung 2 xúc xắc thật sau khi xong lượt này!',
  },
  {
    id: 'drop_mine_behind',
    title: 'Rải Đinh Sau Lưng',
    subtitle: 'Bẫy Chặn Đường Đuổi',
    description: 'Tự động gài 1 quả mìn ngay sau lưng ngựa (lùi 2 ô) để chặn kẻ đuổi theo + ngựa tiến +2 bước!',
  },
  {
    id: 'nudge_reload',
    title: 'Bùa Bẻ Xúc Xắc ±1',
    subtitle: 'Quyền Năng Lật Kèo',
    description: 'Tặng ngay +1 Thẻ Bẻ Xúc Xắc ±1 (dùng để chỉnh nút xúc xắc) và tiến thêm +3 bước!',
  },
];
