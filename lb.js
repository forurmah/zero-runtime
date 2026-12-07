// Tiny load balancer for zero-downtime deploys. No dependencies.
const http = require("http");

const PORT = Number(process.env.PORT) || 8000;
const SERVERS = (process.env.SERVERS || "localhost:3001,localhost:3002").split(",").map((s) => {
  const [host, port] = s.trim().split(":");
  return { host, port: Number(port), name: s.trim() };
});
const healthy = new Set(SERVERS);
let counter = 0;

// Health check: every 2s, ask each server "are you up?"
setInterval(() => {
  for (const server of SERVERS) {
    const req = http.get({ host: server.host, port: server.port, path: "/health", timeout: 1000 }, (res) => {
      res.resume();
      res.statusCode < 500 ? healthy.add(server) : healthy.delete(server);
    });
    req.on("timeout", () => req.destroy());
    req.on("error", () => healthy.delete(server));
  }
}, 2000);

// Round-robin over healthy servers we haven't tried yet for this request
function nextServer(tried) {
  const alive = SERVERS.filter((s) => healthy.has(s) && !tried.has(s));
  return alive.length ? alive[counter++ % alive.length] : null;
}

function forward(server, req, body) {
  return new Promise((resolve, reject) => {
    const upstream = http.request(
      { host: server.host, port: server.port, method: req.method, path: req.url, headers: req.headers, timeout: 5000 },
      resolve
    );
    upstream.on("timeout", () => upstream.destroy(new Error("timeout")));
    upstream.on("error", reject);
    upstream.end(body);
  });
}

http.createServer((req, res) => {
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", async () => {
    const body = Buffer.concat(chunks);
    const tried = new Set();
    let server;
    while ((server = nextServer(tried))) {
      tried.add(server);
      try {
        const reply = await forward(server, req, body);
        res.writeHead(reply.statusCode, reply.headers);
        return reply.pipe(res);
      } catch (err) {
        healthy.delete(server);
        const safeToRetry = err.code === "ECONNREFUSED" || ["GET", "HEAD"].includes(req.method);
        if (!safeToRetry) break;
      }
    }
    res.writeHead(502);
    res.end("No healthy server\n");
  });
}).listen(PORT, () => console.log(`Load balancer on :${PORT} -> ${SERVERS.map((s) => s.name).join(", ")}`));