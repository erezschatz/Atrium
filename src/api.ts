// The runtime API: what a chamber imports from 'atrium'. It is types only; Atrium
// hands each chamber its own services rather than offering functions to call,
// so a chamber can only ever reach its own settings and its own folder.
//
//   import type { Chamber } from 'atrium';
//   export default { start(atrium) { ... }, fetch(request, { user }) { ... } } satisfies Chamber;

// Who made a request: whoever logged in. Under `atrium dev` nobody logs in, and
// every request is made by the stand-in, whose name is "local".
export type User = {
  name: string;
};

// The second argument of `fetch`.
export type RequestContext = {
  // Undefined only for what is served without a login, a public chamber or a
  // public path, when whoever asks has not logged in.
  user: User | undefined;
};

// What `start` is given: this chamber's services, and nobody else's.
export type Atrium = {
  // The chamber's package name.
  name: string;
  // The environment variables named after the chamber, without that prefix:
  // DENTRO_CONFIG is config.CONFIG for the chamber dentro.
  config: Readonly<Record<string, string>>;
  // The chamber's own folder for its data; it exists before `start` is called.
  dataDir: string;
  // Every chamber mounted, this one included, in the host's order: its package
  // name and the hostname it answers on.
  chambers: readonly { readonly name: string; readonly hostname: string }[];
  // Answers a request from the folder the chamber's package.json names as
  // `atrium.front`: a file as it is, a .ts file bundled as JavaScript, the index
  // page for any other page, or 404. Only there when package.json names one.
  front?(request: Request): Promise<Response>;
};

// The shape of a chamber's default export.
export type Chamber = {
  // Called once, before the first request; Atrium does not listen until every
  // chamber's start has finished.
  start?(atrium: Atrium): void | Promise<void>;
  // Called once, when Atrium shuts down: after the server has stopped taking
  // requests and every request already given to a chamber has been answered, or,
  // where a stop has a limit (ATRIUM_STOP_WAIT), cut once that has passed.
  stop?(): void | Promise<void>;
  fetch(request: Request, context: RequestContext): Response | Promise<Response>;
};
