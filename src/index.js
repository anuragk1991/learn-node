const express = require("express");
const { randomUUID } = require("node:crypto");
const apiRouter = require("./routes/api");

function createApp() {
  const app = express();

  app.disable("x-powered-by");

  // Generate a server-owned correlation ID for every request. Do not trust a
  // caller-supplied value, which could let clients spoof log correlation.
  app.use((req, res, next) => {
    req.requestId = randomUUID();
    res.setHeader("X-Request-Id", req.requestId);
    next();
  });

  app.use(express.json());
  app.use("/api", apiRouter);

  // Keep client input errors predictable instead of leaking body-parser's
  // default HTML response or exposing internal exception details.
  app.use((error, req, res, next) => {
    if (error.type === "entity.parse.failed") {
      return res.status(400).json({
        error: {
          code: "INVALID_JSON",
          message: "Request body must contain valid JSON."
        }
      });
    }

    if (error.type === "entity.too.large") {
      return res.status(413).json({
        error: {
          code: "PAYLOAD_TOO_LARGE",
          message: "Request body exceeds the allowed size."
        }
      });
    }

    return res.status(500).json({
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred."
      }
    });
  });

  app.use((req, res) => {
    res.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: "The requested resource was not found."
      }
    });
  });

  return app;
}

if (require.main === module) {
  const app = createApp();
  const port = Number(process.env.PORT) || 8383;

  app.listen(port, () => {
    console.log(`App started on port ${port}`);
  });
}

module.exports = { createApp };
