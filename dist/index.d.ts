/** Anything that yields byte or string chunks: a fetch body, a Node stream, an async generator. */
export type ChunkSource = AsyncIterable<Uint8Array | string> | ReadableStream<Uint8Array>;
/** Splits a chunked stream into lines (\n or \r\n), handling lines split across chunks. */
export declare function lines(source: ChunkSource): AsyncGenerator<string>;
export interface NdjsonOptions {
    /** Called for a line that is not valid JSON; default throws. Return to skip it. */
    onInvalid?: (line: string, error: unknown) => void;
}
/** Parses newline-delimited JSON, skipping blank lines. */
export declare function ndjson<T = unknown>(source: ChunkSource, opts?: NdjsonOptions): AsyncGenerator<T>;
export interface SseEvent {
    event: string;
    data: string;
    id?: string;
    retry?: number;
}
/** Parses text/event-stream per the WHATWG spec: multi-line data, comments, id, retry. */
export declare function sse(source: ChunkSource): AsyncGenerator<SseEvent>;
