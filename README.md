# zero-downtime-lb

Most small apps go down every time you deploy them. You stop the old version, start the new one, and for a few seconds every user gets an error.

This is a tiny load balancer (one file, no dependencies) that fixes that. Run two copies of your app behind it, restart them one at a time, and users never notice.

## The result

Same app, same traffic (~50 requests/second for 15 seconds), one deploy:

| Deploy method | Failed requests |
|---|---|
| Normal: stop the app, start the new version | [your number] (about 20%) |
| Rolling: two copies behind `lb.js`, restart one at a time | [your number] (0) |

Run it yourself:
- **Visual demo:** `node visual-demo.js`, open http://localhost:4000 and press **Deploy**. Both setups restart at the same moment, and every request shows up as a square.
- **Terminal demo:** `bash demo.sh`

## Use it in your own project

1. Copy `lb.js` into your project. It has no dependencies.
2. Add a `/health` route to your app that returns 200 when it's ready.
3. Run two copies of your app on different ports, then start the load balancer:
   ```bash
   PORT=3001 node server.js
   PORT=3002 node server.js
   SERVERS=localhost:3001,localhost:3002 PORT=8000 node lb.js
   ```
4. Point your users (or your reverse proxy) at port 8000.
5. To deploy: restart copy 1 and wait until its `/health` works plus 2 seconds, then restart copy 2.

## How it works

1. **Round-robin:** each request goes to the next healthy copy.
2. **Health checks:** every 2 seconds, it calls `/health` on each copy and stops sending traffic to any that don't answer.
3. **Safe retries:** if a request fails, it tries the other copy, but only when that's safe:
   - **Connection refused:** the app never received the request, so any request can be retried, even a payment.
   - **Any other error:** only GET and HEAD requests are retried. A POST might have already run, and retrying it could charge someone twice.

## What I learned

- **A health check tells you a server *was* alive, not that it *is* alive.** Retries cover the gap between a crash and the next check.
- **"Connection refused" is the one error where retrying is always safe.** The request never reached the app.
- **The deploy order matters.** If you restart copy 2 before the load balancer knows copy 1 is back, both are down at once.
- [Add one thing in your own words: what surprised or confused you.]

## Limitations

This is a small, readable tool, not a replacement for nginx or a cloud load balancer:

- Requests that are mid-way through when you stop an app can still fail. Use graceful shutdown in your app to avoid this.
- Request bodies are held in memory, so it's not meant for large file uploads.
- No HTTPS (put it behind your existing reverse proxy or use it on an internal network).
- Round-robin ignores how busy each copy is.

## Files

| File | What it is |
|---|---|
| `lb.js` | The load balancer |
| `app.js` | A stand-in app that takes 3 seconds to start, like a real one |
| `loadtest.js` | Sends ~50 requests/second and counts failures |
| `demo.sh` | Runs both experiments in the terminal |
| `visual-demo.js` | Runs both side by side in your browser |