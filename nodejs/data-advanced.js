/* Node.js — Advanced topics data. Style: ASD-STE100. */
Object.assign(IP.data, {

  /* ===================== 13 ===================== */
  "scaling": {
    time: "20 min",
    keywords: "cluster worker_threads child_process spawn exec execfile fork ipc sharedarraybuffer atomics postmessage transfer piscina round robin sticky session pm2 kubernetes",
    tldr: `<p><b>cluster</b>: many Node <b>processes</b> share one server port. Use it to use all CPU cores for a web server.</p>
      <p><b>worker_threads</b>: many <b>threads</b> in one process. Each has its own V8 isolate and event loop. Use them for CPU-heavy JS.</p>
      <p><b>child_process</b>: run <b>another program</b> (or another Node script with <code>fork</code>).</p>`,
    gotchas: [
      `Workers in <code>cluster</code> do not share memory. An in-memory cache or session store gives different results per worker. Use Redis or a database.`,
      `WebSockets / Socket.IO behind cluster need <b>sticky sessions</b> (or a shared adapter).`,
      `<code>worker_threads</code> do not make I/O faster. Node I/O is already async. Use them for CPU work.`,
      `Starting a worker costs time and memory (a new isolate). Use a <b>pool</b> (for example Piscina). Do not start one worker per request.`,
      `<code>exec()</code> runs a <b>shell</b>. User input in the command string = command injection. Use <code>execFile</code> / <code>spawn</code> with an argument array.`,
      `<code>exec</code> buffers all output (<code>maxBuffer</code> default 1 MiB). Large output fails. Use <code>spawn</code> to stream it.`,
      `In Kubernetes, the usual pattern is <b>one Node process per container</b> and horizontal scaling. Cluster inside a container is often not necessary.`
    ],
    qa: [
      { q: "cluster vs worker_threads vs child_process: when do you use each?",
        a: `<table><tr><th></th><th>cluster</th><th>worker_threads</th><th>child_process</th></tr>
          <tr><td>Unit</td><td>Process</td><td>Thread</td><td>Process</td></tr>
          <tr><td>Memory</td><td>Separate</td><td>Separate heap, can share <code>SharedArrayBuffer</code></td><td>Separate</td></tr>
          <tr><td>Communication</td><td>IPC messages</td><td><code>postMessage</code>, transfer, shared memory</td><td>stdio, IPC (<code>fork</code>)</td></tr>
          <tr><td>Use for</td><td>Scale an HTTP server across cores</td><td>CPU-heavy JS in the same app</td><td>Run external programs / scripts</td></tr>
          <tr><td>Crash isolation</td><td>Yes</td><td>Partial (same process)</td><td>Yes</td></tr></table>` },
      { q: "How does cluster share one port between processes?",
        a: `<p>The <b>primary</b> process creates the listening socket. By default (all platforms except Windows), the primary <b>accepts</b> connections and gives them to workers in <b>round-robin</b> order over IPC.</p>
          <p>The other mode: the primary shares the socket handle, and workers accept directly. The OS decides the distribution. This can be unbalanced.</p>` },
      { q: "How do worker threads communicate? How do you avoid copy costs?",
        a: `<ul><li><code>postMessage(value)</code>: the value is copied with the <b>structured clone</b> algorithm.</li>
          <li><code>postMessage(buf, [buf.buffer])</code>: <b>transfer</b> an <code>ArrayBuffer</code>. Zero copy. The sender loses access.</li>
          <li><code>SharedArrayBuffer</code>: both threads see the same memory. Use <code>Atomics</code> to synchronize.</li>
          <li><code>MessageChannel</code>: direct ports between any two threads.</li></ul>` },
      { q: "spawn vs exec vs execFile vs fork?",
        a: `<table><tr><th>API</th><th>Shell?</th><th>Output</th><th>Use</th></tr>
          <tr><td><code>spawn</code></td><td>No (option)</td><td>Streams</td><td>Long-running, big output</td></tr>
          <tr><td><code>exec</code></td><td><b>Yes</b></td><td>Buffered</td><td>Short shell commands with pipes, trusted input only</td></tr>
          <tr><td><code>execFile</code></td><td>No</td><td>Buffered</td><td>Run a binary with args safely</td></tr>
          <tr><td><code>fork</code></td><td>No</td><td>Streams + IPC channel</td><td>Run another Node script and send messages</td></tr></table>` },
      { q: "How do you do a zero-downtime restart with cluster?",
        a: `<ol><li>Primary starts a new worker.</li>
          <li>Wait for the <code>'listening'</code> event of the new worker.</li>
          <li>Send <code>disconnect()</code> to one old worker. It stops accepting and finishes active requests.</li>
          <li>Repeat for each worker.</li></ol>
          <p>PM2 does this with <code>pm2 reload</code>. In Kubernetes, rolling updates with readiness probes do the same job.</p>` },
      { q: "Design: an API must resize uploaded images. How do you scale it?",
        a: `<ul><li>Do not resize on the main thread.</li>
          <li>Small scale: a worker thread pool (Piscina) + a native library (sharp uses libvips threads).</li>
          <li>Large scale: upload to object storage, put a job in a queue (SQS, BullMQ), and process it in separate worker services. Return <code>202 Accepted</code> with a job ID.</li>
          <li>Scale the API and the workers independently.</li></ul>` }
    ],
    revision: [
      `cluster = processes + shared port (round-robin by primary). Web server on all cores.`,
      `worker_threads = threads, own isolate + loop. CPU work. Use a pool.`,
      `child_process: <code>spawn</code> stream · <code>exec</code> shell+buffer · <code>execFile</code> safe · <code>fork</code> Node+IPC.`,
      `No shared memory in cluster → Redis. WebSockets → sticky sessions.`,
      `Workers: structured clone · transfer (zero-copy) · SharedArrayBuffer + Atomics.`,
      `Containers: often 1 process per container + horizontal scale.`
    ]
  },

  /* ===================== 14 ===================== */
  "memory": {
    time: "20 min",
    keywords: "v8 heap new space old space scavenge mark sweep compact orinoco max-old-space-size heap snapshot leak closure cache listener rss heapused external weakmap weakref out of memory",
    tldr: `<p>An object is <b>live</b> while a variable (a <b>root</b>, or something a root points to) still reaches it. Otherwise it is <b>garbage</b>, and the GC frees it.</p>
      <p>New objects go to a small area (<b>new space</b>). Most die young. The <b>minor GC (Scavenge)</b> copies only the few live ones to the other half of new space and frees the rest in one step.</p>
      <p>Objects that survive 2 Scavenges move to a large area (<b>old space</b>). The <b>major GC (Mark-Sweep-Compact)</b> cleans it: it is slower and pauses the event loop a little.</p>
      <p>A <b>leak</b> = data you no longer need is still reachable, so no GC can free it.</p>`,
    gotchas: [
      `GC frees only <b>unreachable</b> objects. A forgotten reference in a global Map is a leak, even if you never use it again.`,
      `<code>heapUsed</code> is small but RSS is large? Look at <code>external</code> / <code>arrayBuffers</code> (Buffers) or native memory.`,
      `In a container, set <code>--max-old-space-size</code> below the container memory limit (for example 75%). Otherwise the kernel can OOM-kill the process before V8 runs a full GC.`,
      `A <code>setInterval</code> that is never cleared keeps its closure (and everything it references) alive.`,
      `Memory that grows and then becomes flat is often normal (caches warm up, heap grows). A leak keeps growing after each GC.`,
      `<code>WeakRef</code> / <code>FinalizationRegistry</code> timing is not guaranteed. Do not use them for program logic.`
    ],
    qa: [
      { q: "Describe the structure of the V8 heap.",
        a: `<ul><li><b>New space</b> (young generation): two semi-spaces (from / to). New objects go here. Small (a few MB to tens of MB).</li>
          <li><b>Old space</b>: objects that survived. Large.</li>
          <li><b>Large object space</b>: objects bigger than a page. GC never moves them.</li>
          <li><b>Code space</b>: compiled JIT code.</li></ul>
          <p>Outside the heap: Buffers / ArrayBuffers (external), native addon memory, thread stacks.</p>` },
      { q: "How does Scavenge (minor GC) work?",
        a: `<ol><li>V8 starts from the roots and references from old space (remembered set).</li>
          <li>It copies each live object from <b>from-space</b> to <b>to-space</b> (Cheney algorithm).</li>
          <li>Objects that already survived once go to <b>old space</b> (promotion).</li>
          <li>From-space and to-space swap. Everything left in the old from-space is garbage.</li></ol>
          <p>Cost depends on the number of <b>live</b> objects, not dead ones. So it is fast when most objects die young.</p>` },
      { q: "How does Mark-Sweep-Compact (major GC) work?",
        a: `<ul><li><b>Mark</b>: find all reachable objects from roots. V8 does most marking concurrently on helper threads (Orinoco), with incremental steps on the main thread.</li>
          <li><b>Sweep</b>: add the memory of dead objects to free lists. Done lazily and concurrently.</li>
          <li><b>Compact</b>: move live objects together to reduce fragmentation (on some pages only).</li></ul>` },
      { q: "What are common causes of memory leaks in Node?",
        a: `<ol><li>Unbounded caches in a Map or object (no size limit, no TTL). Use an LRU.</li>
          <li>Event listeners added per request and never removed.</li>
          <li>Timers (<code>setInterval</code>) not cleared.</li>
          <li>Closures that capture large objects.</li>
          <li>Global variables, including accidental globals.</li>
          <li>Promises that never settle and hold references.</li>
          <li>Large Buffers kept alive by small slices.</li></ol>` },
      { q: "How do you find a memory leak in production?",
        a: `<ol><li>Confirm the trend: <code>heapUsed</code> grows after each GC over hours (metrics).</li>
          <li>Take heap snapshots: <code>v8.writeHeapSnapshot()</code>, <code>--heapsnapshot-signal=SIGUSR2</code>, or <code>--heapsnapshot-near-heap-limit=2</code>.</li>
          <li>Use the <b>3-snapshot technique</b>: snapshot, add load, snapshot, add load, snapshot. Compare. Objects that grow in each step are suspects.</li>
          <li>In Chrome DevTools: sort by <b>Retained size</b>. Follow the <b>retainers</b> path to the root.</li>
          <li>Fix, deploy, watch the metric.</li></ol>` },
      { q: "What do rss, heapTotal, heapUsed, external mean in process.memoryUsage()?",
        a: `<ul><li><b>rss</b>: all memory of the process in RAM (heap, stacks, code, native).</li>
          <li><b>heapTotal</b>: memory V8 reserved for the JS heap.</li>
          <li><b>heapUsed</b>: memory used by live JS objects (and not yet collected garbage).</li>
          <li><b>external</b>: memory of C++ objects linked to JS objects (Buffers).</li>
          <li><b>arrayBuffers</b>: part of external for ArrayBuffers and Buffers.</li></ul>` },
      { q: "What do WeakMap and WeakRef solve?",
        a: `<p><code>WeakMap</code>: keys are held <b>weakly</b>. When the key object has no other references, GC removes the entry. Good to attach metadata to objects without a leak.</p>
          <p><code>WeakRef</code>: a weak reference to one object. <code>deref()</code> returns the object or <code>undefined</code>. Useful for caches of large objects. Timing is not deterministic.</p>` }
    ],
    revision: [
      `Generational: young (Scavenge, copy, fast) → survive twice → old (Mark-Sweep-Compact).`,
      `Scavenge cost ∝ live objects. Most objects die young.`,
      `Major GC: concurrent marking + lazy sweeping + partial compaction (Orinoco).`,
      `Leaks: caches, listeners, timers, closures, globals, never-settled promises.`,
      `Find: heap snapshots × 3 → compare → retainers path.`,
      `Containers: <code>--max-old-space-size</code> ≈ 75% of limit. Check <code>external</code> for Buffers.`
    ]
  },

  /* ===================== 15 ===================== */
  "performance": {
    time: "15 min",
    keywords: "profiling flame graph cpu-prof clinic 0x autocannon event loop delay elu eventloodutilization perf_hooks hidden class monomorphic json pino caching n+1 opentelemetry",
    tldr: `<p><b>Measure first.</b> Do a load test, then profile. Do not guess.</p>
      <p>Key metrics: <b>event loop delay</b> (p99), <b>ELU</b> (busy ratio), latency p50/p99, throughput, memory, GC time.</p>
      <p>Find hot code with a <b>CPU profile / flame graph</b>. The widest bars at the top are the functions that use CPU.</p>`,
    gotchas: [
      `A <b>flame graph</b> x-axis is not time. It is the share of samples. Width = CPU cost.`,
      `Profile in conditions similar to production (same Node version, <code>NODE_ENV=production</code>, real data size).`,
      `Synchronous logging (<code>console.log</code> to a slow pipe or file) can be the bottleneck. Use an async logger like pino.`,
      `Average latency hides problems. Look at <b>p99</b>.`,
      `<code>delete obj.prop</code> on hot objects changes the hidden class and can make code slower. Set to <code>undefined</code> instead.`,
      `Most API latency comes from I/O (DB, network), not from JS. Check N+1 queries and missing indexes first.`
    ],
    qa: [
      { q: "An API is slow. Describe your process.",
        a: `<ol><li><b>Define</b> the goal: which endpoint, which percentile, what target.</li>
          <li><b>Reproduce</b> with a load test (autocannon, k6) on a production-like setup.</li>
          <li><b>Find the bottleneck type</b>: CPU (ELU near 1, high loop delay) or I/O wait (low CPU, slow DB / network).</li>
          <li>CPU → CPU profile / flame graph. I/O → tracing (OpenTelemetry), DB slow query log.</li>
          <li><b>Fix</b> the biggest item. <b>Measure again.</b> Repeat.</li></ol>` },
      { q: "What is Event Loop Utilization (ELU)?",
        a: `<p>ELU = time the loop is busy ÷ total time. Get it with <code>performance.eventLoopUtilization()</code>.</p>
          <p>It is a better saturation signal than CPU %. CPU % includes GC threads and the thread pool. ELU near 1 means the main thread has no free time. Add capacity or remove CPU work.</p>` },
      { q: "Which tools do you use to profile Node?",
        a: `<ul><li><code>node --cpu-prof app.js</code> → <code>.cpuprofile</code> file. Open in Chrome DevTools.</li>
          <li><code>node --inspect</code> → Chrome DevTools Performance / Memory tabs.</li>
          <li><code>0x</code> or <code>clinic flame</code> → flame graphs.</li>
          <li><code>clinic doctor</code> → diagnosis of the type of problem.</li>
          <li><code>node --prof</code> + <code>--prof-process</code> → V8 tick profiler.</li>
          <li>Linux <code>perf</code> with <code>--perf-basic-prof</code> for native frames.</li></ul>` },
      { q: "Give practical ways to make a Node API faster.",
        a: `<ul><li>Cache: in-memory LRU, Redis, HTTP caching (ETag, Cache-Control).</li>
          <li>Fix N+1 queries. Add indexes. Use connection pooling.</li>
          <li>Run independent I/O in parallel (<code>Promise.all</code>).</li>
          <li>Use HTTP keep-alive to upstream services.</li>
          <li>Fast JSON: schema-based serialization (Fastify / fast-json-stringify).</li>
          <li>Move compression and TLS to a reverse proxy or CDN.</li>
          <li>Stream large responses.</li>
          <li>Move CPU work to workers. Use all cores (more processes).</li></ul>` },
      { q: "What are hidden classes and why do they matter?",
        a: `<p>V8 gives objects with the same property layout the same <b>hidden class</b> (shape / map). Inline caches use the shape to access properties fast.</p>
          <p>If a function sees many shapes (megamorphic), property access becomes slow. Tips: initialize all properties in the constructor, in the same order. Do not add or <code>delete</code> properties later on hot objects.</p>` },
      { q: "How do you measure a specific code section?",
        a: `<pre><code>const { performance, PerformanceObserver } = require('node:perf_hooks');
performance.mark('a');
doWork();
performance.mark('b');
performance.measure('doWork', 'a', 'b');
// or simple:
const t0 = process.hrtime.bigint();
doWork();
console.log(Number(process.hrtime.bigint() - t0) / 1e6, 'ms');</code></pre>` }
    ],
    revision: [
      `Measure → profile → fix the biggest → measure again.`,
      `Signals: event loop delay p99, ELU, p99 latency, GC time.`,
      `Flame graph: width = CPU share. Look for wide plateaus at the top.`,
      `Tools: <code>--cpu-prof</code>, <code>--inspect</code>, clinic, 0x, autocannon, OpenTelemetry.`,
      `Usual wins: cache, fix N+1, parallel I/O, keep-alive, stream, workers.`,
      `V8: stable object shapes, avoid <code>delete</code> on hot objects.`
    ]
  },

  /* ===================== 16 ===================== */
  "express": {
    time: "25 min",
    keywords: "express middleware next error handler router app.use order body parser express 5 async errors headers sent fastify koa onion req res params query trust proxy keepalive 502 graceful shutdown validation zod supertest res.locals",
    tldr: `<p><b>Express</b> is a small framework on top of Node's <code>http</code> module. For each request, Node creates a request object (<code>req</code>) and a response object (<code>res</code>).</p>
      <p>A <b>middleware</b> is a function <code>(req, res, next)</code>. Express keeps all middleware and routes in one list and runs the matching ones <b>in the order you registered them</b>, with the same <code>req</code> and <code>res</code>.</p>
      <p>Each middleware must either <b>send a response</b> (<code>res.json()</code>) or call <code>next()</code> to run the next one. If it does neither, the request hangs.</p>
      <p><code>next(err)</code> (or a throw) skips normal middleware and goes to the <b>error middleware</b>: a function with 4 parameters <code>(err, req, res, next)</code>, registered last.</p>`,
    gotchas: [
      `Error middleware must have <b>4 parameters</b>. With 3, Express treats it as normal middleware.`,
      `Register error middleware <b>last</b>, after all routes.`,
      `Express 4 does <b>not</b> catch rejected promises in async handlers → unhandled rejection. Wrap handlers or use Express 5.`,
      `<code>ERR_HTTP_HEADERS_SENT</code> ("Cannot set headers after they are sent"): you sent two responses. Usually a missing <code>return</code> before <code>res.send</code>.`,
      `<code>express.json()</code> has a 100 KB body limit by default. Set it explicitly.`,
      `Express 5 changed path syntax: a wildcard needs a name, for example <code>/*splat</code>. Optional segments use braces <code>/{:id}</code>.`,
      `Route order: Express uses the first match. Put <code>/users/me</code> <b>before</b> <code>/users/:id</code>, or <code>me</code> becomes the id.`,
      `<code>req.params</code> and <code>req.query</code> values are <b>strings</b>. <code>req.params.id === 42</code> is always false.`,
      `Never keep per-request data in a module-level variable. Concurrent requests overwrite it. Use <code>req</code>, <code>res.locals</code> or <code>AsyncLocalStorage</code>.`,
      `Behind a load balancer, <code>req.ip</code> is the load balancer's IP until you set <code>app.set('trust proxy', 1)</code>.`,
      `Random 502s behind a load balancer: Node's <code>keepAliveTimeout</code> (5 s) is shorter than the load balancer's idle timeout. Set it higher.`
    ],
    qa: [
      { q: "What is middleware in Express? How does the chain work?",
        a: `<p>A function <code>(req, res, next)</code>. It can read and change <code>req</code>/<code>res</code>, end the response, or call <code>next()</code>.</p>
          <pre><code>app.use(logger);              // 1: all requests
app.use(express.json());      // 2: parse body
app.use('/api', auth);        // 3: only /api/*
app.get('/api/users', list);  // 4: route handler
app.use(notFound);            // 5: nothing matched → 404
app.use(errorHandler);        // 6: (err, req, res, next)</code></pre>
          <p>Use the simulator on this page to see the flow.</p>` },
      { q: "How do you handle async errors in Express 4?",
        a: `<pre><code>const wrap = fn => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

app.get('/user/:id', wrap(async (req, res) => {
  const user = await db.find(req.params.id); // reject → next(err)
  res.json(user);
}));</code></pre>
          <p>Or use <code>express-async-errors</code>. In <b>Express 5</b>, a rejected promise from a handler goes to <code>next(err)</code> automatically.</p>` },
      { q: "What does next('route') do?",
        a: `<p>It skips the remaining handlers of the <b>current route</b> and goes to the next matching route. It works only in <code>app.METHOD()</code> / <code>router.METHOD()</code> handlers, not in <code>app.use()</code>.</p>` },
      { q: "What is the difference between app.use and app.get?",
        a: `<ul><li><code>app.use(path, fn)</code>: matches all HTTP methods and any path that <b>starts with</b> <code>path</code>. It strips the prefix from <code>req.url</code>.</li>
          <li><code>app.get(path, fn)</code>: matches only GET and the <b>exact</b> path pattern.</li></ul>` },
      { q: "Express vs Fastify vs Koa?",
        a: `<ul><li><b>Express</b>: simple, huge ecosystem, linear middleware. Slower JSON handling.</li>
          <li><b>Fastify</b>: schema-based validation and serialization (fast), plugin encapsulation, hooks lifecycle, good TypeScript support. Much higher throughput.</li>
          <li><b>Koa</b>: async "onion" middleware: <code>await next()</code> lets code run before and after the next layer. Minimal core.</li>
          <li><b>NestJS</b>: an opinionated framework (DI, modules, decorators) on top of Express or Fastify.</li></ul>` },
      { q: "Design a production Express app structure.",
        a: `<ul><li>Layers: routes → controllers → services → repositories. No DB code in routes.</li>
          <li>Validation at the edge (zod / Joi / JSON schema).</li>
          <li>Central error handler with error classes and codes.</li>
          <li>Security middleware: <code>helmet</code>, CORS allow-list, rate limit, body size limits.</li>
          <li>Request ID + structured logging (pino), tracing (OpenTelemetry).</li>
          <li>Health and readiness endpoints. Graceful shutdown.</li>
          <li>Config from environment, validated at startup.</li></ul>` },
      { q: "How do you pass data from one middleware to the next?",
        a: `<p>Put it on <code>req</code> (for example <code>req.user</code>) or on <code>res.locals</code>. Both objects exist once per request, so requests cannot see each other's data.</p>
          <p>Do <b>not</b> use a module-level variable: Node handles many requests at the same time, and one request overwrites the value of another. To read request data deep in other code (a request ID in the logger), use <code>AsyncLocalStorage</code>.</p>` },
      { q: "What does app.set('trust proxy') do?",
        a: `<p>Behind a load balancer or nginx, the TCP connection comes from the proxy, so <code>req.ip</code> and <code>req.protocol</code> describe the proxy. With <code>trust proxy</code>, Express reads them from the <code>X-Forwarded-For</code> and <code>X-Forwarded-Proto</code> headers.</p>
          <p>Set the number of proxies (<code>1</code>), not <code>true</code>. With <code>true</code>, a client can send a fake <code>X-Forwarded-For</code> and get past IP-based rate limits.</p>` },
      { q: "Clients get random 502 errors behind an AWS load balancer. Why?",
        a: `<p>Node closes idle keep-alive connections after <code>keepAliveTimeout</code> (5 s by default). The load balancer keeps idle connections for 60 s. It sometimes sends a request on a connection that Node has just closed, and returns 502.</p>
          <pre><code>server.keepAliveTimeout = 65_000;  // higher than the load balancer's idle timeout
server.headersTimeout  = 66_000;  // a little higher than keepAliveTimeout</code></pre>` },
      { q: "How do you shut down an Express server gracefully?",
        a: `<pre><code>process.on('SIGTERM', () => {
  server.close(() => process.exit(0));                 // no new connections; finish current ones
  setTimeout(() => process.exit(1), 10_000).unref();   // force exit after 10 s
});</code></pre>
          <p>Kubernetes sends SIGTERM, waits (30 s by default), then kills the process. Also make the readiness check fail first, so the load balancer stops sending new requests. Close DB pools after the server closes.</p>` }
    ],
    revision: [
      `Middleware <code>(req, res, next)</code>, runs in registration order.`,
      `Each one: respond OR <code>next()</code>. Neither → request hangs.`,
      `<code>next(err)</code> → jumps to error middleware with <b>4 args</b>, registered <b>last</b>.`,
      `Express 4: wrap async handlers. Express 5: async errors handled.`,
      `Headers already sent = two responses → missing <code>return</code>.`,
      `Fastify = schemas + speed. Koa = onion <code>await next()</code>.`,
      `Fixed paths before <code>/:id</code>. Params and query are strings.`,
      `Per-request data on <code>req</code> / <code>res.locals</code>, never in module variables.`,
      `Production: <code>trust proxy</code>, helmet, CORS allow-list, body + rate limits, keepAliveTimeout &gt; LB idle, SIGTERM → <code>server.close()</code>.`
    ]
  },

  /* ===================== 17 ===================== */
  "security": {
    time: "20 min",
    keywords: "owasp prototype pollution redos regex injection sql nosql command injection ssrf path traversal xss csrf helmet rate limit jwt secrets npm audit supply chain ignore-scripts permission model eval vm",
    tldr: `<p>Never trust input. <b>Validate</b> it with a schema at the edge. Use <b>parameterized</b> queries. Never build shell commands from input.</p>
      <p>Node-specific risks: <b>prototype pollution</b>, <b>ReDoS</b>, <b>supply chain</b> (npm packages), and blocking the event loop (DoS).</p>
      <p>Defense in depth: helmet, rate limits, body size limits, least privilege, dependency scanning.</p>`,
    gotchas: [
      `<code>vm</code> is <b>not</b> a security sandbox. Do not run untrusted code with it.`,
      `MongoDB queries with raw JSON input allow operator injection: <code>{"password": {"$ne": null}}</code>. Validate types.`,
      `<code>JSON.parse</code> can create an own property named <code>__proto__</code>. A naive deep merge then writes to <code>Object.prototype</code>.`,
      `<code>jwt.verify</code> without a fixed <code>algorithms</code> list can allow algorithm confusion attacks.`,
      `<code>npm install</code> runs package <code>postinstall</code> scripts. A malicious package runs code on your CI. Consider <code>--ignore-scripts</code>.`,
      `Error responses with stack traces leak internals. Hide them in production.`
    ],
    qa: [
      { q: "What is prototype pollution? How do you prevent it?",
        a: `<p>An attacker sends a key like <code>__proto__</code> or <code>constructor.prototype</code>. A naive merge or set-by-path function writes it into <code>Object.prototype</code>. Now <b>every</b> object has the property, for example <code>isAdmin: true</code>.</p>
          <p>Prevent:</p><ul><li>Validate input with a strict schema (no unknown keys).</li>
          <li>Block the keys <code>__proto__</code>, <code>constructor</code>, <code>prototype</code> in merge code.</li>
          <li>Use <code>Object.create(null)</code> or <code>Map</code> for dictionaries.</li>
          <li><code>Object.freeze(Object.prototype)</code> or <code>--disable-proto=delete</code> (hardening).</li></ul>
          <p>Try the live demo on this page.</p>` },
      { q: "What is ReDoS?",
        a: `<p>Regular expression Denial of Service. A regex with nested quantifiers, for example <code>/^(a+)+$/</code>, needs exponential time on input like <code>"aaaa…a!"</code>. Node runs regexes on the main thread, so the whole server stops.</p>
          <p>Prevent: avoid nested quantifiers and overlapping alternatives, limit input length, use a linear-time engine (RE2) for user-supplied patterns, and test with tools like <code>safe-regex</code>.</p>` },
      { q: "How do you prevent SSRF?",
        a: `<p>Server-Side Request Forgery: the server fetches a URL that the user controls. The attacker targets internal services (for example the cloud metadata service <code>169.254.169.254</code>).</p>
          <ul><li>Use an allow-list of hosts.</li>
          <li>Resolve DNS and block private and link-local IP ranges. Check again after redirects. Pin the resolved IP (DNS rebinding).</li>
          <li>Disable redirects or validate each one.</li>
          <li>Network-level egress rules.</li></ul>` },
      { q: "How do you secure npm dependencies (supply chain)?",
        a: `<ul><li>Commit the lockfile. Use <code>npm ci</code> in CI.</li>
          <li>Run <code>npm audit</code> / Dependabot / Snyk / Socket.</li>
          <li>Use <code>--ignore-scripts</code> where possible.</li>
          <li>Check new packages: maintainers, downloads, typosquatting.</li>
          <li>Pin and review updates. Use <code>overrides</code> to patch transitive deps.</li>
          <li>Prefer packages with npm <b>provenance</b>.</li></ul>` },
      { q: "List HTTP-level security measures for a Node API.",
        a: `<ul><li><code>helmet</code>: security headers (CSP, HSTS, X-Content-Type-Options…).</li>
          <li>CORS with an explicit allow-list.</li>
          <li>Rate limiting (per IP / per user), with a shared store like Redis.</li>
          <li>Body size limits and request timeouts.</li>
          <li>Authentication: short-lived tokens, httpOnly + Secure + SameSite cookies.</li>
          <li>CSRF protection for cookie-based auth.</li>
          <li>TLS everywhere. Secrets in a secret manager, not in code.</li></ul>` },
      { q: "How do you store passwords?",
        a: `<p>Use a slow, salted hash: <b>argon2id</b> (preferred), <b>scrypt</b> (built into <code>crypto</code>), or <b>bcrypt</b>. Never use plain SHA-256 or MD5. Use the async API, because hashing is CPU work. Compare hashes with <code>crypto.timingSafeEqual</code> (the libraries do this).</p>` },
      { q: "What is the Node.js permission model?",
        a: `<p>An opt-in flag <code>--permission</code> restricts the process. Then you allow access explicitly: <code>--allow-fs-read=/app</code>, <code>--allow-fs-write=/tmp</code>, <code>--allow-child-process</code>, <code>--allow-worker</code>. It reduces the damage of a compromised dependency. It is not a full sandbox.</p>` }
    ],
    revision: [
      `Validate all input with a schema. Parameterized queries. No shell strings.`,
      `Prototype pollution: block <code>__proto__</code>/<code>constructor</code>, use <code>Map</code> / <code>Object.create(null)</code>.`,
      `ReDoS: no nested quantifiers, limit length, RE2.`,
      `SSRF: allow-list, block private IPs, check redirects.`,
      `Supply chain: lockfile + <code>npm ci</code>, audit, <code>--ignore-scripts</code>, provenance.`,
      `Passwords: argon2id / scrypt / bcrypt. <code>vm</code> ≠ sandbox.`
    ]
  },

  /* ===================== 18 ===================== */
  "npm": {
    time: "12 min",
    keywords: "semver caret tilde package-lock npm ci npx peerdependencies devdependencies workspaces overrides exports bin engines hoisting phantom dependency pnpm publish",
    tldr: `<p><b>semver</b>: MAJOR.MINOR.PATCH. <code>^1.2.3</code> = &lt;2.0.0. <code>~1.2.3</code> = &lt;1.3.0.</p>
      <p><b>package-lock.json</b> records the exact tree. <b><code>npm ci</code></b> installs exactly from it. Use it in CI.</p>
      <p><b>peerDependencies</b>: "the host app must provide this package" (plugins).</p>`,
    gotchas: [
      `<code>^0.2.3</code> means <code>&lt;0.3.0</code>, not <code>&lt;1.0.0</code>. For 0.x, the caret locks the minor version.`,
      `<code>npm install</code> can change the lockfile. <code>npm ci</code> never changes it and fails if it does not match <code>package.json</code>.`,
      `A <b>phantom dependency</b>: you import a package that is not in your <code>package.json</code>. It works only because of hoisting. pnpm blocks this.`,
      `<code>devDependencies</code> are not installed for consumers of your library. Do not put runtime deps there.`,
      `Without a <code>"files"</code> field or <code>.npmignore</code>, you can publish secrets or tests. Check with <code>npm pack --dry-run</code>.`
    ],
    qa: [
      { q: "Explain ^ and ~ in version ranges.",
        a: `<table><tr><th>Range</th><th>Means</th></tr>
          <tr><td><code>^1.2.3</code></td><td><code>&gt;=1.2.3 &lt;2.0.0</code></td></tr>
          <tr><td><code>^0.2.3</code></td><td><code>&gt;=0.2.3 &lt;0.3.0</code></td></tr>
          <tr><td><code>^0.0.3</code></td><td><code>&gt;=0.0.3 &lt;0.0.4</code></td></tr>
          <tr><td><code>~1.2.3</code></td><td><code>&gt;=1.2.3 &lt;1.3.0</code></td></tr>
          <tr><td><code>1.x</code></td><td><code>&gt;=1.0.0 &lt;2.0.0</code></td></tr>
          <tr><td><code>1.2.3</code></td><td>Exactly 1.2.3</td></tr></table>
          <p>Rule: the caret allows changes that do not modify the <b>left-most non-zero</b> number. Try the calculator on this page.</p>` },
      { q: "npm install vs npm ci?",
        a: `<ul><li><code>npm install</code>: resolves ranges, can update the lockfile, keeps existing <code>node_modules</code>.</li>
          <li><code>npm ci</code>: deletes <code>node_modules</code>, installs <b>exactly</b> the lockfile, fails on a mismatch. Fast and reproducible. Use in CI and Docker builds.</li></ul>` },
      { q: "dependencies vs devDependencies vs peerDependencies vs optionalDependencies?",
        a: `<ul><li><b>dependencies</b>: needed at runtime.</li>
          <li><b>devDependencies</b>: needed only to build and test (TypeScript, jest). Not installed for consumers or with <code>--omit=dev</code>.</li>
          <li><b>peerDependencies</b>: the host must provide it. Example: a React component library needs <code>react</code>, but must use the app's copy (one instance). npm 7+ installs peers automatically.</li>
          <li><b>optionalDependencies</b>: install failures are ignored (platform-specific binaries).</li></ul>` },
      { q: "What is npx?",
        a: `<p>It runs a package binary. It uses the local <code>node_modules/.bin</code> version if present. Otherwise it downloads the package to a cache and runs it. Example: <code>npx create-vite@latest</code>. Be careful: a typo can run a malicious package.</p>` },
      { q: "How do you force a version of a transitive dependency?",
        a: `<pre><code>{
  "overrides": {
    "minimist": "1.2.8",
    "some-lib": { "debug": "4.3.4" }
  }
}</code></pre>
          <p>npm uses <code>overrides</code>. Yarn uses <code>resolutions</code>. pnpm uses <code>pnpm.overrides</code>. Use it to patch a vulnerable sub-dependency quickly.</p>` },
      { q: "npm vs yarn vs pnpm?",
        a: `<ul><li><b>npm</b>: default, flat hoisted <code>node_modules</code>.</li>
          <li><b>pnpm</b>: content-addressable store + symlinks. Saves disk, fast, <b>strict</b> (no phantom deps). Good for monorepos.</li>
          <li><b>Yarn (Berry)</b>: Plug'n'Play option (no <code>node_modules</code>), zero-installs.</li></ul>` },
      { q: "What are workspaces?",
        a: `<p>A monorepo feature. One root <code>package.json</code> lists packages: <code>"workspaces": ["packages/*"]</code>. One install links them together. Run a script in one package: <code>npm run build -w packages/api</code>.</p>` }
    ],
    revision: [
      `<code>^</code> = keep left-most non-zero. <code>~</code> = keep minor. <code>^0.2.3</code> → <code>&lt;0.3.0</code>.`,
      `Lockfile = exact tree + integrity hashes. Commit it. <code>npm ci</code> in CI.`,
      `deps (runtime) · devDeps (build/test) · peerDeps (host provides, one instance) · optional.`,
      `<code>overrides</code> fixes transitive versions.`,
      `pnpm = strict, symlinks, no phantom deps.`,
      `Publish: <code>"files"</code> + <code>npm pack --dry-run</code>.`
    ]
  }
});
