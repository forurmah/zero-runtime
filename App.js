const http = require("http");
const PORT = Number(process.argv[2]) || 3001;
const BOOT_MS = Number(process.env.BOOT_MS) || 3000;

setTimeout(() => {
  http.createServer((req, res) => {
    if (req.url === "/health") return res.end("ok");
    res.end(`hello from app on :${PORT}\n`);
  }).listen(PORT, () => console.log(`App ready on :${PORT}`));
}, BOOT_MS);