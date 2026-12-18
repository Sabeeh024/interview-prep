/* Node.js — Intermediate topics data. Style: ASD-STE100. */
Object.assign(IP.data, {

  /* ===================== 08 ===================== */
  "events": {
    time: "10 min",
    keywords: "eventemitter on once emit error listener maxlisteners memory leak prependlistener events.once events.on observer pub sub",
    tldr: `<p><code>EventEmitter</code> is the observer pattern. <code>on()</code> adds a listener. <code>emit()</code> calls the listeners.</p>
      <p><code>emit()</code> is <b>synchronous</b>. It calls all listeners in registration order before it returns.</p>
      <p>An <code>'error'</code> event with no listener <b>throws</b> and can crash the process.</p>`,
    gotchas: [
      `<code>emit()</code> is sync. A slow listener blocks the code that called <code>emit()</code>.`,
      `Emit <code>'error'</code> without a listener → Node throws the error.`,
      `<code>removeListener</code> needs the <b>same function reference</b>. An inline arrow function cannot be removed later.`,
      `"MaxListenersExceededWarning: 11 listeners" usually means a <b>leak</b>: you add a listener per request and never remove it. Do not just raise the limit.`,
      `With a regular function, <code>this</code> is the emitter. With an arrow function, <code>this</code> is not the emitter.`,
      `An event emitted in the constructor fires before the caller can add listeners. Use <code>process.nextTick</code> to emit it later.`
    ],
    qa: [
      { q: "Is EventEmitter.emit synchronous or asynchronous?",
        a: `<p><b>Synchronous.</b></p>
          <pre><code>const e = new EventEmitter();
e.on('x', () => console.log('listener'));
console.log('before');
e.emit('x');
console.log('after');
// before, listener, after</code></pre>
          <p>To make a listener async, use <code>setImmediate</code> or <code>queueMicrotask</code> inside the listener.</p>` },
      { q: "What happens if you emit 'error' and nobody listens?",
        a: `<p>Node throws the error (or a generic <code>ERR_UNHANDLED_ERROR</code> if the argument is not an Error). If nothing catches it, the process crashes. Always add an <code>'error'</code> listener to streams, sockets and custom emitters.</p>
          <p>Option: <code>events.errorMonitor</code> lets you observe errors without counting as a handler.</p>` },
      { q: "What does the 'possible EventEmitter memory leak detected' warning mean?",
        a: `<p>More than 10 listeners (the default) were added for one event on one emitter. Usually code adds a listener inside a loop or per request, and never removes it. Each listener keeps its closure alive, so memory grows.</p>
          <p>Fix: use <code>once()</code>, remove the listener on cleanup, or use <code>AbortSignal</code> with <code>events.on/once</code>. Raise <code>setMaxListeners</code> only when many listeners are really expected.</p>` },
      { q: "How do you wait for an event with async/await?",
        a: `<pre><code>const { once, on } = require('node:events');
const [conn] = await once(server, 'connection');     // one event

for await (const [msg] of on(emitter, 'message')) {   // many events
  handle(msg);
}</code></pre>
          <p><code>once()</code> rejects if <code>'error'</code> is emitted first.</p>` },
      { q: "What is the difference between on, once, prependListener?",
        a: `<ul><li><code>on</code>: add to the end of the list. Runs every time.</li>
          <li><code>once</code>: runs one time, then Node removes it.</li>
          <li><code>prependListener</code>: add to the <b>start</b> of the list.</li>
          <li><code>prependOnceListener</code>: start of list, one time.</li></ul>` },
      { q: "EventEmitter vs EventTarget in Node?",
        a: `<p><code>EventTarget</code> is the web standard API (<code>addEventListener</code>, <code>dispatchEvent</code>). Node supports it, for example in <code>AbortSignal</code>. <code>EventEmitter</code> is the Node API. It is faster and has more features (<code>prepend</code>, <code>error</code> behavior). Most Node core classes use <code>EventEmitter</code>.</p>` }
    ],
    revision: [
      `<code>emit</code> is <b>sync</b>, listeners run in order.`,
      `No <code>'error'</code> listener → throw → crash.`,
      `>10 listeners warning = probably a leak.`,
      `Remove needs the same function reference.`,
      `<code>events.once()</code> → promise. <code>events.on()</code> → async iterator.`
    ]
  },

  /* ===================== 09 ===================== */
  "streams": {
    time: "25 min",
    keywords: "readable writable duplex transform backpressure highwatermark drain pipe pipeline flowing paused objectmode async iterator finished",
    tldr: `<p>A stream processes data in <b>chunks</b>, so memory stays small even for huge data.</p>
      <p>4 types: <b>Readable</b>, <b>Writable</b>, <b>Duplex</b> (both, independent), <b>Transform</b> (output depends on input).</p>
      <p><b>Backpressure</b>: <code>write()</code> returns <code>false</code> when the buffer is above <code>highWaterMark</code>. Stop and wait for <code>'drain'</code>. <code>pipeline()</code> does this for you and also handles errors.</p>`,
    gotchas: [
      `<code>pipe()</code> handles backpressure but <b>not errors</b>. If one stream fails, the others are not destroyed (leak). Use <code>stream.pipeline()</code>.`,
      `Ignoring the return value of <code>write()</code> lets the buffer grow without limit → memory spike → OOM.`,
      `<code>highWaterMark</code> is a threshold, <b>not a hard limit</b>. Default: 64 KiB for byte streams in Node 22+ (16 KiB before), 16 objects in objectMode.`,
      `Adding a <code>'data'</code> listener switches a Readable to <b>flowing</b> mode. Data can be lost if no one reads it.`,
      `<code>'finish'</code> = Writable got all data (<code>end()</code> called and flushed). <code>'end'</code> = Readable has no more data. <code>'close'</code> = resource closed.`,
      `A UTF-8 character can be split between two chunks. Use <code>setEncoding('utf8')</code> or <code>StringDecoder</code>, not <code>chunk.toString()</code>.`
    ],
    qa: [
      { q: "Why use streams? Give a real example.",
        a: `<p>Without streams: <code>fs.readFile</code> loads a 2 GB file fully into memory. The process can crash.</p>
          <p>With streams: memory stays at about one <code>highWaterMark</code> per stage.</p>
          <pre><code>const { pipeline } = require('node:stream/promises');
await pipeline(
  fs.createReadStream('big.log'),
  zlib.createGzip(),
  fs.createWriteStream('big.log.gz')
);</code></pre>
          <p>Streams also give lower latency: the first byte goes out before the last byte comes in.</p>` },
      { q: "Explain backpressure in detail.",
        a: `<ol><li>The producer calls <code>writable.write(chunk)</code>.</li>
          <li>The Writable buffers the chunk. If the buffer size ≥ <code>highWaterMark</code>, <code>write()</code> returns <code>false</code>.</li>
          <li>The producer must <b>stop</b> writing.</li>
          <li>When the buffer empties, the Writable emits <code>'drain'</code>.</li>
          <li>The producer continues.</li></ol>
          <p>On the readable side: <code>push()</code> returns <code>false</code> when the read buffer is full. Node stops calling <code>_read()</code> until the consumer reads.</p>
          <p>See the simulator on this page.</p>` },
      { q: "pipe() vs pipeline() — which do you use?",
        a: `<p>Use <code>pipeline()</code> (or <code>stream/promises</code> version).</p>
          <ul><li>It forwards errors from <b>any</b> stage to one callback / rejected promise.</li>
          <li>It <b>destroys</b> all streams when one fails, so file descriptors and sockets do not leak.</li>
          <li>It accepts async generator functions as transform stages.</li>
          <li>It accepts an <code>AbortSignal</code>.</li></ul>` },
      { q: "What is the difference between Duplex and Transform?",
        a: `<p><b>Duplex</b>: the readable side and the writable side are independent. Example: a TCP socket. What you write goes to the network. What you read comes from the network.</p>
          <p><b>Transform</b>: a Duplex where the output is calculated from the input. Example: <code>zlib.createGzip()</code>, a CSV parser. You implement <code>_transform(chunk, enc, cb)</code> and optionally <code>_flush(cb)</code>.</p>` },
      { q: "What are flowing and paused modes?",
        a: `<ul><li><b>Paused</b> (default): you must call <code>read()</code>.</li>
          <li><b>Flowing</b>: data comes automatically via <code>'data'</code> events. Starts with <code>.on('data')</code>, <code>.pipe()</code> or <code>.resume()</code>.</li></ul>
          <p>Modern code: use <code>for await (const chunk of readable)</code>. It handles backpressure and errors automatically.</p>` },
      { q: "Write a Transform stream that converts text to upper case.",
        a: `<pre><code>const { Transform } = require('node:stream');
const upper = new Transform({
  transform(chunk, enc, cb) {
    cb(null, chunk.toString().toUpperCase());
  }
});
process.stdin.pipe(upper).pipe(process.stdout);
// Or with pipeline and an async generator:
await pipeline(process.stdin, async function* (src) {
  for await (const c of src) yield c.toString().toUpperCase();
}, process.stdout);</code></pre>` },
      { q: "How do you stream a large DB result or file to an HTTP response?",
        a: `<pre><code>app.get('/export', async (req, res) => {
  res.setHeader('Content-Type', 'text/csv');
  await pipeline(db.queryStream(sql), toCsv(), res);
});</code></pre>
          <p>The response is a Writable. Backpressure works end to end: if the client is slow, the DB cursor slows down. Memory stays flat.</p>` }
    ],
    revision: [
      `Types: Readable, Writable, Duplex (independent sides), Transform (output from input).`,
      `<code>write()</code> → <code>false</code> = stop, wait for <code>'drain'</code>.`,
      `<code>highWaterMark</code>: 64 KiB (Node 22+), 16 objects in objectMode. A threshold, not a limit.`,
      `Use <code>pipeline()</code>, not <code>pipe()</code>: errors + cleanup.`,
      `Modern read: <code>for await (const chunk of stream)</code>.`,
      `Events: <code>end</code> (readable done) · <code>finish</code> (writable done) · <code>close</code> (resource closed).`
    ]
  },

  /* ===================== 10 ===================== */
  "buffers": {
    time: "10 min",
    keywords: "buffer uint8array encoding utf8 base64 hex alloc allocunsafe pool slice subarray stringdecoder byte length",
    tldr: `<p>A <code>Buffer</code> is a fixed-size block of raw <b>bytes</b>. It is a subclass of <code>Uint8Array</code>.</p>
      <p>Its memory is <b>outside the V8 heap</b> (external memory).</p>
      <p><code>Buffer.alloc()</code> is safe (zero-filled). <code>Buffer.allocUnsafe()</code> is fast but can contain <b>old data</b>.</p>`,
    gotchas: [
      `<code>buf.length</code> is the number of <b>bytes</b>, not characters. <code>'é'</code> is 2 bytes in UTF-8. <code>'😀'</code> is 4 bytes.`,
      `<code>buf.slice()</code> / <code>subarray()</code> <b>share memory</b> with the original. A change in one is visible in the other.`,
      `A small slice of a big buffer keeps the <b>whole</b> big buffer alive. Copy with <code>Buffer.from(slice)</code> if you keep it long.`,
      `<code>Buffer.allocUnsafe()</code> can return memory with old secrets. Fill it fully before you send it anywhere.`,
      `<code>new Buffer()</code> is deprecated and unsafe. Use <code>Buffer.from</code> / <code>Buffer.alloc</code>.`,
      `Comparing secrets with <code>===</code> leaks timing. Use <code>crypto.timingSafeEqual(a, b)</code>.`
    ],
    qa: [
      { q: "Why does Node need Buffer when JS has strings?",
        a: `<p>JS strings are UTF-16 text. Files, sockets, images and crypto work with <b>raw bytes</b>. Buffer gives a fast, typed byte array that native code can use without copies.</p>` },
      { q: "alloc vs allocUnsafe vs from?",
        a: `<ul><li><code>Buffer.alloc(n)</code>: n bytes, filled with zeros. Safe.</li>
          <li><code>Buffer.allocUnsafe(n)</code>: n bytes, not initialized. Faster. Small sizes (&lt; 4 KiB) come from a shared 8 KiB <b>pool</b>.</li>
          <li><code>Buffer.from(x)</code>: copy from a string (with encoding), array, or another buffer. <code>Buffer.from(arrayBuffer)</code> <b>shares</b> memory.</li></ul>` },
      { q: "Where does Buffer memory live? How do you see it?",
        a: `<p>The bytes are in an <code>ArrayBuffer</code> backing store, outside the V8 JS heap. The small Buffer object is on the heap.</p>
          <p><code>process.memoryUsage()</code> shows it as <code>external</code> and <code>arrayBuffers</code>. A process can be at 2 GB RSS with a small <code>heapUsed</code> because of buffers.</p>` },
      { q: "How do you handle a multi-byte character split across two chunks?",
        a: `<pre><code>const { StringDecoder } = require('node:string_decoder');
const dec = new StringDecoder('utf8');
stream.on('data', chunk => out += dec.write(chunk));
stream.on('end', () => out += dec.end());
// or: stream.setEncoding('utf8')</code></pre>
          <p><code>chunk.toString()</code> on each chunk can produce the replacement character <code>�</code>.</p>` },
      { q: "Which encodings does Buffer support?",
        a: `<p><code>utf8</code> (default), <code>utf16le</code>, <code>latin1</code>, <code>base64</code>, <code>base64url</code>, <code>hex</code>, <code>ascii</code>. Example: <code>Buffer.from('hi').toString('base64')</code> → <code>aGk=</code>.</p>` }
    ],
    revision: [
      `Buffer = <code>Uint8Array</code> subclass, raw bytes, memory outside V8 heap (external).`,
      `<code>alloc</code> = safe zeros · <code>allocUnsafe</code> = fast, dirty, pooled for small sizes.`,
      `<code>length</code> = bytes, not characters.`,
      `<code>slice/subarray</code> share memory.`,
      `Use <code>StringDecoder</code> / <code>setEncoding</code> for text streams.`,
      `<code>timingSafeEqual</code> for secret compare.`
    ]
  },

  /* ===================== 11 ===================== */
  "core-modules": {
    time: "15 min",
    keywords: "fs promises readfile createreadstream path join resolve normalize http createserver keepalive keepalivetimeout headerstimeout load balancer 502 graceful shutdown emfile",
    tldr: `<p><b>fs</b> has 3 styles: sync, callback, and promise (<code>node:fs/promises</code>). Use streams for big files.</p>
      <p><b>path</b>: <code>join</code> joins segments. <code>resolve</code> makes an <b>absolute</b> path from right to left.</p>
      <p><b>http</b>: <code>req</code> is a Readable, <code>res</code> is a Writable. Know keep-alive and the server timeouts.</p>`,
    gotchas: [
      `<code>path.resolve('/a', '/b', 'c')</code> → <code>/b/c</code>. An absolute segment resets the result. <code>path.join('/a', '/b', 'c')</code> → <code>/a/b/c</code>.`,
      `Relative paths in <code>fs</code> are relative to <code>process.cwd()</code>, <b>not</b> to the file. Use <code>path.join(__dirname, ...)</code> or <code>import.meta.dirname</code>.`,
      `<code>server.keepAliveTimeout</code> (5 s default) shorter than the load balancer idle timeout (for example 60 s) causes random <b>502 errors</b>. Set it higher than the LB timeout.`,
      `<code>fs.exists</code> then <code>fs.open</code> is a race (TOCTOU). Just open and handle <code>ENOENT</code>.`,
      `<code>EMFILE: too many open files</code>: you open many files at once. Limit concurrency or raise <code>ulimit -n</code>.`,
      `<code>fs.watch</code> behavior differs by OS. Events can repeat or be missing.`
    ],
    qa: [
      { q: "path.join vs path.resolve?",
        a: `<ul><li><code>join</code>: joins all segments with the separator, then normalizes. Result can be relative.</li>
          <li><code>resolve</code>: processes from <b>right to left</b> until it makes an absolute path. If no segment is absolute, it starts from <code>process.cwd()</code>. Result is always absolute.</li></ul>
          <p>Use the playground on this page.</p>` },
      { q: "How do you prevent path traversal (../../etc/passwd)?",
        a: `<pre><code>const ROOT = path.resolve('uploads');
function safePath(userInput) {
  const p = path.resolve(ROOT, userInput);
  if (!p.startsWith(ROOT + path.sep)) throw new Error('Forbidden');
  return p;
}</code></pre>
          <p>Resolve first, then check the prefix. Do not try to remove <code>../</code> with a regex.</p>` },
      { q: "Explain the http server timeouts.",
        a: `<table><tr><th>Setting</th><th>Default</th><th>Meaning</th></tr>
          <tr><td><code>headersTimeout</code></td><td>60 s</td><td>Max time to receive all request headers (slowloris defense).</td></tr>
          <tr><td><code>requestTimeout</code></td><td>300 s</td><td>Max time to receive the whole request.</td></tr>
          <tr><td><code>keepAliveTimeout</code></td><td>5 s</td><td>How long an idle keep-alive socket stays open.</td></tr>
          <tr><td><code>timeout</code></td><td>0 (off)</td><td>Socket inactivity timeout.</td></tr></table>` },
      { q: "Why do I get intermittent 502s behind AWS ALB / nginx?",
        a: `<p>The load balancer reuses an idle connection to Node. Node already closed it, because Node's <code>keepAliveTimeout</code> (5 s) is shorter than the LB idle timeout (60 s on ALB). The LB sends a request on a dead socket → 502.</p>
          <pre><code>server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000; // must be > keepAliveTimeout</code></pre>` },
      { q: "How do you do a graceful shutdown of an HTTP server?",
        a: `<pre><code>process.on('SIGTERM', () => {
  server.close(() => {          // stop new connections, wait for active
    db.end().then(() => process.exit(0));
  });
  server.closeIdleConnections(); // close idle keep-alive sockets now
  setTimeout(() => process.exit(1), 10_000).unref(); // hard limit
});</code></pre>
          <p>Also: fail the readiness probe first, so the orchestrator stops sending traffic.</p>` },
      { q: "readFile vs createReadStream?",
        a: `<p><code>readFile</code> loads the whole file into one Buffer. Simple, OK for small files (config, templates).</p>
          <p><code>createReadStream</code> reads in chunks (64 KiB). Use it for large or unknown sizes, and to pipe to a response.</p>` },
      { q: "What does the http Agent do? What about fetch?",
        a: `<p>The Agent manages a pool of client sockets per host. It reuses connections with keep-alive. Since Node 19, the global agent uses keep-alive by default. Tune <code>maxSockets</code> for heavy outbound traffic.</p>
          <p>Global <code>fetch</code> uses <b>undici</b>, a separate HTTP client with its own connection pool (<code>Agent</code> / <code>Pool</code> from <code>undici</code>).</p>` }
    ],
    revision: [
      `fs: sync / callback / promises. Big files → streams. Paths relative to <b>cwd</b>.`,
      `<code>join</code> = glue + normalize. <code>resolve</code> = right-to-left until absolute.`,
      `Path traversal: <code>resolve</code> then check <code>startsWith(ROOT + sep)</code>.`,
      `<code>keepAliveTimeout</code> &gt; LB idle timeout, and <code>headersTimeout</code> &gt; <code>keepAliveTimeout</code>.`,
      `Graceful shutdown: SIGTERM → <code>server.close()</code> → close DB → exit, with a hard timeout.`
    ]
  },

  /* ===================== 12 ===================== */
  "errors": {
    time: "15 min",
    keywords: "operational programmer error uncaughtexception unhandledrejection try catch error cause custom error graceful shutdown crash restart domain",
    tldr: `<p><b>Operational errors</b> are expected runtime problems (network down, invalid input). <b>Handle</b> them.</p>
      <p><b>Programmer errors</b> are bugs (undefined is not a function). <b>Crash</b> and restart, because the state is unknown.</p>
      <p>After <code>uncaughtException</code>: log, then exit. Do not continue.</p>`,
    gotchas: [
      `<code>try/catch</code> does not catch an error thrown later inside a callback (<code>setTimeout</code>, <code>fs.readFile</code>). It catches errors in <code>await</code>ed promises only.`,
      `Continuing after <code>uncaughtException</code> is unsafe. Locks, transactions and sockets can be in a bad state.`,
      `<code>throw 'text'</code> has no stack trace. Always throw <code>Error</code> objects.`,
      `Wrapping errors loses the root cause. Use <code>new Error('msg', { cause: err })</code>.`,
      `The <code>domain</code> module is deprecated. Do not use it.`,
      `Express 4 does not catch rejected promises from async handlers. Express 5 does.`
    ],
    qa: [
      { q: "Operational errors vs programmer errors?",
        a: `<table><tr><th></th><th>Operational</th><th>Programmer</th></tr>
          <tr><td>Examples</td><td>ECONNREFUSED, timeout, 404, invalid user input, disk full</td><td>TypeError, wrong argument, null access, failed assert</td></tr>
          <tr><td>Expected?</td><td>Yes</td><td>No (bug)</td></tr>
          <tr><td>Action</td><td>Retry, fallback, return 4xx/5xx, log</td><td>Log and crash. Fix the code.</td></tr></table>` },
      { q: "What should you do in process.on('uncaughtException')?",
        a: `<pre><code>process.on('uncaughtException', (err, origin) => {
  logger.fatal({ err, origin }, 'uncaught exception');
  // flush logs, then exit; do not resume normal work
  process.exit(1);
});</code></pre>
          <p>A process manager (Kubernetes, systemd, PM2) starts a new process. Run several instances, so one crash does not cause downtime.</p>` },
      { q: "How do you design custom errors?",
        a: `<pre><code>class AppError extends Error {
  constructor(message, { code, status = 500, cause, isOperational = true } = {}) {
    super(message, { cause });
    this.name = this.constructor.name;
    this.code = code;          // stable machine-readable code
    this.status = status;      // map to HTTP status
    this.isOperational = isOperational;
  }
}
class NotFoundError extends AppError {
  constructor(what) { super(what + ' not found', { code: 'NOT_FOUND', status: 404 }); }
}</code></pre>
          <p>A central error handler maps <code>code/status</code> to the response. It hides internal details for 5xx.</p>` },
      { q: "Where do errors go in each async style?",
        a: `<ul><li><b>Callback</b>: the first argument <code>err</code>.</li>
          <li><b>Promise</b>: <code>.catch()</code> or <code>try/catch</code> around <code>await</code>.</li>
          <li><b>EventEmitter / stream</b>: the <code>'error'</code> event.</li>
          <li><b>Sync code</b>: <code>try/catch</code>.</li>
          <li>Nothing caught it: <code>uncaughtException</code> / <code>unhandledRejection</code> → crash.</li></ul>` },
      { q: "How do you get good stack traces for async code?",
        a: `<p>V8 has zero-cost <b>async stack traces</b> for <code>await</code> chains. They show the <code>await</code> callers. They do not work through plain callbacks or <code>.then</code> chains in all cases. Prefer <code>async/await</code>.</p>
          <p>Use <code>Error.cause</code> to keep the original error when you wrap it. Use <code>Error.captureStackTrace(this, Ctor)</code> to hide constructor frames.</p>` },
      { q: "How do you retry operational errors safely?",
        a: `<ul><li>Retry only <b>idempotent</b> operations, or use idempotency keys.</li>
          <li>Use <b>exponential backoff with jitter</b>.</li>
          <li>Set a <b>max attempts</b> and a total deadline.</li>
          <li>Do not retry 4xx client errors (except 429 with <code>Retry-After</code>).</li>
          <li>Add a <b>circuit breaker</b> for a failing dependency.</li></ul>` }
    ],
    revision: [
      `Operational = expected → handle. Programmer = bug → crash + restart.`,
      `<code>uncaughtException</code>: log → exit(1). Never resume.`,
      `Errors: callback arg · <code>catch</code> · <code>'error'</code> event · try/catch.`,
      `Always throw <code>Error</code>. Wrap with <code>{ cause }</code>.`,
      `Custom error: name, code, status, isOperational. One central handler.`,
      `Retry: idempotent only, backoff + jitter, max attempts, circuit breaker.`
    ]
  }
});
