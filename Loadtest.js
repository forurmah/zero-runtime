const http = require("http");
const target = process.argv[2] || "http://localhost:8000";
const seconds = Number(process.argv[3]) || 15;
let ok = 0, failed = 0;

const timer = setInterval(() => {
  http.get(target, (res) => {
    res.resume();
    res.statusCode === 200 ? ok++ : failed++;
  }).on("error", () => failed++);
}, 20);

setTimeout(() => {
  clearInterval(timer);
  setTimeout(() => {
    const total = ok + failed;
    console.log(`${total} requests | ${ok} ok | ${failed} failed (${((failed / total) * 100).toFixed(1)}%)`);
  }, 1000);
}, seconds * 1000);