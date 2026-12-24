const { createApp } = require("./index");

const DEFAULT_PORT = 8383;
const DEFAULT_SHUTDOWN_TIMEOUT_MS = 10_000;

function registerGracefulShutdown(
  server,
  {
    timeoutMs = DEFAULT_SHUTDOWN_TIMEOUT_MS,
    logger = console,
    setExitCode = (code) => {
      process.exitCode = code;
    }
  } = {}
) {
  let shuttingDown = false;

  const dispose = () => {
    process.removeListener("SIGTERM", onSigterm);
    process.removeListener("SIGINT", onSigint);
    server.removeListener("close", dispose);
  };

  const shutdown = (signal = "manual") => {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    logger.info(`Received ${signal}; stopping HTTP server.`);

    const forceCloseTimer = setTimeout(() => {
      logger.error("Graceful shutdown timed out; closing active connections.");
      server.closeAllConnections();
    }, timeoutMs);
    forceCloseTimer.unref();

    server.close((error) => {
      clearTimeout(forceCloseTimer);

      if (error) {
        logger.error("HTTP server shutdown failed.", error);
        setExitCode(1);
        return;
      }

      logger.info("HTTP server stopped.");
    });
  };

  const onSigterm = () => shutdown("SIGTERM");
  const onSigint = () => shutdown("SIGINT");

  process.once("SIGTERM", onSigterm);
  process.once("SIGINT", onSigint);
  server.once("close", dispose);

  return { shutdown, dispose };
}

function startServer({
  port = Number(process.env.PORT) || DEFAULT_PORT,
  host = "0.0.0.0",
  logger = console,
  shutdownTimeoutMs = DEFAULT_SHUTDOWN_TIMEOUT_MS
} = {}) {
  const server = createApp().listen(port, host, () => {
    logger.info(`App started on ${host}:${server.address().port}`);
  });

  registerGracefulShutdown(server, {
    timeoutMs: shutdownTimeoutMs,
    logger
  });

  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { registerGracefulShutdown, startServer };
