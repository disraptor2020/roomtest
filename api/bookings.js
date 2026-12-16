import { getSql, getUser, send, body, handler, isPastSlot, isValidDate } from "./_lib.js";

const START_HOUR = 8, END_HOUR = 17;

export default handler(async (req, res) => {
  const user = await getUser(req);
  if (!user) return send(res, 401, { error: "กรุณาเข้าสู่ระบบ" });
  const sql = getSql();
  const url = new URL(req.url, "http://localhost");

  if (req.method === "GET") {
    const date = url.searchParams.get("date");
    if (!isValidDate(date)) return send(res, 400, { error: "วันที่ไม่ถูกต้อง" });
    const rows = await sql`SELECT id::text AS id, room_id AS "roomId",
                                  to_char(date, 'YYYY-MM-DD') AS date, hour, title, username
                           FROM bookings WHERE date = ${date}
                           ORDER BY hour, room_id`;
    return send(res, 200, { bookings: rows });
  }

  if (req.method === "POST") {
    const { roomId, date, hour, title } = body(req);
    const r = Number(roomId), h = Number(hour);
    const t = typeof title === "string" ? title.trim() : "";
    if (!Number.isInteger(r) || r < 1 || r > 4) return send(res, 400, { error: "ห้องไม่ถูกต้อง" });
    if (!isValidDate(date)) return send(res, 400, { error: "วันที่ไม่ถูกต้อง" });
    if (!Number.isInteger(h) || h < START_HOUR || h >= END_HOUR)
      return send(res, 400, { error: "ช่วงเวลาไม่ถูกต้อง" });
    if (!t) return send(res, 400, { error: "กรุณากรอกหัวข้อการประชุม" });
    if (t.length > 200) return send(res, 400, { error: "หัวข้อยาวเกิน 200 ตัวอักษร" });
    if (isPastSlot(date, h)) return send(res, 400, { error: "ไม่สามารถจองย้อนหลังได้" });

    // UNIQUE (room_id, date, hour) กันการจองซ้ำแม้กดพร้อมกันหลายเครื่อง
    const rows = await sql`INSERT INTO bookings (room_id, date, hour, title, username)
                           VALUES (${r}, ${date}, ${h}, ${t}, ${user})
                           ON CONFLICT (room_id, date, hour) DO NOTHING
                           RETURNING id::text AS id`;
    if (!rows.length) return send(res, 409, { error: "ช่องนี้ถูกจองแล้ว" });
    return send(res, 201, { id: rows[0].id });
  }

  if (req.method === "DELETE") {
    const id = url.searchParams.get("id");
    if (!id || !/^\d+$/.test(id)) return send(res, 400, { error: "รหัสการจองไม่ถูกต้อง" });
    const found = await sql`SELECT username FROM bookings WHERE id = ${id}`;
    if (!found.length) return send(res, 404, { error: "ไม่พบการจองนี้ (อาจถูกยกเลิกไปแล้ว)" });
    if (found[0].username !== user)
      return send(res, 403, { error: "ยกเลิกได้เฉพาะการจองของตัวเองเท่านั้น" });
    await sql`DELETE FROM bookings WHERE id = ${id} AND username = ${user}`;
    return send(res, 200, { ok: true });
  }

  send(res, 405, { error: "Method not allowed" });
});
