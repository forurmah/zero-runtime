# Usage: bash demo.sh   (needs Node.js 18+ and curl)
cd "$(dirname "$0")"
waitup() { until curl -s "localhost:$1/health" >/dev/null; do sleep 0.2; done; }
cleanup() { kill $(jobs -p) 2>/dev/null; }
trap cleanup EXIT

echo "1) Normal deploy: one app, stop it and start the new version"
node app.js 3001 >/dev/null & A=$!; waitup 3001
node loadtest.js http://localhost:3001 15 & LT=$!
sleep 3; kill $A; node app.js 3001 >/dev/null & A=$!     # the "deploy"
wait $LT; kill $A; sleep 1

echo "2) Rolling deploy: two copies behind lb.js, restart one at a time"
node app.js 3001 >/dev/null & A=$!; node app.js 3002 >/dev/null & B=$!
waitup 3001; waitup 3002
SERVERS=localhost:3001,localhost:3002 node lb.js >/dev/null & LB=$!; sleep 0.5
node loadtest.js http://localhost:8000 15 & LT=$!
sleep 3
kill $A; node app.js 3001 >/dev/null & A=$!; waitup 3001; sleep 2.5   # wait so lb.js sees it's back
kill $B; node app.js 3002 >/dev/null & B=$!; waitup 3002
wait $LT