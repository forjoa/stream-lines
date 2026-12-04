# stream-lines

[![CI](https://github.com/forjoa/stream-lines/actions/workflows/ci.yml/badge.svg)](https://github.com/forjoa/stream-lines/actions/workflows/ci.yml)

Parse **NDJSON** and **Server-Sent Events** from streaming responses, the same way in Node, browsers and
**React Native** (`expo/fetch`), the transports LLM APIs and agent backends stream over.

## Install

```bash
npm i github:forjoa/stream-lines
```

Ships compiled ESM with type declarations (`dist/`), so it works in plain Node 18+ as well as Vite, Next.js,
Expo/Metro and Bun. No install scripts run. Try it in the [playground](https://llm-toolkit-playground.vercel.app).

```ts
import { fetch } from "expo/fetch"; // or global fetch
import { ndjson, sse } from "stream-lines";

const res = await fetch(url, { method: "POST", body, headers: { accept: "application/x-ndjson" } });
for await (const event of ndjson<AgentEvent>(res.body!)) render(event);

for await (const { event, data } of sse(res.body!)) if (event === "content_block_delta") append(JSON.parse(data));
```

- Accepts a `ReadableStream`, a Node stream or any async iterable of bytes/strings
- Lines split across chunks, CRLF, and **multi-byte characters split between chunks** are handled
- `ndjson` skips blank lines and either throws on a bad line (with the line) or reports it via `onInvalid`
- `sse` follows the spec: `event`, multi-line `data`, `id` (persists), `retry`, `:` comments, final event without
  trailing blank line

Zero dependencies, TypeScript, Vitest. MIT.
