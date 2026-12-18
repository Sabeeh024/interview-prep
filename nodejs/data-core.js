/* Node.js — Core topics data (TL;DR, gotchas, Q&A, revision cards).
   Writing style: ASD-STE100 (short sentences, active voice, one idea per sentence). */
Object.assign(IP.data, {

  /* ===================== 01 ===================== */
  "intro": {
    time: "10 min",
    keywords: "v8 libuv runtime single thread reactor epoll kqueue iocp bindings jit ignition turbofan maglev",
    tldr: `<p>Node.js is a <b>runtime</b>. It runs JavaScript outside the browser.</p>
      <p>It has two main parts: <b>V8</b> runs your JavaScript, and <b>libuv</b> does the I/O and the event loop.</p>
      <p>Your JavaScript runs on <b>one thread</b>. Slow I/O does not wait on that thread. The OS or a thread pool does the I/O.</p>`,
    gotchas: [
      `"Node is single-threaded" is only half correct. <b>Your JS</b> runs on one thread. Node also uses the libuv thread pool, V8 GC threads and optional worker threads.`,
      `Node is not a language and not a framework. It is a runtime. Express is a framework on top of Node.`,
      `Node is good for I/O-bound work. It is bad for CPU-bound work on the main thread, because one long calculation stops all other requests.`,
      `<code>process.exit()</code> stops the process immediately. Writes to <code>process.stdout</code> can be lost when stdout is a pipe. Set <code>process.exitCode</code> and let the process end naturally.`,
      `The process stays alive while a <b>ref'd</b> handle exists (a server, a timer, a socket). Call <code>.unref()</code> on a handle so that it does not keep the process alive.`
    ],
    qa: [
      { q: "What is Node.js? Explain it in 30 seconds.",
        a: `<p>Node.js is a JavaScript runtime. It has 4 layers:</p>
          <ol><li><b>Your JS + Node core library</b> (<code>fs</code>, <code>http</code>, <code>stream</code>…).</li>
          <li><b>Bindings</b> (C++). They connect JS calls to native code.</li>
          <li><b>V8</b>. It compiles and runs JavaScript.</li>
          <li><b>libuv</b>. It gives the event loop, async I/O and a thread pool.</li></ol>
          <p>The model is event-driven and non-blocking. One thread can serve thousands of connections, because it never waits for I/O.</p>` },
      { q: "Is Node.js single-threaded?",
        a: `<p>The <b>JavaScript execution</b> is single-threaded. There is one call stack per event loop.</p>
          <p>But the process has more threads:</p>
          <ul><li>libuv thread pool (default 4 threads): <code>fs</code>, <code>dns.lookup</code>, some <code>crypto</code>, <code>zlib</code>.</li>
          <li>V8 background threads: garbage collection and JIT compilation.</li>
          <li><code>worker_threads</code>: you create these. Each has its own V8 isolate and event loop.</li></ul>
          <p>Network I/O does not use threads. It uses OS notification (epoll, kqueue, IOCP).</p>` },
      { q: "How does Node get high concurrency with only one JS thread?",
        a: `<p>It uses the <b>reactor pattern</b>.</p>
          <ol><li>Your code starts an I/O operation and registers a callback.</li>
          <li>libuv gives the operation to the OS (sockets) or to the thread pool (files).</li>
          <li>The JS thread continues with other work immediately.</li>
          <li>When the I/O completes, libuv puts the callback in a queue. The event loop runs it.</li></ol>
          <p>The thread never sleeps on one request. So one thread serves many requests. This works well only when each callback is short.</p>` },
      { q: "What happens when you run `node app.js`?",
        a: `<ol><li>Node starts V8 and creates an isolate and a context.</li>
          <li>Node creates the libuv event loop.</li>
          <li>Node runs its bootstrap code and sets up globals (<code>process</code>, <code>Buffer</code>…).</li>
          <li>Node loads <code>app.js</code> and runs all the synchronous code.</li>
          <li>Node drains <code>process.nextTick</code> callbacks and microtasks.</li>
          <li>Node enters the event loop. The loop continues while ref'd handles or pending requests exist.</li>
          <li>When nothing is left, Node emits <code>'beforeExit'</code>, then <code>'exit'</code>, and stops.</li></ol>` },
      { q: "How does V8 run JavaScript fast?",
        a: `<p>V8 uses a tiered JIT pipeline:</p>
          <ul><li><b>Ignition</b>: the interpreter. It makes bytecode and collects type feedback.</li>
          <li><b>Sparkplug</b>: a fast, non-optimizing baseline compiler.</li>
          <li><b>Maglev</b>: a mid-tier optimizing compiler.</li>
          <li><b>TurboFan</b>: the top-tier optimizing compiler for hot code.</li></ul>
          <p>Optimized code assumes stable types (hidden classes / shapes). If the types change, V8 <b>deoptimizes</b> back to bytecode. Keep object shapes stable and functions monomorphic for hot paths.</p>` },
      { q: "What is the difference between Node.js and browser JavaScript?",
        a: `<table><tr><th></th><th>Browser</th><th>Node.js</th></tr>
          <tr><td>APIs</td><td>DOM, window, fetch, localStorage</td><td>fs, net, process, Buffer, child_process (fetch since v18)</td></tr>
          <tr><td>Global object</td><td><code>window</code></td><td><code>global</code> (both have <code>globalThis</code>)</td></tr>
          <tr><td>Event loop</td><td>HTML spec, rendering steps</td><td>libuv phases, <code>setImmediate</code>, <code>nextTick</code></td></tr>
          <tr><td>Security</td><td>Sandbox</td><td>Full OS access (opt-in permission model exists)</td></tr>
          <tr><td>Modules</td><td>ESM</td><td>CommonJS and ESM</td></tr></table>` },
      { q: "When is Node.js a bad choice?",
        a: `<p>Node is a bad choice for heavy CPU work on the request path: video encoding, large image processing, big ML math, complex simulations.</p>
          <p>If you must use Node, move the CPU work to <code>worker_threads</code>, a separate service, or a native addon. Use Node for the I/O and orchestration part.</p>` },
      { q: "Name modern Node.js features that a senior engineer should know.",
        a: `<ul><li>Built-in <code>fetch</code>, <code>WebSocket</code> client, Web Streams, <code>AbortController</code>.</li>
          <li>Built-in test runner: <code>node --test</code> and <code>node:test</code>.</li>
          <li><code>node --watch</code> and <code>node --env-file=.env</code>.</li>
          <li>Permission model: <code>--permission</code> with <code>--allow-fs-read</code> and others.</li>
          <li>TypeScript type stripping: Node runs <code>.ts</code> files directly in recent versions (erasable syntax only).</li>
          <li><code>require(esm)</code> for synchronous ES modules.</li>
          <li><code>node:</code> prefix for core modules, for example <code>import fs from 'node:fs'</code>.</li></ul>` }
    ],
    revision: [
      `Node = <b>V8</b> (runs JS) + <b>libuv</b> (event loop, async I/O, thread pool) + C++ bindings + core library.`,
      `JS runs on <b>one thread</b>. I/O runs in the OS (network) or in the thread pool (files, DNS lookup, crypto, zlib).`,
      `Reactor pattern: start I/O → continue → callback goes to a queue → event loop runs it.`,
      `Good for I/O-bound work. Bad for CPU-bound work on the main thread.`,
      `Process exits when no ref'd handles and no pending requests remain. <code>unref()</code> removes a handle from this count.`,
      `V8 tiers: Ignition → Sparkplug → Maglev → TurboFan. Type changes cause deopt.`
    ]
  },

  /* ===================== 02 ===================== */
  "event-loop": {
    time: "20 min",
    keywords: "phases timers pending poll check close microtask nexttick setimmediate starvation libuv uv_run",
    tldr: `<p>The event loop is a loop in libuv. Each turn goes through <b>6 phases</b>: <b>timers → pending → idle/prepare → poll → check → close</b>.</p>
      <p>After <b>every single callback</b>, Node empties the <code>process.nextTick</code> queue first, then the Promise microtask queue.</p>
      <p>The <b>poll</b> phase waits for I/O. <code>setImmediate</code> runs in the <b>check</b> phase, directly after poll.</p>`,
    gotchas: [
      `<code>setTimeout(fn, 0)</code> vs <code>setImmediate(fn)</code> in the main module: the order is <b>not deterministic</b>. Inside an I/O callback, <code>setImmediate</code> always runs first.`,
      `Since Node 11, microtasks run after <b>each</b> timer or immediate callback, not after the whole phase. Old blog posts show the old behavior.`,
      `A recursive <code>process.nextTick</code> or a recursive promise chain <b>starves</b> the loop. I/O never runs. A recursive <code>setImmediate</code> does not starve it, because new immediates wait for the next turn.`,
      `<code>setTimeout(fn, 0)</code> is really <code>setTimeout(fn, 1)</code>. A timer gives a <b>minimum</b> delay, not an exact delay.`,
      `The microtask queues are <b>not</b> a libuv phase. Node runs them between callbacks.`
    ],
    qa: [
      { q: "Name the phases of the Node.js event loop in order. What runs in each?",
        a: `<ol><li><b>timers</b>: callbacks of expired <code>setTimeout</code> / <code>setInterval</code>.</li>
          <li><b>pending callbacks</b>: some system I/O callbacks that were deferred from the last turn (for example some TCP errors).</li>
          <li><b>idle, prepare</b>: internal use only.</li>
          <li><b>poll</b>: gets new I/O events and runs their callbacks. The loop can <b>block here</b> and wait.</li>
          <li><b>check</b>: <code>setImmediate</code> callbacks.</li>
          <li><b>close callbacks</b>: for example <code>socket.on('close')</code>.</li></ol>
          <p>Between each callback: drain <code>nextTick</code> queue, then drain the Promise microtask queue.</p>` },
      { q: "How long does the poll phase wait?",
        a: `<p>libuv calculates a timeout:</p>
          <ul><li>If <code>setImmediate</code> callbacks are pending → timeout 0. It does not wait.</li>
          <li>Else, if timers exist → wait until the nearest timer expires.</li>
          <li>Else, if active handles exist → wait without limit for I/O.</li>
          <li>If the loop has nothing to do → the loop ends.</li></ul>` },
      { q: "Why is the order of setTimeout(0) and setImmediate random in the main module?",
        a: `<p>A timer of 0 ms becomes 1 ms. When the loop enters the timers phase, it checks the clock.</p>
          <ul><li>If 1 ms has already passed (slow start), the timer runs first.</li>
          <li>If not, the loop goes to poll, then check, and the immediate runs first.</li></ul>
          <p>This depends on process performance, so it is not deterministic. Inside an I/O callback, you are in the poll phase. The next phase is check. So <code>setImmediate</code> always runs first there.</p>` },
      { q: "What is the difference between process.nextTick and queueMicrotask?",
        a: `<p>Both run before the event loop continues. But they use different queues.</p>
          <ul><li><code>process.nextTick</code> queue is drained <b>first</b>. It is Node-specific.</li>
          <li><code>queueMicrotask</code> and Promise callbacks use the V8 microtask queue. It is drained <b>second</b>.</li></ul>
          <p>Node docs recommend <code>queueMicrotask</code> for most new code. Use <code>nextTick</code> when you must run before any promise callback, for example to emit an event after the constructor returns.</p>` },
      { q: "What is event loop starvation? Show an example.",
        a: `<pre><code>function loop() { process.nextTick(loop); }
loop(); // I/O, timers and immediates never run again</code></pre>
          <p>The nextTick queue never becomes empty, so the loop never goes to the next phase. The same happens with an endless promise chain. Use <code>setImmediate</code> to split long work. It lets I/O run between chunks.</p>` },
      { q: "How is the Node.js event loop different from the browser event loop?",
        a: `<ul><li>Browser: one macrotask, then all microtasks, then maybe render. No phases.</li>
          <li>Node: libuv phases. Each phase has its own queue.</li>
          <li>Node has <code>process.nextTick</code> and <code>setImmediate</code>. Browsers do not.</li>
          <li>Since Node 11, microtask timing between timers matches the browser (after each callback).</li></ul>` },
      { q: "How does Node implement timers efficiently?",
        a: `<p>Node groups timers by duration into lists. libuv keeps the timer handles in a <b>min-heap</b> by expiry time. The loop only checks the nearest expiry. So 1 million timers with the same duration cost very little per turn.</p>` },
      { q: "Does an `await` block the event loop?",
        a: `<p>No. <code>await</code> pauses only the current async function. The function returns control to the caller. The rest of the function runs later as a microtask, when the awaited promise settles.</p>
          <p>But CPU work before or after the <code>await</code> still runs on the main thread. <code>await</code> does not move CPU work to another thread.</p>` }
    ],
    revision: [
      `Phases: <b>timers → pending → idle/prepare → poll → check → close</b>. Memory aid: "<b>T</b>ired <b>P</b>eople <b>I</b>gnore <b>P</b>oor <b>C</b>offee <b>C</b>ups".`,
      `After <b>each</b> callback: drain <code>nextTick</code> queue → drain Promise microtasks → repeat until both are empty.`,
      `Poll waits for I/O. It does not wait if immediates are pending. It waits only until the nearest timer.`,
      `Main module: <code>setTimeout 0</code> vs <code>setImmediate</code> = random. Inside I/O callback: immediate first.`,
      `Recursive nextTick / promises = starvation. Recursive setImmediate = safe.`
    ]
  },

  /* ===================== 03 ===================== */
  "task-order": {
    time: "15 min",
    keywords: "output order quiz nexttick promise then settimeout setimmediate await microtask macrotask esm",
    tldr: `<p>Priority order: <b>sync code → nextTick → Promise microtasks → timers → (I/O) → setImmediate → close</b>.</p>
      <p>Each <code>await</code> makes the rest of the function a new microtask.</p>
      <p>In an <b>ES module</b>, top-level Promise callbacks run <b>before</b> nextTick callbacks.</p>`,
    gotchas: [
      `In an ES module (<code>.mjs</code> or <code>"type":"module"</code>), the module code itself runs inside a microtask. So <code>Promise.then</code> runs before <code>process.nextTick</code> at top level. In CommonJS, nextTick runs first.`,
      `A nextTick scheduled <b>inside</b> a Promise callback runs after the current microtask queue is empty, not immediately.`,
      `<code>async function f(){ return promise }</code> adds extra microtask ticks compared to <code>return await promise</code> in old engines. Do not depend on exact tick counts across Node versions.`,
      `The code inside <code>new Promise(executor)</code> runs <b>synchronously</b>. Only <code>.then</code> callbacks are async.`,
      `Code after <code>await</code> in an async function is async, but code <b>before</b> the first <code>await</code> runs synchronously.`
    ],
    qa: [
      { q: "What is the output? (classic)",
        a: `<pre><code>console.log('1');
setTimeout(() => console.log('2'), 0);
setImmediate(() => console.log('3'));
Promise.resolve().then(() => console.log('4'));
process.nextTick(() => console.log('5'));
console.log('6');</code></pre>
          <p><b>1, 6, 5, 4</b>, then <b>2 and 3 in any order</b> (CommonJS). Sync first. Then nextTick. Then promises. Then timers vs check race.</p>` },
      { q: "What is the output when the code is inside fs.readFile callback?",
        a: `<pre><code>fs.readFile(__filename, () => {
  setTimeout(() => console.log('timeout'), 0);
  setImmediate(() => console.log('immediate'));
});</code></pre>
          <p>Always <b>immediate, timeout</b>. The callback runs in the poll phase. Check comes next. Timers come in the next turn.</p>` },
      { q: "Where does an async function stop being synchronous?",
        a: `<pre><code>async function f() { console.log('A'); await null; console.log('B'); }
f(); console.log('C');</code></pre>
          <p>Output: <b>A, C, B</b>. The body runs synchronously until the first <code>await</code>. The rest becomes a microtask.</p>` },
      { q: "What is the output? (nextTick inside promise)",
        a: `<pre><code>Promise.resolve().then(() => {
  console.log('p1');
  process.nextTick(() => console.log('tick'));
}).then(() => console.log('p2'));
Promise.resolve().then(() => console.log('p3'));</code></pre>
          <p><b>p1, p3, p2, tick</b>. Node is draining the microtask queue. A new nextTick waits until the microtask queue is empty. <code>p2</code> was queued while the microtask queue was still running, so it runs first.</p>` },
      { q: "Why does the order of nextTick vs Promise change in ESM?",
        a: `<p>Node loads an ES module asynchronously. The evaluation of module code runs as part of a promise job. Node drains the V8 microtask queue first after that job. So a top-level <code>.then</code> runs before a top-level <code>nextTick</code>.</p>
          <p>Lesson: do not write code that depends on nextTick vs microtask order.</p>` },
      { q: "Explain microtask vs macrotask in one answer.",
        a: `<ul><li><b>Microtask</b>: Promise reactions, <code>queueMicrotask</code>, (Node) <code>nextTick</code>. Runs after the current callback, before the loop continues. The whole queue drains.</li>
          <li><b>Macrotask</b> (task): timers, I/O callbacks, <code>setImmediate</code>. One callback at a time, scheduled by the event loop phases.</li></ul>` }
    ],
    revision: [
      `Order (CJS): <b>sync → nextTick → promise → timers → poll(I/O) → check(setImmediate) → close</b>.`,
      `Promise executor = sync. <code>.then</code> = microtask.`,
      `Async function = sync until the first <code>await</code>.`,
      `ESM top level: promise before nextTick.`,
      `In I/O callback: setImmediate before setTimeout 0. In main module: random.`
    ]
  },

  /* ===================== 04 ===================== */
  "blocking": {
    time: "10 min",
    keywords: "blocking sync readfilesync cpu json.parse regex redos partition setimmediate worker monitoreventloopdelay",
    tldr: `<p><b>Blocking</b> means the JS thread is busy, so the event loop cannot run any other callback.</p>
      <p>One blocking call of 200 ms adds 200 ms to <b>every</b> request that waits during that time.</p>
      <p>Fix: use async APIs, split CPU work into chunks, or move it to a <code>worker_thread</code>.</p>`,
    gotchas: [
      `<code>async</code> does not make CPU code non-blocking. <code>async function f(){ heavyLoop() }</code> still blocks.`,
      `<code>JSON.parse</code> / <code>JSON.stringify</code> on a 50 MB payload blocks for a long time. Limit body size or stream-parse.`,
      `A bad regex can block for minutes (ReDoS). Test user-facing regexes for catastrophic backtracking.`,
      `<code>*Sync</code> APIs are fine at <b>startup</b> (read config). They are bad inside a request handler.`,
      `<code>crypto.pbkdf2Sync</code>, <code>zlib.gzipSync</code> and <code>bcrypt</code> sync variants block the main thread.`
    ],
    qa: [
      { q: "What operations block the event loop?",
        a: `<ul><li>Sync APIs: <code>fs.readFileSync</code>, <code>crypto.*Sync</code>, <code>zlib.*Sync</code>, <code>child_process.execSync</code>.</li>
          <li>CPU-heavy JS: big loops, sort of large arrays, image math.</li>
          <li><code>JSON.parse</code>/<code>stringify</code> of large objects.</li>
          <li>Catastrophic regex backtracking.</li>
          <li>Large synchronous template rendering.</li></ul>` },
      { q: "How do you detect a blocked event loop in production?",
        a: `<ul><li><code>perf_hooks.monitorEventLoopDelay()</code>: a histogram of loop delay. Alert on p99.</li>
          <li><code>performance.eventLoopUtilization()</code> (ELU): the ratio of busy time. Near 1 means saturated.</li>
          <li>Symptoms: all endpoints become slow together, health checks time out, p99 latency jumps.</li>
          <li>Find the cause with <code>--cpu-prof</code>, a flame graph (0x, clinic flame) or the inspector.</li></ul>` },
      { q: "How do you run CPU-heavy work without blocking?",
        a: `<ol><li><b>worker_threads</b> with a pool (for example Piscina). Best for real CPU work.</li>
          <li><b>Partition</b>: do the work in chunks and yield with <code>setImmediate</code> between chunks. Total time is longer, but other requests can run.</li>
          <li><b>Offload</b> to another service or queue (for example a job queue with separate workers).</li>
          <li>Use a <b>native</b> async API that runs in the thread pool (for example <code>crypto.pbkdf2</code> instead of <code>pbkdf2Sync</code>).</li></ol>` },
      { q: "Why does setImmediate work for partitioning but process.nextTick does not?",
        a: `<p><code>setImmediate</code> puts the next chunk in the check phase of the next turn. The poll phase runs before it, so I/O callbacks get a chance.</p>
          <p><code>process.nextTick</code> runs the next chunk before the loop continues. I/O never gets a chance. It still blocks.</p>` },
      { q: "A health check endpoint times out under load, but CPU is only 25% on a 4-core machine. Why?",
        a: `<p>The Node process uses one core for JS. 25% on 4 cores = one core at 100%. The main thread is saturated. The event loop cannot answer the health check.</p>
          <p>Fix: find the hot code (profile), move CPU work off the main thread, and run more processes (cluster or more containers).</p>` }
    ],
    revision: [
      `Blocking = JS thread busy → no callback can run → all requests wait.`,
      `<code>async</code> ≠ non-blocking for CPU work.`,
      `Fixes: async APIs, chunk + <code>setImmediate</code>, <code>worker_threads</code>, offload service.`,
      `Detect: <code>monitorEventLoopDelay</code>, ELU, CPU profile.`,
      `Sync APIs are OK at startup only.`
    ]
  },

  /* ===================== 05 ===================== */
  "threadpool": {
    time: "12 min",
    keywords: "uv_threadpool_size thread pool fs dns.lookup crypto pbkdf2 scrypt zlib epoll kqueue iocp c-ares",
    tldr: `<p>libuv has a <b>thread pool</b> of <b>4 threads</b> by default (<code>UV_THREADPOOL_SIZE</code>, max 1024).</p>
      <p>It runs <b>fs</b>, <b>dns.lookup</b>, async <b>crypto</b> (pbkdf2, scrypt, randomBytes…) and async <b>zlib</b>.</p>
      <p><b>Network I/O does not use the pool.</b> It uses OS event notification (epoll / kqueue / IOCP).</p>`,
    gotchas: [
      `<code>dns.lookup</code> (used by <code>http.get</code> by default) uses the thread pool. Slow DNS can fill the pool and make <code>fs</code> calls slow too.`,
      `<code>dns.resolve*</code> does not use the pool. It uses c-ares and does network DNS queries directly.`,
      `Set <code>UV_THREADPOOL_SIZE</code> before the pool starts. The safe way is an environment variable when you start the process.`,
      `The pool is <b>shared by the whole process</b>, including all worker threads.`,
      `A bigger pool does not help if you have fewer CPU cores than CPU-heavy tasks. It helps most for blocking I/O like slow disks or DNS.`
    ],
    qa: [
      { q: "Which Node APIs use the libuv thread pool?",
        a: `<ul><li>All async <code>fs</code> APIs except <code>fs.watch</code>-style APIs that use OS notifications.</li>
          <li><code>dns.lookup()</code> (it calls <code>getaddrinfo</code>, which is blocking).</li>
          <li>Async <code>crypto</code>: <code>pbkdf2</code>, <code>scrypt</code>, <code>randomBytes</code>, <code>randomFill</code>, <code>generateKeyPair</code>.</li>
          <li>Async <code>zlib</code> (except the <code>*Sync</code> variants).</li>
          <li>Native addons that use <code>uv_queue_work</code>.</li></ul>` },
      { q: "Why does network I/O not need threads?",
        a: `<p>Sockets support <b>non-blocking mode</b>. The OS tells libuv when a socket is ready (epoll on Linux, kqueue on macOS, IOCP on Windows). One thread can watch thousands of sockets.</p>
          <p>Regular files on most OSes do not have a good non-blocking readiness API. So libuv uses threads for files.</p>` },
      { q: "You call crypto.pbkdf2 8 times at once. Each call takes 1 s of CPU. The machine has 8 cores. How long does it take?",
        a: `<p>About <b>2 s</b> with the default pool of 4. The first 4 calls run in parallel (≈1 s), then the next 4 (≈1 s).</p>
          <p>With <code>UV_THREADPOOL_SIZE=8</code>, it takes about <b>1 s</b>. With 8 threads but only 4 cores, it still takes about 2 s.</p>` },
      { q: "How do you change the thread pool size, and what are the risks?",
        a: `<pre><code>UV_THREADPOOL_SIZE=16 node server.js</code></pre>
          <p>Risks: more memory (each thread has a stack), more context switches, and CPU contention with the main thread. Measure with a load test. Do not set it to a large number by default.</p>` },
      { q: "Do worker_threads have their own libuv thread pool?",
        a: `<p>No. Each worker has its own event loop and V8 isolate. But the libuv thread pool is <b>global to the process</b>. All workers share the same pool.</p>` }
    ],
    revision: [
      `Pool: <b>4 threads</b> default, <code>UV_THREADPOOL_SIZE</code> (max 1024), set by env at startup.`,
      `Pool users: <b>fs, dns.lookup, crypto (async), zlib (async)</b>, addons.`,
      `Not pool: TCP/UDP/HTTP sockets, pipes, timers, <code>dns.resolve</code>. These use epoll / kqueue / IOCP.`,
      `Pool is shared across the whole process and all workers.`,
      `N tasks, pool size P → about ceil(N / P) rounds (if enough cores).`
    ]
  },

  /* ===================== 06 ===================== */
  "modules": {
    time: "20 min",
    keywords: "require import commonjs esm module wrapper cache resolution node_modules exports field conditional cycle live binding require(esm) import.meta dual package",
    tldr: `<p><b>CommonJS</b>: <code>require()</code> is synchronous, dynamic, and returns a copy of <code>module.exports</code>. Modules are cached by resolved file path.</p>
      <p><b>ESM</b>: <code>import</code> is static, async-loaded, has <b>live bindings</b>, strict mode, and top-level <code>await</code>.</p>
      <p>The <code>"exports"</code> field in <code>package.json</code> defines the public entry points of a package.</p>`,
    gotchas: [
      `<code>exports = {...}</code> does nothing useful. It replaces the local variable only. Use <code>module.exports = {...}</code>.`,
      `The require cache key is the <b>resolved absolute path</b>. Two copies of a package in different <code>node_modules</code> folders are two different modules (two singletons).`,
      `In a CommonJS cycle, <code>require()</code> returns a <b>partially filled</b> exports object.`,
      `ESM has no <code>__dirname</code> or <code>require</code>. Use <code>import.meta.dirname</code> / <code>import.meta.filename</code> (Node 20.11+), or <code>createRequire(import.meta.url)</code>.`,
      `ESM relative imports need the <b>file extension</b>: <code>import './util.js'</code>, not <code>'./util'</code>.`,
      `<code>require(esm)</code> works in recent Node for ESM without top-level <code>await</code>. With top-level <code>await</code>, you must use <code>await import()</code>.`
    ],
    qa: [
      { q: "What is the CommonJS module wrapper?",
        a: `<p>Node wraps each CJS file in a function before it runs it:</p>
          <pre><code>(function (exports, require, module, __filename, __dirname) {
  // your file
});</code></pre>
          <p>This gives each file its own scope. It is also the source of the "globals" <code>require</code>, <code>module</code> and <code>__dirname</code>.</p>` },
      { q: "Explain the require() resolution algorithm.",
        a: `<ol><li><b>Core module</b>? (<code>fs</code>, <code>node:fs</code>) → return it.</li>
          <li>Starts with <code>./</code>, <code>../</code> or <code>/</code>? → try the file as is, then <code>.js</code>, <code>.json</code>, <code>.node</code>. Then try it as a directory: <code>package.json</code> "main", then <code>index.js</code>.</li>
          <li>Else it is a <b>package name</b> → look in <code>./node_modules</code>, then <code>../node_modules</code>, up to the root. Use the package's <code>"exports"</code> (or <code>"main"</code>).</li>
          <li>Not found → throw <code>MODULE_NOT_FOUND</code>.</li></ol>
          <p>Use <code>require.resolve('x')</code> to see the result.</p>` },
      { q: "How does module caching work? How do you reload a module?",
        a: `<p>After the first load, the module is stored in <code>require.cache</code> by its resolved path. Later <code>require()</code> calls return the same <code>module.exports</code> object. So a module acts like a singleton.</p>
          <p>To reload: <code>delete require.cache[require.resolve('./x')]</code>. Do not do this in production. ESM has no public cache API.</p>` },
      { q: "What happens with circular dependencies in CommonJS and in ESM?",
        a: `<p><b>CJS</b>: a.js requires b.js, and b.js requires a.js. b.js gets the <b>unfinished</b> exports of a.js (often <code>{}</code>). Values added later are missing if b copied them.</p>
          <p><b>ESM</b>: bindings are <b>live</b>. The import points to the variable, not a copy. Access before initialization throws a <code>ReferenceError</code> (TDZ). Access later, for example inside a function, works.</p>
          <p>Fix: move shared code to a third module, or require inside a function.</p>` },
      { q: "List the key differences between CommonJS and ESM.",
        a: `<table><tr><th></th><th>CommonJS</th><th>ESM</th></tr>
          <tr><td>Syntax</td><td><code>require</code> / <code>module.exports</code></td><td><code>import</code> / <code>export</code></td></tr>
          <tr><td>Loading</td><td>Synchronous</td><td>Async (parse → link → evaluate)</td></tr>
          <tr><td>Analysis</td><td>Dynamic (require anywhere)</td><td>Static (tree-shaking possible)</td></tr>
          <tr><td>Exports</td><td>Value copy of the exports object</td><td>Live bindings</td></tr>
          <tr><td>Top-level await</td><td>No</td><td>Yes</td></tr>
          <tr><td>Strict mode</td><td>Opt-in</td><td>Always</td></tr>
          <tr><td><code>this</code> at top</td><td><code>module.exports</code></td><td><code>undefined</code></td></tr>
          <tr><td>File signal</td><td><code>.cjs</code> or default</td><td><code>.mjs</code> or <code>"type":"module"</code></td></tr></table>` },
      { q: "How do CommonJS and ESM interoperate?",
        a: `<ul><li><b>ESM imports CJS</b>: always works. The default import is <code>module.exports</code>. Named imports work when Node can detect them by static analysis (cjs-module-lexer).</li>
          <li><b>CJS requires ESM</b>: recent Node supports <code>require(esm)</code> if the ESM graph has no top-level <code>await</code>. Otherwise use <code>await import('x')</code>.</li></ul>` },
      { q: "What is the 'exports' field in package.json and why use it?",
        a: `<pre><code>{
  "exports": {
    ".": { "import": "./dist/index.mjs", "require": "./dist/index.cjs" },
    "./utils": "./dist/utils.js"
  }
}</code></pre>
          <ul><li>It <b>encapsulates</b> the package. Users cannot import internal files that are not listed.</li>
          <li><b>Conditional exports</b> give different files for <code>import</code>, <code>require</code>, <code>node</code>, <code>browser</code>, <code>types</code>.</li>
          <li>It takes priority over <code>"main"</code>.</li></ul>` },
      { q: "What is the dual package hazard?",
        a: `<p>A package ships both a CJS build and an ESM build. One part of the app loads the CJS build, and another part loads the ESM build. Now two copies of the module exist. State is split, and <code>instanceof</code> checks fail.</p>
          <p>Fix: make one build a thin wrapper around the other, or keep state in a single shared file.</p>` }
    ],
    revision: [
      `CJS: sync, dynamic, wrapper function, <code>module.exports</code>, cache by resolved path.`,
      `ESM: static, async load, live bindings, strict, TLA, needs file extensions, <code>import.meta.dirname</code>.`,
      `Resolution: core → relative file (+.js/.json/.node) → dir (main/index) → node_modules walk up.`,
      `Cycles: CJS gives partial exports. ESM gives TDZ error if used too early.`,
      `<code>"exports"</code> = public API + conditional builds. Beats <code>"main"</code>.`,
      `ESM→CJS import: OK. CJS→ESM: <code>require(esm)</code> if no TLA, else <code>import()</code>.`
    ]
  },

  /* ===================== 07 ===================== */
  "async": {
    time: "20 min",
    keywords: "callback hell error-first zalgo promise states all allsettled race any async await unhandled rejection abortcontroller promisify concurrency limit for await",
    tldr: `<p><b>Callbacks</b>: error-first <code>(err, data)</code>. Problems: nesting and unclear error flow.</p>
      <p><b>Promises</b>: an object for a future value. States: pending → fulfilled or rejected (one time only).</p>
      <p><b>async/await</b>: syntax on top of promises. Use <code>try/catch</code>. Use <code>Promise.all</code> for parallel work.</p>`,
    gotchas: [
      `<code>array.forEach(async x => await f(x))</code> does not wait. <code>forEach</code> ignores the returned promises. Use <code>for...of</code> (sequential) or <code>Promise.all(arr.map(f))</code> (parallel).`,
      `Two <code>await</code> lines in a row run <b>sequentially</b>. Start both promises first, then await <code>Promise.all</code>.`,
      `An unhandled promise rejection <b>crashes the process</b> since Node 15 (default mode <code>throw</code>).`,
      `<code>Promise.all</code> rejects on the first failure, but the other operations <b>keep running</b>. Promises are not cancellable.`,
      `<code>return promise</code> inside <code>try</code> does not catch its rejection. Use <code>return await promise</code> inside <code>try/catch</code>.`,
      `Do not mix sync and async callback calls in one API ("releasing Zalgo"). Always call back async.`
    ],
    qa: [
      { q: "What is the error-first callback convention?",
        a: `<pre><code>fs.readFile('a.txt', (err, data) => {
  if (err) return handle(err);
  use(data);
});</code></pre>
          <p>The first argument is an error or <code>null</code>. Results come after it. You must check the error first. You must call the callback exactly once.</p>` },
      { q: "What is 'releasing Zalgo'?",
        a: `<p>An API that calls its callback synchronously sometimes and asynchronously at other times. The caller cannot know the order of execution. This causes subtle bugs.</p>
          <p>Fix: always defer, for example with <code>process.nextTick(cb, ...)</code> or <code>queueMicrotask</code>, when the result is already available.</p>` },
      { q: "Compare Promise.all, allSettled, race, and any.",
        a: `<table><tr><th>Method</th><th>Fulfills when</th><th>Rejects when</th></tr>
          <tr><td><code>all</code></td><td>All fulfill (array of values)</td><td>The first rejection</td></tr>
          <tr><td><code>allSettled</code></td><td>All settle (array of {status, value/reason})</td><td>Never</td></tr>
          <tr><td><code>race</code></td><td>The first one settles with a value</td><td>The first one settles with an error</td></tr>
          <tr><td><code>any</code></td><td>The first fulfillment</td><td>All reject (<code>AggregateError</code>)</td></tr></table>
          <p>Use the interactive tool on this page to see each one.</p>` },
      { q: "How do you limit concurrency (for example 10 requests at a time from 10,000 URLs)?",
        a: `<pre><code>async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;           // safe: JS is single-threaded
      results[idx] = await fn(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}</code></pre>
          <p>Libraries: <code>p-limit</code>, <code>p-map</code>. For streams: <code>stream.Readable.from(items).map(fn, { concurrency: 10 })</code>.</p>` },
      { q: "How do you cancel an async operation in Node?",
        a: `<p>Use <code>AbortController</code>. Many APIs accept a <code>signal</code>: <code>fetch</code>, <code>fs.readFile</code>, <code>timers/promises</code>, <code>events.once</code>, <code>stream.pipeline</code>, <code>child_process</code>.</p>
          <pre><code>const ac = new AbortController();
setTimeout(() => ac.abort(), 2000);
await fetch(url, { signal: ac.signal }); // throws AbortError after 2 s
// shortcut:
await fetch(url, { signal: AbortSignal.timeout(2000) });</code></pre>` },
      { q: "How do you handle unhandled rejections and why does it matter?",
        a: `<p>Since Node 15, an unhandled rejection throws and <b>crashes</b> the process. This is safer than hidden failures.</p>
          <ul><li>Always <code>await</code> or <code>.catch()</code> every promise.</li>
          <li>Add <code>process.on('unhandledRejection', ...)</code> for <b>logging</b>, then exit and let the process manager restart.</li>
          <li>Flag: <code>--unhandled-rejections=strict|warn|none|throw</code>.</li></ul>` },
      { q: "How does async/await work under the hood?",
        a: `<p>An async function returns a promise. At each <code>await</code>, V8 suspends the function and saves its state (like a generator). When the awaited promise settles, V8 resumes the function as a microtask. A thrown error becomes a rejection of the returned promise.</p>` },
      { q: "How do you convert a callback API to promises?",
        a: `<pre><code>const { promisify } = require('node:util');
const sleep = promisify(setTimeout);
const readFile = promisify(fs.readFile);
// Better: use the built-in promise APIs
const fsp = require('node:fs/promises');
const { setTimeout: sleep2 } = require('node:timers/promises');</code></pre>
          <p>For events: <code>await events.once(emitter, 'ready')</code>. For a manual promise: <code>Promise.withResolvers()</code>.</p>` }
    ],
    revision: [
      `Callback: <code>(err, data)</code>, check err first, call exactly once, never sync-and-async (Zalgo).`,
      `Promise: pending → fulfilled/rejected, once. <code>.then</code> = microtask.`,
      `<code>all</code> = all or first error · <code>allSettled</code> = never rejects · <code>race</code> = first settle · <code>any</code> = first success.`,
      `Parallel: start first, await <code>Promise.all</code>. <code>forEach</code> + async = bug.`,
      `Unhandled rejection = crash (Node 15+). Use <code>return await</code> inside try.`,
      `Cancel with <code>AbortController</code> / <code>AbortSignal.timeout()</code>.`
    ]
  }
});
