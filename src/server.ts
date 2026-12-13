import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config, modeBanner } from "./config.js";
import { reportToJson, runDueDiligence } from "./agent.js";

const webDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "web");

function send(res: import("node:http").ServerResponse, status: number, body: string, type = "text/plain; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(body);
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
      const html = await readFile(path.join(webDir, "index.html"), "utf8");
      return send(res, 200, html, "text/html; charset=utf-8");
    }

    if (req.method === "GET" && url.pathname === "/api/health") {
      return send(
        res,
        200,
        JSON.stringify({ ok: true, mode: config.dataMode, banner: modeBanner() }, null, 2),
        "application/json; charset=utf-8",
      );
    }

    if (req.method === "GET" && url.pathname === "/api/dd") {
      const q = (url.searchParams.get("q") ?? "").trim();
      if (!q) return send(res, 400, JSON.stringify({ error: "missing q" }), "application/json; charset=utf-8");
      const report = await runDueDiligence(q);
      return send(res, 200, reportToJson(report), "application/json; charset=utf-8");
    }

    return send(res, 404, "not found");
  } catch (err) {
    return send(res, 500, JSON.stringify({ error: String(err) }), "application/json; charset=utf-8");
  }
});

server.listen(config.port, () => {
  console.log(modeBanner());
  console.log(`Solana DD Scout UI on http://127.0.0.1:${config.port}`);
});
