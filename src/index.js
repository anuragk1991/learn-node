const express = require("express");
const apiRouter = require("./routes/api");

function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json());
  app.use("/api", apiRouter);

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
