'use client';

import { fsEq, fsGet, fsQuery, fsSet } from './fb';
import type { Card, NewShopInput, Shop, Visit } from './types';

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function rnd(n: number): Uint8Array {
  const a = new Uint8Array(n);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(a);
  else for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
  return a;
}

export function newId(prefix: string): string {
  return `${prefix}_${Array.from(rnd(8)).map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export function newAdminKey(): string {
  return Array.from(rnd(16)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function newCardCode(): string {
  const a = rnd(8);
  let out = '';
  for (let i = 0; i < 8; i++) out += CODE_ALPHABET[a[i] % CODE_ALPHABET.length];
  return out;
}

export class InputError extends Error {}

export function cleanShopInput(body: any): NewShopInput {
  const name = String(body?.name ?? '').trim();
  const logo = String(body?.logo ?? '').trim().slice(0, 300);
  const color = String(body?.color ?? '#2E9E7E').trim();
  const rewardText = String(body?.rewardText ?? '').trim();
  const stampsRequired = Number(body?.stampsRequired ?? 6);
  const pin = String(body?.pin ?? '').trim();
  const lockText = String(body?.lockText ?? '').trim().slice(0, 200);
  const toNum = (v: any) => (v === undefined || v === null || v === '' ? null : Number(v));
  const lat = toNum(body?.lat);
  const lng = toNum(body?.lng);
  const radiusM = toNum(body?.radiusM);

  if (name.length < 2 || name.length > 60) throw new InputError('اسم المحل لازم يكون من 2 لـ 60 حرف');
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw new InputError('لون الكارت لازم يكون كود hex زي #2E9E7E');
  if (!Number.isInteger(stampsRequired) || stampsRequired < 3 || stampsRequired > 12)
    throw new InputError('عدد الستامبات لازم يكون رقم من 3 لـ 12');
  if (rewardText.length < 2 || rewardText.length > 120)
    throw new InputError('نص المكافأة لازم يكون من 2 لـ 120 حرف');
  if (!/^\d{4,8}$/.test(pin)) throw new InputError('كود الموظف لازم يكون من 4 لـ 8 أرقام');

  return { name, logo, color, stampsRequired, rewardText, pin, lat, lng, radiusM, lockText };
}

const mapShop = (r: any): Shop => ({
  id: r.id,
  name: r.name,
  logo: r.logo ?? '',
  color: r.color ?? '#2E9E7E',
  stampsRequired: Number(r.stampsRequired ?? 6),
  rewardText: r.rewardText ?? '',
  pin: r.pin ?? '',
  adminKey: r.adminKey ?? '',
  createdAt: r.createdAt ?? '',
  lat: r.lat === null || r.lat === undefined ? null : Number(r.lat),
  lng: r.lng === null || r.lng === undefined ? null : Number(r.lng),
  radiusM: r.radiusM === null || r.radiusM === undefined ? null : Number(r.radiusM),
  lockText: typeof r.lockText === 'string' ? r.lockText : '',
});

const mapCard = (r: any): Card => ({
  id: r.id,
  shopId: r.shopId,
  code: r.code,
  stamps: Number(r.stamps ?? 0),
  totalStamps: Number(r.totalStamps ?? 0),
  rewardsEarned: Number(r.rewardsEarned ?? 0),
  createdAt: r.createdAt ?? '',
  lastStampAt: r.lastStampAt ?? null,
});

export async function createShop(body: any): Promise<Shop> {
  const input = cleanShopInput(body);
  const shop: Shop = {
    id: newId('sh'),
    name: input.name,
    logo: input.logo,
    color: input.color,
    stampsRequired: input.stampsRequired,
    rewardText: input.rewardText,
    pin: input.pin,
    adminKey: newAdminKey(),
    createdAt: new Date().toISOString(),
    lat: input.lat ?? null,
    lng: input.lng ?? null,
    radiusM: input.radiusM ?? null,
    lockText: input.lockText ?? '',
  };
  const { id, ...rest } = shop;
  await fsSet('shops', id, rest);
  return shop;
}

export async function getShop(id: string): Promise<Shop | null> {
  const r = await fsGet('shops', id);
  return r ? mapShop({ id, ...r }) : null;
}

export async function getCard(id: string): Promise<Card | null> {
  const r = await fsGet('cards', id);
  return r ? mapCard({ id, ...r }) : null;
}

export async function getCardByCode(code: string): Promise<Card | null> {
  const rows = await fsQuery({
    structuredQuery: {
      from: [{ collectionId: 'cards' }],
      where: fsEq('code', code.trim().toUpperCase()),
      limit: 1,
    },
  });
  return rows.length ? mapCard(rows[0]) : null;
}

async function putCard(card: Card) {
  const { id, ...rest } = card;
  await fsSet('cards', id, rest);
}

async function addVisit(visit: Visit) {
  await fsSet('events', visit.id, {
    cardId: visit.cardId,
    shopId: visit.shopId,
    kind: visit.kind,
    createdAt: visit.createdAt,
  });
}

export async function createCardForShop(shopId: string): Promise<Card> {
  const shop = await getShop(shopId);
  if (!shop) throw new InputError('المحل مش موجود');
  let code = newCardCode();
  for (let i = 0; i < 5; i++) {
    if (!(await getCardByCode(code))) break;
    code = newCardCode();
  }
  const card: Card = {
    id: newId('cd'),
    shopId,
    code,
    stamps: 0,
    totalStamps: 0,
    rewardsEarned: 0,
    createdAt: new Date().toISOString(),
    lastStampAt: null,
  };
  await putCard(card);
  return card;
}

export type StampResult =
  | { status: 'stamped'; card: Card; shop: Shop }
  | { status: 'reward_ready'; card: Card; shop: Shop; justCompleted: boolean }
  | { status: 'wrong_shop' }
  | { status: 'card_not_found' }
  | { status: 'bad_pin' }
  | { status: 'shop_not_found' };

export async function stampCard(params: { shopId: string; pin: string; code: string }): Promise<StampResult> {
  const shop = await getShop(params.shopId);
  if (!shop) return { status: 'shop_not_found' };
  if (shop.pin !== params.pin) return { status: 'bad_pin' };
  const card = await getCardByCode(params.code);
  if (!card) return { status: 'card_not_found' };
  if (card.shopId !== shop.id) return { status: 'wrong_shop' };

  if (card.stamps >= shop.stampsRequired) return { status: 'reward_ready', card, shop, justCompleted: false };

  const now = new Date().toISOString();
  const updated: Card = {
    ...card,
    stamps: card.stamps + 1,
    totalStamps: card.totalStamps + 1,
    lastStampAt: now,
  };
  await putCard(updated);
  await addVisit({ id: newId('v'), cardId: card.id, shopId: shop.id, kind: 'stamp', createdAt: now });

  if (updated.stamps >= shop.stampsRequired)
    return { status: 'reward_ready', card: updated, shop, justCompleted: true };
  return { status: 'stamped', card: updated, shop };
}

export type RedeemResult =
  | { status: 'redeemed'; card: Card; shop: Shop }
  | { status: 'not_ready'; card: Card; shop: Shop }
  | { status: 'wrong_shop' }
  | { status: 'card_not_found' }
  | { status: 'bad_pin' }
  | { status: 'shop_not_found' };

export async function redeemReward(params: { shopId: string; pin: string; code: string }): Promise<RedeemResult> {
  const shop = await getShop(params.shopId);
  if (!shop) return { status: 'shop_not_found' };
  if (shop.pin !== params.pin) return { status: 'bad_pin' };
  const card = await getCardByCode(params.code);
  if (!card) return { status: 'card_not_found' };
  if (card.shopId !== shop.id) return { status: 'wrong_shop' };
  if (card.stamps < shop.stampsRequired) return { status: 'not_ready', card, shop };

  const now = new Date().toISOString();
  const updated: Card = { ...card, stamps: 0, rewardsEarned: card.rewardsEarned + 1 };
  await putCard(updated);
  await addVisit({ id: newId('v'), cardId: card.id, shopId: shop.id, kind: 'redeem', createdAt: now });
  return { status: 'redeemed', card: updated, shop };
}

export async function listCards(shopId: string, limit = 12): Promise<Card[]> {
  const rows = await fsQuery({
    structuredQuery: { from: [{ collectionId: 'cards' }], where: fsEq('shopId', shopId), limit: 200 },
  });
  return rows
    .map(mapCard)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, limit);
}

export async function countStampsToday(shopId: string): Promise<number> {
  const rows = await fsQuery({
    structuredQuery: {
      from: [{ collectionId: 'events' }],
      where: { compositeFilter: { op: 'AND', filters: [fsEq('shopId', shopId), fsEq('kind', 'stamp')] } },
      limit: 1000,
    },
  });
  const today = new Date().toISOString().slice(0, 10);
  return rows.filter((r) => String(r.createdAt ?? '').slice(0, 10) === today).length;
}
