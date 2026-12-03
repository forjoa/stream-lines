import { describe, expect, it } from "vitest";
import { lines, ndjson, sse } from "../src/index.js";

const enc = new TextEncoder();
async function* from(...parts: (string | Uint8Array)[]) {
  for (const p of parts) yield p;
}
const collect = async <T>(it: AsyncIterable<T>) => {
  const out: T[] = [];
  for await (const x of it) out.push(x);
  return out;
};

describe("lines", () => {
  it("joins lines split across chunks and handles CRLF", async () => {
    expect(await collect(lines(from("a\r\nb", "c\n", "d")))).toEqual(["a", "bc", "d"]);
  });

  it("decodes multi-byte characters split between chunks", async () => {
    const bytes = enc.encode("héllo 👋\n");
    expect(await collect(lines(from(bytes.slice(0, 2), bytes.slice(2, 8), bytes.slice(8))))).toEqual(["héllo 👋"]);
  });

  it("reads a web ReadableStream (fetch body)", async () => {
    const body = new Response("x\ny\n").body!;
    expect(await collect(lines(body))).toEqual(["x", "y"]);
  });
});

describe("ndjson", () => {
  it("parses objects and skips blank lines", async () => {
    expect(await collect(ndjson(from('{"a":1}\n\n{"a"', ":2}\n")))).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it("throws on invalid lines unless onInvalid is given", async () => {
    await expect(collect(ndjson(from("nope\n")))).rejects.toThrow(/Invalid NDJSON/);
    const bad: string[] = [];
    expect(await collect(ndjson(from("nope\n1\n"), { onInvalid: (l) => bad.push(l) }))).toEqual([1]);
    expect(bad).toEqual(["nope"]);
  });
});

describe("sse", () => {
  it("parses events, multi-line data, comments, id and retry", async () => {
    const stream = from(": keep-alive\n", "event: delta\ndata: {\"t\":\"Hel\"}\nid: 1\n\n", "data: line 1\ndata: line 2\nretry: 3000\n\n", "data: last");
    expect(await collect(sse(stream))).toEqual([
      { event: "delta", data: '{"t":"Hel"}', id: "1" },
      { event: "message", data: "line 1\nline 2", id: "1", retry: 3000 },
      { event: "message", data: "last", id: "1" },
    ]);
  });
});
