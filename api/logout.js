import { destroySession, send, handler } from "./_lib.js";

export default handler(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  await destroySession(req, res);
  send(res, 200, { ok: true });
});
