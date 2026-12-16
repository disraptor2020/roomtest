// โค้ดส่วนกลางของ API (ไฟล์ที่ขึ้นต้นด้วย _ จะไม่ถูกเปิดเป็น endpoint บน Vercel)
import { neon } from "@neondatabase/serverless";
import crypto from "node:crypto";

let _sql;
export function getSql() {
  if (globalThis.__testSql) return globalThis.__testSql; // ใช้ตอนทดสอบในเครื่อง
  if (!_sql) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
    _sql = neon(process.env.DATABASE_URL);
  }
  return _sql;
}

// ---------- รหัสผ่าน (scrypt + salt) ----------
const N = 16384, R = 8, P = 1, KEYLEN = 64;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, KEYLEN, { N, r: R, p: P });
  return ["scrypt", N, R, P, salt.toString("base64"), hash.toString("base64")].join("$");
}

export function verifyPassword(password, stored) {
  try {
    const [algo, n, r, p, saltB64, hashB64] = stored.split("$");
    if (algo !== "scrypt") return false;
    const expected = Buffer.from(hashB64, "base64");
    const actual = crypto.scryptSync(password, Buffer.from(saltB64, "base64"), expected.length, {
      N: Number(n), r: Number(r), p: Number(p),
    });
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

// รหัสหลอกไว้เทียบเวลาที่ไม่มีผู้ใช้ ป้องกันการเดาชื่อผู้ใช้จากเวลาตอบสนอง
export const DUMMY_HASH = hashPassword("dummy-password-for-timing");

// ---------- session ----------
const SESSION_DAYS = 30;
const COOKIE = "sid";

const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");

function parseCookies(req) {
  const out = {};
  (req.headers.cookie || "").split(";").forEach((part) => {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

export async function createSession(res, username) {
  const sql = getSql();
  const token = crypto.randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000);
  await sql`DELETE FROM sessions WHERE expires_at < now()`;
  await sql`INSERT INTO sessions (token_hash, username, expires_at)
            VALUES (${sha256(token)}, ${username}, ${expires.toISOString()})`;
  res.setHeader(
    "Set-Cookie",
    `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`
  );
}

export async function destroySession(req, res) {
  const token = parseCookies(req)[COOKIE];
  if (token) await getSql()`DELETE FROM sessions WHERE token_hash = ${sha256(token)}`;
  res.setHeader("Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
}

export async function getUser(req) {
  const token = parseCookies(req)[COOKIE];
  if (!token) return null;
  const rows = await getSql()`SELECT username FROM sessions
                              WHERE token_hash = ${sha256(token)} AND expires_at > now()`;
  return rows.length ? rows[0].username : null;
}

// ---------- helpers ----------
export function send(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

export function body(req) {
  const b = req.body;
  if (!b) return {};
  if (typeof b === "string") {
    try { return JSON.parse(b); } catch { return {}; }
  }
  return b;
}

// เขตเวลาของระบบ: ประเทศไทย (UTC+7 ไม่มี DST)
const TZ_OFFSET_MS = 7 * 3600000;

export function isPastSlot(dateStr, hour) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const slotStartUtc = Date.UTC(y, m - 1, d, hour) - TZ_OFFSET_MS;
  return slotStartUtc < Date.now();
}

export function isValidDate(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

// ครอบ handler ให้ error ทุกตัวตอบเป็น JSON
export function handler(fn) {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (e) {
      console.error(e);
      send(res, 500, { error: "เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่" });
    }
  };
}
