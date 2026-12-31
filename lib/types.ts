export type Shop = {
  id: string;
  name: string;
  logo: string;          // emoji أو رابط صورة
  color: string;         // hex
  stampsRequired: number;
  rewardText: string;
  pin: string;
  adminKey: string;
  createdAt: string;
  // بيانات الزون الجغرافي (اختيارية — مش مستخدمة في الواجهة دلوقتي)
  lat: number | null;
  lng: number | null;
  radiusM: number | null;
  lockText: string;
};

export type Card = {
  id: string;
  shopId: string;
  code: string;
  stamps: number;
  totalStamps: number;
  rewardsEarned: number;
  createdAt: string;
  lastStampAt: string | null;
};

export type Visit = {
  id: string;
  cardId: string;
  shopId: string;
  kind: 'stamp' | 'redeem';
  createdAt: string;
};

export type PublicShop = Omit<Shop, 'pin' | 'adminKey'>;

export type CardWithShop = { card: Card; shop: PublicShop };

export type NewShopInput = {
  name: string;
  logo: string;
  color: string;
  stampsRequired: number;
  rewardText: string;
  pin: string;
  lat?: number | null;
  lng?: number | null;
  radiusM?: number | null;
  lockText?: string;
};

export function toPublicShop(shop: Shop): PublicShop {
  const { pin: _pin, adminKey: _adminKey, ...rest } = shop;
  return rest;
}
