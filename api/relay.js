export default async function handler(req, res) {
  const token = req.headers["x-relay-token"];
  if (!process.env.RELAY_TOKEN || token !== process.env.RELAY_TOKEN) {
    return res.status(403).send("Forbidden");
  }

  const mode = String(req.query.mode || "");
  let target;

  if (mode === "catalog") {
    target = "https://webcams.nyctmc.org/api/cameras";
  } else if (mode === "image") {
    const id = String(req.query.id || "");
    // Строгий фильтр ID — никакой произвольной ссылки
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id)) {
      return res.status(400).send("Invalid camera id");
    }
    target = `https://webcams.nyctmc.org/api/cameras/${encodeURIComponent(id)}/image`;
  } else {
    return res.status(400).send("Bad mode");
  }

  try {
    const upstream = await fetch(target, {
      headers: {
        "Accept": mode === "catalog" ? "application/json" : "image/*",
        "User-Agent": "ManhattanEyesRelay/1.0"
      }
    });

    const contentType = upstream.headers.get("content-type");
    if (contentType) res.setHeader("Content-Type", contentType);
    res.setHeader(
      "Cache-Control",
      mode === "catalog" ? "public, max-age=300" : "no-store"
    );

    const buf = Buffer.from(await upstream.arrayBuffer());
    return res.status(upstream.status).send(buf);
  } catch (err) {
    return res.status(502).send("Upstream error");
  }
}
