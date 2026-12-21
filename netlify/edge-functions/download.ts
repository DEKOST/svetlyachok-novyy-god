const VIDEO = "-244413977_456239017";

const PREFER = ["url1080", "url720", "url480", "url360", "url240", "url144"];

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export default async (request: Request) => {
  const body = new URLSearchParams({ act: "show", video: VIDEO, al: "1" });
  const apiResponse = await fetch("https://vk.com/al_video.php", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "Referer": "https://vk.com/al_video.php",
      "X-Requested-With": "XMLHttpRequest",
      "User-Agent": UA,
    },
    body: body.toString(),
  });
  const json = await apiResponse.json();
  const payload = json?.payload;
  if (!Array.isArray(payload)) return new Response("VK API error", { status: 502 });
  const inner = payload[payload.length - 1];
  const opts = Array.isArray(inner) ? inner[inner.length - 1] : inner;
  const data = opts?.player?.params?.[0];
  if (!data) return new Response("Video data unavailable", { status: 502 });

  let url = PREFER.map((key) => data[key]).find((v) => typeof v === "string" && v.startsWith("http"));
  if (!url) {
    url = Object.keys(data)
      .filter((key) => key.startsWith("url"))
      .map((key) => data[key])
      .find((v) => typeof v === "string" && v.startsWith("http"));
  }
  if (!url) return new Response("Video unavailable", { status: 404 });

  const range = request.headers.get("range");
  const upstream = await fetch(url, range ? { headers: { Range: range } } : undefined);
  if (!upstream.ok && upstream.status !== 206) return new Response("Upstream error", { status: 502 });

  const headers = new Headers();
  headers.set("Content-Type", upstream.headers.get("Content-Type") || "video/mp4");
  headers.set("Content-Disposition", 'attachment; filename="utrennik-21-12-2026.mp4"');
  headers.set("Accept-Ranges", "bytes");
  const length = upstream.headers.get("Content-Length");
  if (length) headers.set("Content-Length", length);
  if (upstream.status === 206) {
    const cr = upstream.headers.get("Content-Range");
    if (cr) headers.set("Content-Range", cr);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
};