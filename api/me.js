import { getUser, send, handler } from "./_lib.js";

export default handler(async (req, res) => {
  send(res, 200, { username: await getUser(req) });
});
