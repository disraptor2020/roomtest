import { getSql, hashPassword, send, body, handler } from "./_lib.js";

export default handler(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const { username, password } = body(req);
  const u = typeof username === "string" ? username.trim() : "";
  const p = typeof password === "string" ? password : "";
  if (!u || !p) return send(res, 400, { error: "กรุณากรอกชื่อผู้ใช้และรหัสผ่าน" });
  if (u.length > 50) return send(res, 400, { error: "ชื่อผู้ใช้ยาวเกิน 50 ตัวอักษร" });
  if (p.length > 200) return send(res, 400, { error: "รหัสผ่านยาวเกินไป" });

  const rows = await getSql()`INSERT INTO users (username, password_hash)
                              VALUES (${u}, ${hashPassword(p)})
                              ON CONFLICT (username) DO NOTHING
                              RETURNING username`;
  if (!rows.length) return send(res, 409, { error: "ชื่อผู้ใช้นี้ถูกใช้แล้ว" });
  send(res, 201, { ok: true });
});
