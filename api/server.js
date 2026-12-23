const http = require("node:http");
const { Readable } = require("node:stream");

const VIDEO = "-244413977_456239017";

const PREFER = ["url2160", "url1440", "url1080", "url720", "url480", "url360", "url240", "url144"];

const BADGES = {
  url2160: "4K",
  url1440: "2K",
  url1080: "FHD",
  url720: "HD",
  url480: "480",
  url360: "360",
  url240: "240",
  url144: "144",
};

const LABELS = {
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

function findPlayerData(root) {
  const queue = [root];
  let steps = 0;
  while (queue.length > 0 && steps < 20000) {
    steps++;
    const cur = queue.shift();
    if (!cur || typeof cur !== "object") continue;
    const params = cur.params;
    if (Array.isArray(params) && params[0] && typeof params[0] === "object") {
      const first = params[0];
      if (Object.keys(first).some((key) => key.startsWith("url"))) return first;
    }
    for (const value of Object.values(cur)) {
      if (value && typeof value === "object") queue.push(value);
    }
  }
  return null;
}

function collectFormats(data) {
  const found = [];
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

async function sizeOf(url) {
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
  } catch (e) {
    /* probe failed */
  }
  return 0;
}

function sendText(res, status, text) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

async function handleDl(req, res, url) {
  const isInfo = url.pathname === "/dl/info";

  const body = new URLSearchParams({ act: "show", video: VIDEO, al: "1" });
  let apiResponse;
  try {
    apiResponse = await fetch("https://vk.com/al_video.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Referer": "https://vk.com/al_video.php",
        "X-Requested-With": "XMLHttpRequest",
        "User-Agent": UA,
      },
      body: body.toString(),
    });
  } catch (e) {
    sendText(res, 502, "Upstream error");
    return;
  }

  let json;
  try {
    json = await apiResponse.json();
  } catch (e) {
    sendText(res, 502, "Upstream error");
    return;
  }

  const data = findPlayerData(json);
  let formats = data ? collectFormats(data) : [];
  if (formats.length === 0) {
    const matches = JSON.stringify(json).match(/https:\/\/vkvd[^"\\]+/g) || [];
    const found = matches.find((u) => !u.includes(".m3u8") && !u.includes(".mpd")) || matches[0] || "";
    if (found) formats = [{ key: "auto", url: found }];
  }
  if (formats.length === 0) {
    sendText(res, 404, "Video unavailable");
    return;
  }

  if (isInfo) {
    const single = formats.length === 1;
    const sizes = await Promise.all(formats.map((f) => sizeOf(f.url)));
    const list = formats.map((format, i) => ({
      key: format.key,
      label: single ? "Оригинальное качество (4K)" : LABELS[format.key] || "Доступное качество",
      badge: single ? "4K" : BADGES[format.key] || "HD",
      bytes: sizes[i],
    }));
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    res.end(JSON.stringify(list));
    return;
  }

  const wanted = url.searchParams.get("q");
  let selected = "";
  if (wanted) {
    const exact = formats.find((f) => f.key === wanted || f.key === "url" + wanted);
    selected = exact ? exact.url : "";
  }
  if (!selected) selected = formats[0].url;

  const range = req.headers["range"];
  const upstreamHeaders = { "User-Agent": UA };
  if (range) upstreamHeaders["Range"] = range;

  let upstream;
  try {
    upstream = await fetch(selected, { headers: upstreamHeaders });
  } catch (e) {
    sendText(res, 502, "Upstream error");
    return;
  }
  if (!upstream.ok && upstream.status !== 206) {
    sendText(res, 502, "Upstream error");
    return;
  }

  const headers = {
    "Content-Type": upstream.headers.get("Content-Type") || "video/mp4",
    "Content-Disposition": 'attachment; filename="utrennik-21-12-2026.mp4"',
    "Accept-Ranges": "bytes",
  };
  const length = upstream.headers.get("Content-Length");
  if (length) headers["Content-Length"] = length;
  if (upstream.status === 206) {
    const cr = upstream.headers.get("Content-Range");
    if (cr) headers["Content-Range"] = cr;
  }
  res.writeHead(upstream.status, headers);
  Readable.fromWeb(upstream.body).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://" + (req.headers.host || "localhost"));
  if (url.pathname === "/dl" || url.pathname === "/dl/info") {
    handleDl(req, res, url).catch(() => {
      if (!res.headersSent) sendText(res, 502, "Upstream error");
    });
    return;
  }
  sendText(res, 404, "Not found");
});

server.listen(3012, "127.0.0.1", () => {
  console.log("DS-12 video download proxy listening on http://127.0.0.1:3012");
});