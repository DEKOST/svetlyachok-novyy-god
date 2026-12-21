const VIDEO = "-244413977_456239017";

const PREFER = ["url2160", "url1440", "url1080", "url720", "url480", "url360", "url240", "url144"];

const BADGES: Record<string, string> = {
  url2160: "4K",
  url1440: "2K",
  url1080: "FHD",
  url720: "HD",
  url480: "480",
  url360: "360",
  url240: "240",
  url144: "144",
};

const LABELS: Record<string, string> = {
  url2160: "4K (2160p)",
  url1440: "2K (1440p)",
  url1080: "1080p (Full HD)",
  url720: "720p (HD)",
  url480: "480p",
  url360: "360p",
  url240: "240p",
  url144: "144p",
};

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

function collectFormats(data: Record<string, unknown>): { key: string; url: string }[] {
  const found: { key: string; url: string }[] = [];
  for (const key of PREFER) {
    const value = data[key];
    if (typeof value === "string" && value.startsWith("http")) found.push({ key, url: value });
  }
  if (found.length === 0) {
    for (const key of Object.keys(data)) {
      if (key.startsWith("url") || key.startsWith("cache")) {
        const value = data[key];
        if (typeof value === "string" && value.startsWith("http")) found.push({ key, url: value });
      }
    }
  }
  return found;
}

async function sizeOf(url: string): Promise<number> {
  try {
    const probe = await fetch(url, { headers: { Range: "bytes=0-0", "User-Agent": UA } });
    const cr = probe.headers.get("Content-Range");
    if (cr) {
      const total = cr.split("/")[1];
      const parsed = Number(total);
      if (Number.isFinite(parsed)) return parsed;
    }
    const length = probe.headers.get("Content-Length");
    if (length) return Number(length) || 0;
  } catch {
    /* probe failed */
  }
  return 0;
}

export default async (request: Request) => {
  const requestUrl = new URL(request.url);
  const isInfo = requestUrl.pathname === "/dl/info";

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

  const data = findPlayerData(json);
  let formats = data ? collectFormats(data) : [];
  if (formats.length === 0) {
    const matches = JSON.stringify(json).match(/https:\/\/vkvd[^"\\]+/g) || [];
    const url = matches.find((u) => !u.includes(".m3u8") && !u.includes(".mpd")) || matches[0] || "";
    if (url) formats = [{ key: "auto", url }];
  }
  if (formats.length === 0) return new Response("Video unavailable", { status: 404 });

  if (isInfo) {
    const single = formats.length === 1;
    const list: { key: string; label: string; badge: string; bytes: number }[] = [];
    for (const format of formats) {
      list.push({
        key: format.key,
        label: single ? "Оригинальное качество (4K)" : LABELS[format.key] || "Доступное качество",
        badge: single ? "4K" : BADGES[format.key] || "HD",
        bytes: await sizeOf(format.url),
      });
    }
    return new Response(JSON.stringify(list), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const wanted = requestUrl.searchParams.get("q");
  let selected = "";
  if (wanted) {
    const exact = formats.find((f) => f.key === wanted || f.key === "url" + wanted);
    selected = exact ? exact.url : "";
  }
  if (!selected) selected = formats[0].url;

  const range = request.headers.get("range");
  const upstreamHeaders: Record<string, string> = { "User-Agent": UA };
  if (range) upstreamHeaders["Range"] = range;
  const upstream = await fetch(selected, { headers: upstreamHeaders });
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