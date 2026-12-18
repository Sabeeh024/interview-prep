/* Subject and topic registry.
   To add a subject: add an entry to IP.subjects, make a folder, and add a data file. */
window.IP = window.IP || {};
IP.data = IP.data || {};
IP.subjects = [
  {
    id: "nodejs",
    title: "Node.js",
    folder: "nodejs",
    sections: [
      {
        title: "Core",
        topics: [
          { id: "intro", file: "01-what-is-node.html", title: "What Node.js Is", desc: "V8 + libuv, single thread, non-blocking I/O", freq: "high" },
          { id: "event-loop", file: "02-event-loop.html", title: "The Event Loop", desc: "6 phases, microtasks, step-by-step simulator", freq: "high" },
          { id: "task-order", file: "03-task-order.html", title: "nextTick vs Promise vs setImmediate vs setTimeout", desc: "Predict-the-output drills", freq: "high" },
          { id: "blocking", file: "04-blocking.html", title: "Blocking vs Non-blocking", desc: "Why one slow function stops every request", freq: "high" },
          { id: "threadpool", file: "05-libuv-threadpool.html", title: "libuv & the Thread Pool", desc: "Which work goes to threads, which goes to the OS", freq: "high" },
          { id: "modules", file: "06-modules.html", title: "Modules: CommonJS vs ESM", desc: "require resolution, caching, cycles, interop", freq: "high" },
          { id: "async", file: "07-async-patterns.html", title: "Callbacks → Promises → async/await", desc: "Combinators, errors, cancellation", freq: "high" }
        ]
      },
      {
        title: "Intermediate",
        topics: [
          { id: "events", file: "08-event-emitter.html", title: "EventEmitter", desc: "Sync listeners, once, error event, leaks", freq: "med" },
          { id: "streams", file: "09-streams.html", title: "Streams & Backpressure", desc: "4 types, highWaterMark, pipeline()", freq: "high" },
          { id: "buffers", file: "10-buffers.html", title: "Buffers & Encodings", desc: "Bytes outside the V8 heap, UTF-8, pooling", freq: "med" },
          { id: "core-modules", file: "11-fs-path-http.html", title: "fs, path, http", desc: "Core modules you must know well", freq: "med" },
          { id: "errors", file: "12-error-handling.html", title: "Error Handling", desc: "Operational vs programmer errors, crash safely", freq: "high" }
        ]
      },
      {
        title: "Advanced",
        topics: [
          { id: "scaling", file: "13-scaling.html", title: "cluster vs worker_threads vs child_process", desc: "Use all CPU cores correctly", freq: "high" },
          { id: "memory", file: "14-memory-gc.html", title: "Memory & Garbage Collection", desc: "V8 heap, generational GC, leaks", freq: "high" },
          { id: "performance", file: "15-performance.html", title: "Performance & Profiling", desc: "Event loop lag, flame graphs, ELU", freq: "med" },
          { id: "express", file: "16-express-middleware.html", title: "Express & Middleware", desc: "The request pipeline, error middleware", freq: "high" },
          { id: "security", file: "17-security.html", title: "Security", desc: "Prototype pollution, ReDoS, injection, supply chain", freq: "med" },
          { id: "npm", file: "18-npm.html", title: "npm, semver & Packages", desc: "Lockfiles, exports, peer deps", freq: "med" }
        ]
      }
    ]
  }
];

/* Flat list helper */
IP.allTopics = function () {
  const out = [];
  IP.subjects.forEach(s => {
    let n = 0;
    s.sections.forEach(sec => sec.topics.forEach(t => {
      out.push(Object.assign({ subject: s, section: sec.title, n: ++n }, t));
    }));
  });
  return out;
};
