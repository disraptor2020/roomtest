import { getSql, verifyPassword, DUMMY_HASH, createSession, send, body, handler } from "./_lib.js";

export default handler(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const { username, password } = body(req);
  const u = typeof username === "string" ? username.trim() : "";
  const p = typeof password === "string" ? password : "";
  if (!u || !p) return send(res, 400, { error: "กรุณากรอกชื่อผู้ใช้และรหัสผ่าน" });

  const rows = await getSql()`SELECT password_hash FROM users WHERE username = ${u}`;
  const ok = verifyPassword(p, rows.length ? rows[0].password_hash : DUMMY_HASH) && rows.length > 0;
  if (!ok) return send(res, 401, { error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" });

  await createSession(res, u);
  send(res, 200, { username: u });
});
