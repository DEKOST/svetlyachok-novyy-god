const VIDEO = "-244413977_456239017";

const PREFER = ["url1080", "url720", "url480", "url360", "url240", "url144"];

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function findPlayerData(root: unknown): Record<string, unknown> | null {
  const queue: unknown[] = [root];
  let steps = 0;
  while (queue.length > 0 && steps < 20000) {
    steps++;
    const cur = queue.shift();
    if (!cur || typeof cur !== "object") continue;
    const rec = cur as Record<string, unknown>;
    const params = rec["params"];
    if (Array.isArray(params) && params[0] && typeof params[0] === "object") {
      const first = params[0] as Record<string, unknown>;
      if (Object.keys(first).some((key) => key.startsWith("url"))) return first;
    }
    for (const value of Object.values(rec)) {
      if (value && typeof value === "object") queue.push(value);
    }
  }
  return null;
}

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

  let url = "";
  const data = findPlayerData(json);
  if (data) {
    url = PREFER.map((key) => data[key]).find((v) => typeof v === "string" && v.startsWith("http")) || "";
    if (!url) {
      url = Object.keys(data)
        .filter((key) => key.startsWith("url"))
        .map((key) => data[key])
        .find((v) => typeof v === "string" && v.startsWith("http")) || "";
    }
  }
  if (!url) {
    const matches = JSON.stringify(json).match(/https:\/\/vkvd[^"\\]+/g) || [];
    url = matches.find((u) => !u.includes(".m3u8") && !u.includes(".mpd")) || matches[0] || "";
  }
  if (!url) return new Response("Video unavailable", { status: 404 });

  const range = request.headers.get("range");
  const upstreamHeaders: Record<string, string> = { "User-Agent": UA };
  if (range) upstreamHeaders["Range"] = range;
  const upstream = await fetch(url, { headers: upstreamHeaders });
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