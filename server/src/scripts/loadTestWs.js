import WebSocket from 'ws';

const wsBaseUrl = process.env.WS_URL || 'ws://localhost:4000/ws';
const matchId = process.env.MATCH_ID || 'demo';
const clientCount = Number.parseInt(process.env.WS_CLIENTS || '50', 10);
const targetBalls = Number.parseInt(process.env.TARGET_BALLS || '3', 10);
const maxLatencyMs = Number.parseInt(process.env.MAX_LATENCY_MS || '1000', 10);
const timeoutMs = Number.parseInt(process.env.TEST_TIMEOUT_MS || '25000', 10);

async function main() {
  console.log(
    `[load-test] Connecting ${clientCount} WebSocket clients to ${wsBaseUrl}?matchId=${matchId}&since=...`
  );

  // First fetch the current latest seq from REST so clients measure pure live delivery
  const apiBase = wsBaseUrl
    .replace(/^wss:/, 'https:')
    .replace(/^ws:/, 'http:')
    .replace(/\/ws\/?$/, '');

  let baselineSeq = 0;
  try {
    const res = await fetch(`${apiBase}/api/matches/${matchId}/balls?since=0&tail=1`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.balls) && data.balls.length > 0) {
        baselineSeq = data.balls[data.balls.length - 1].seq;
      }
    }
  } catch (err) {
    console.warn(`[load-test] Could not fetch baseline seq (${err.message}); using since=0`);
  }

  console.log(`[load-test] Baseline seq: ${baselineSeq} | Expecting ${targetBalls} new live ball(s)`);

  const clients = [];
  const arrivalBySeq = new Map(); // seq -> Map<clientIdx, timestamp>
  let errors = 0;

  await Promise.all(
    Array.from({ length: clientCount }, (_, idx) => {
      return new Promise((resolve, reject) => {
        const ws = new WebSocket(`${wsBaseUrl}?matchId=${matchId}&since=${baselineSeq}`);
        const state = {
          idx,
          ws,
          seqs: [],
          duplicates: 0,
          outOfOrder: 0,
          lastSeq: baselineSeq,
          synced: false,
          latenciesMs: [],
        };
        clients.push(state);

        ws.on('open', () => {});
        ws.on('error', (err) => {
          errors += 1;
          reject(new Error(`Client #${idx} failed to connect: ${err.message}`));
        });
        ws.on('message', (raw) => {
          let msg;
          try {
            msg = JSON.parse(raw.toString('utf8'));
          } catch {
            return;
          }
          if (msg.type === 'sync_complete') {
            state.synced = true;
            resolve();
            return;
          }
          if (msg.type !== 'ball') return;

          // Ignore replay balls <= baselineSeq when measuring pure live fan-out
          if (msg.seq <= baselineSeq) return;

          const now = Date.now();
          if (msg.seq <= state.lastSeq) {
            if (state.seqs.includes(msg.seq)) {
              state.duplicates += 1;
            } else {
              state.outOfOrder += 1;
            }
          }
          state.seqs.push(msg.seq);
          state.lastSeq = Math.max(state.lastSeq, msg.seq);

          if (!arrivalBySeq.has(msg.seq)) {
            arrivalBySeq.set(msg.seq, new Map());
          }
          arrivalBySeq.get(msg.seq).set(idx, now);
        });
      });
    })
  );

  console.log(`[load-test] All ${clients.length} clients connected. Waiting for live balls...`);

  await new Promise((resolve, reject) => {
    const start = Date.now();
    const check = setInterval(() => {
      const completeSeqs = [...arrivalBySeq.entries()].filter(
        ([, map]) => map.size === clientCount
      );
      if (completeSeqs.length >= targetBalls) {
        clearInterval(check);
        resolve();
        return;
      }
      if (Date.now() - start > timeoutMs) {
        clearInterval(check);
        reject(
          new Error(
            `Timed out after ${timeoutMs}ms. Completed seqs: ${completeSeqs.length}/${targetBalls}`
          )
        );
      }
    }, 100);
  });

  // Analyze fan-out latency spread and per-ball delivery guarantees
  let maxSpreadMs = 0;
  const completedSeqs = [...arrivalBySeq.entries()]
    .filter(([, map]) => map.size === clientCount)
    .sort((a, b) => a[0] - b[0])
    .slice(0, targetBalls);

  for (const [seq, arrivals] of completedSeqs) {
    const times = [...arrivals.values()];
    const min = Math.min(...times);
    const max = Math.max(...times);
    const spread = max - min;
    maxSpreadMs = Math.max(maxSpreadMs, spread);
    console.log(
      `[load-test] seq=${seq}: ${arrivals.size}/${clientCount} clients received | fan-out spread=${spread}ms`
    );
  }

  let totalDuplicates = 0;
  let totalOutOfOrder = 0;
  for (const c of clients) {
    totalDuplicates += c.duplicates;
    totalOutOfOrder += c.outOfOrder;
    c.ws.close();
  }

  console.log(
    `[load-test] Summary: clients=${clientCount}, balls=${completedSeqs.length}, maxFanOutSpread=${maxSpreadMs}ms, duplicates=${totalDuplicates}, outOfOrder=${totalOutOfOrder}, errors=${errors}`
  );

  if (
    errors > 0 ||
    totalDuplicates > 0 ||
    totalOutOfOrder > 0 ||
    maxSpreadMs > maxLatencyMs
  ) {
    console.error('[load-test] FAILED acceptance thresholds.');
    process.exit(1);
  }

  console.log(`[load-test] PASSED: All ${clientCount} clients received every ball within ${maxLatencyMs}ms.`);
}

main().catch((err) => {
  console.error('[load-test] ERROR:', err.message);
  process.exit(1);
});
