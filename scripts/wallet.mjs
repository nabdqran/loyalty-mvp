// يبني/يحدّث LoyaltyClass لكل محل و LoyaltyObject لكل كارت في Google Wallet،
// ويكتب ملف حفظ (save link) لكل كارت في public/wallet/<cardId>.json
// المفتاح بييجي من متغيرات البيئة (GitHub Actions secret) — مش في الكود.
//
// إشعار الزون: بنحط merchantLocations (إحداثيات المحل) على الكلاس، وجوجل هي اللي
// بتبعت إشعار «فيه باس قريب» على شاشة القفل لما الزبون يعدي قريب من المكان.
// نص الإشعار نفسه بيحدده جوجل، مش إحنا.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SA = JSON.parse(process.env.WALLET_SA_KEY || '{}');
const ISSUER = process.env.WALLET_ISSUER_ID || '';
const PROJECT = process.env.FIREBASE_PROJECT_ID || 'body-gym-loyalty';
const API_KEY = process.env.FIREBASE_API_KEY || '';
const ORIGIN = process.env.SITE_ORIGIN || 'https://nabdqran.github.io';

if (!SA.client_email || !SA.private_key || !ISSUER) {
  console.error('missing credentials');
  process.exit(1);
}

const b64u = (buf) => Buffer.from(buf).toString('base64url');

function signJwt(payload) {
  const header = { alg: 'RS256', typ: 'JWT' };
  const p = `${b64u(JSON.stringify(header))}.${b64u(JSON.stringify(payload))}`;
  const sig = crypto.createSign('RSA-SHA256').update(p).sign(SA.private_key);
  return `${p}.${b64u(sig)}`;
}

async function accessToken() {
  const now = Math.floor(Date.now() / 1000);
  const assertion = signJwt({
    iss: SA.client_email,
    scope: 'https://www.googleapis.com/auth/wallet_object.issuer',
    aud: SA.token_uri || 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  });
  const res = await fetch(SA.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  const json = await res.json();
  if (!json.access_token) throw new Error('token failed: ' + JSON.stringify(json));
  return json.access_token;
}

const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

function dec(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields || {})) {
    if ('stringValue' in v) out[k] = v.stringValue;
    else if ('integerValue' in v) out[k] = Number(v.integerValue);
    else if ('doubleValue' in v) out[k] = Number(v.doubleValue);
    else if ('booleanValue' in v) out[k] = v.booleanValue;
    else out[k] = null;
  }
  return out;
}

async function listDocs(coll) {
  const res = await fetch(`${FS}/${coll}?key=${API_KEY}&pageSize=300`);
  const json = await res.json();
  return (json.documents || []).map((d) => ({ id: d.name.split('/').pop(), ...dec(d.fields) }));
}

const safe = (s) => String(s).replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 60);

// إحداثيات المحل لإشعار الزون (Google Nearby Passes). حد أقصى ١٠ أماكن للكلاس.
function merchantLocations(shop) {
  const lat = Number(shop.lat);
  const lng = Number(shop.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  return [{ latitude: lat, longitude: lng }];
}

async function main() {
  const token = await accessToken();
  const H = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const shops = await listDocs('shops');
  const cards = await listDocs('cards');
  const outDir = path.join(process.cwd(), 'public', 'wallet');
  fs.mkdirSync(outDir, { recursive: true });

  for (const shop of shops) {
    const classId = `${ISSUER}.${safe(shop.id)}`;
    const locs = merchantLocations(shop);
    const modules = [{ id: 'reward', header: 'المكافأة', body: shop.rewardText || '' }];
    if (shop.lockText) modules.push({ id: 'nearby', header: 'عديت من هنا؟', body: shop.lockText });
    const cls = {
      id: classId,
      issuerName: 'نبض NABD',
      programName: shop.name || 'كارت ولاء',
      reviewStatus: 'UNDER_REVIEW',
      programLogo: { sourceUri: { uri: `${ORIGIN}/loyalty-mvp/icon.png` } },
      hexBackgroundColor: shop.color || '#1F1F1F',
      rewardsTierLabel: 'المكافأة',
      rewardsTier: shop.rewardText || '',
      loyaltyPoints: { label: 'ستامبات' },
      textModulesData: modules,
      ...(locs ? { merchantLocations: locs } : {}),
    };
    const one = `https://walletobjects.googleapis.com/walletobjects/v1/loyaltyClass/${encodeURIComponent(classId)}`;
    const existing = await fetch(one, { headers: H });
    let r;
    if (existing.status === 404) {
      r = await fetch('https://walletobjects.googleapis.com/walletobjects/v1/loyaltyClass', { method: 'POST', headers: H, body: JSON.stringify(cls) });
    } else {
      r = await fetch(one, { method: 'PUT', headers: H, body: JSON.stringify(cls) });
    }
    if (!r.ok) {
      console.error('class failed', classId, r.status, (await r.text()).slice(0, 200));
    } else {
      const saved = await r.json().catch(() => null);
      console.log('class ok', classId, 'merchantLocations=', JSON.stringify((saved && saved.merchantLocations) || null));
    }
  }

  for (const card of cards) {
    const shop = shops.find((s) => s.id === card.shopId);
    if (!shop) continue;
    const classId = `${ISSUER}.${safe(shop.id)}`;
    const objectId = `${ISSUER}.${safe(card.id)}`;
    const stamps = Number(card.stamps || 0);
    const required = Number(shop.stampsRequired || 8);
    const obj = {
      id: objectId,
      classId,
      state: 'ACTIVE',
      accountName: card.code,
      accountId: card.code,
      hexBackgroundColor: shop.color || '#1F1F1F',
      barcode: { type: 'QR_CODE', value: card.code, alternateText: card.code },
      loyaltyPoints: { balance: { string: String(stamps) }, label: 'ستامبات' },
      textModulesData: [{ id: 'progress', header: 'التقدم', body: `${stamps}/${required}` }],
    };
    const base = 'https://walletobjects.googleapis.com/walletobjects/v1/loyaltyObject';
    const one = `${base}/${encodeURIComponent(objectId)}`;
    const exists = await fetch(one, { headers: H });
    let r;
    if (exists.status === 404) {
      r = await fetch(base, { method: 'POST', headers: H, body: JSON.stringify(obj) });
    } else {
      r = await fetch(one, { method: 'PUT', headers: H, body: JSON.stringify(obj) });
    }
    if (!r.ok) {
      console.error('object failed', objectId, r.status, (await r.text()).slice(0, 200));
      continue;
    }
    const saveJwt = signJwt({
      iss: SA.client_email,
      aud: 'google',
      typ: 'savetowallet',
      iat: Math.floor(Date.now() / 1000),
      origins: [ORIGIN],
      payload: { loyaltyObjects: [{ id: objectId }] },
    });
    fs.writeFileSync(
      path.join(outDir, `${card.id}.json`),
      JSON.stringify({ saveUrl: `https://pay.google.com/gp/v/save/${saveJwt}`, stamps, required, updatedAt: new Date().toISOString() })
    );
  }
  console.log('wallet sync done', shops.length, 'shops', cards.length, 'cards');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
