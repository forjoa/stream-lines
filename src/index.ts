/** Anything that yields byte or string chunks: a fetch body, a Node stream, an async generator. */
export type ChunkSource = AsyncIterable<Uint8Array | string> | ReadableStream<Uint8Array>;

async function* chunks(source: ChunkSource): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  if (typeof (source as ReadableStream).getReader === "function") {
    const reader = (source as ReadableStream<Uint8Array>).getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        yield decoder.decode(value, { stream: true });
      }
    } finally {
      reader.releaseLock();
    }
  } else {
    for await (const c of source as AsyncIterable<Uint8Array | string>) yield typeof c === "string" ? c : decoder.decode(c, { stream: true });
  }
  const tail = decoder.decode();
  if (tail) yield tail;
}

/** Splits a chunked stream into lines (\n or \r\n), handling lines split across chunks. */
export async function* lines(source: ChunkSource): AsyncGenerator<string> {
  let buf = "";
  for await (const c of chunks(source)) {
    buf += c;
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      yield buf.slice(0, i).replace(/\r$/, "");
      buf = buf.slice(i + 1);
    }
  }
  if (buf) yield buf.replace(/\r$/, "");
}

export interface NdjsonOptions {
  /** Called for a line that is not valid JSON; default throws. Return to skip it. */
  onInvalid?: (line: string, error: unknown) => void;
}

/** Parses newline-delimited JSON, skipping blank lines. */
export async function* ndjson<T = unknown>(source: ChunkSource, opts: NdjsonOptions = {}): AsyncGenerator<T> {
  for await (const line of lines(source)) {
    if (!line.trim()) continue;
    try {
      yield JSON.parse(line) as T;
    } catch (err) {
      if (!opts.onInvalid) throw new SyntaxError(`Invalid NDJSON line: ${line.slice(0, 200)}`);
      opts.onInvalid(line, err);
    }
  }
}

export interface SseEvent {
  event: string;
  data: string;
  id?: string;
  retry?: number;
}

/** Parses text/event-stream per the WHATWG spec: multi-line data, comments, id, retry. */
export async function* sse(source: ChunkSource): AsyncGenerator<SseEvent> {
  let event = "";
  let data: string[] = [];
  let id: string | undefined;
  let retry: number | undefined;
  const flush = () => {
    const out = data.length ? { event: event || "message", data: data.join("\n"), ...(id !== undefined && { id }), ...(retry !== undefined && { retry }) } : null;
    event = "";
    data = [];
    retry = undefined;
    return out;
  };
  for await (const line of lines(source)) {
    if (line === "") {
      const e = flush();
      if (e) yield e;
      continue;
    }
    if (line.startsWith(":")) continue;
    const colon = line.indexOf(":");
    const field = colon < 0 ? line : line.slice(0, colon);
    const value = colon < 0 ? "" : line.slice(colon + 1).replace(/^ /, "");
    if (field === "event") event = value;
    else if (field === "data") data.push(value);
    else if (field === "id" && !value.includes("\0")) id = value;
    else if (field === "retry" && /^\d+$/.test(value)) retry = Number(value);
  }
  const e = flush();
  if (e) yield e;
}
