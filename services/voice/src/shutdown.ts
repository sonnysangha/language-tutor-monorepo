import type { Server } from "node:http";

export interface ShutdownTarget {
  shutdown(): Promise<{ ended: number; failed: number }>;
}

/**
 * Graceful shutdown for SIGTERM/SIGINT: stop accepting connections, end every live call
 * (Convex end + OpenAI hangup, via the session manager), let in-flight responses finish,
 * then exit. A hard deadline makes sure a stuck upstream cannot block a deploy forever.
 */
export function createGracefulShutdown(options: {
  server: Server;
  sessionManager: ShutdownTarget;
  log?: (event: Record<string, unknown>) => void;
  exit?: (code: number) => void;
  timeoutMs?: number;
}): (signal: string) => Promise<void> {
  const log = options.log ?? ((event: Record<string, unknown>) => console.log(JSON.stringify(event)));
  const exit = options.exit ?? ((code: number) => process.exit(code));
  const timeoutMs = options.timeoutMs ?? 15_000;
  let running: Promise<void> | undefined;

  return (signal: string) => {
    if (running) return running;
    running = (async () => {
      log({ event: "voice.shutdown_started", signal });
      const deadline = setTimeout(() => {
        log({ event: "voice.shutdown_timeout", timeoutMs });
        options.server.closeAllConnections?.();
        exit(1);
      }, timeoutMs);
      deadline.unref?.();

      const closed = new Promise<void>((resolve) => options.server.close(() => resolve()));
      options.server.closeIdleConnections?.();
      let code = 0;
      try {
        const result = await options.sessionManager.shutdown();
        if (result.failed > 0) code = 1;
      } catch (error) {
        code = 1;
        log({ event: "voice.shutdown_error", message: error instanceof Error ? error.message : String(error) });
      }
      // In-flight requests (for example a chat reply) get the rest of the deadline to finish.
      await closed;
      clearTimeout(deadline);
      log({ event: "voice.shutdown_complete", signal, code });
      exit(code);
    })();
    return running;
  };
}
