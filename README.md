# Interview Prep

A static study site. No build step and no server are needed.

## Open it

Open `index.html` in a browser. Or start a local server:

```bash
python3 -m http.server 8765
```

Then open http://127.0.0.1:8765.

## Use it

| Key / control | Action |
|---|---|
| `/` | Search topics and Q&A |
| `r` | Revision mode: hide long text, keep TL;DR, diagrams, Q&A, revision cards |
| ✓ Learned / ↻ Revise again | Track progress (saved in your browser) |
| Flashcards page | Self-test. Filter to "Revise again" topics or cards rated "Again" |
| Cheat sheet page | All revision cards on one page. Prints well |

## Structure

```
index.html, flashcards.html, cheatsheet.html
assets/
  style.css      shared styles (light/dark)
  app.js         sidebar, search, progress, revision mode, Q&A, highlighter
  registry.js    list of subjects and topics
nodejs/
  data-*.js      TL;DR, gotchas, Q&A, revision card per topic
  NN-*.html      topic pages: diagrams, explanation, interactive widgets
```

## Add a subject (for example React)

1. Add an entry to `IP.subjects` in `assets/registry.js` (`id`, `title`, `folder`, sections, topics).
2. Make the folder `react/` with `data-*.js` files that add `IP.data["topic-id"] = { tldr, gotchas, qa, revision }`.
3. Copy a Node.js topic page as a template. Set `data-topic` on `<body>` and change the script includes.
4. Add the new data files to the `<head>` of `index.html`, `flashcards.html` and `cheatsheet.html`.

## Writing style

All text uses ASD-STE100 (Simplified Technical English): short sentences, active voice, one idea per sentence.
