const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { createApp } = require("../src/index");

let server;
let baseUrl;

before(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("GET /api/health returns a healthy status", async () => {
  const response = await fetch(`${baseUrl}/api/health`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("unknown routes return a consistent JSON 404", async () => {
  const response = await fetch(`${baseUrl}/missing`);

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    error: {
      code: "NOT_FOUND",
      message: "The requested resource was not found."
    }
  });
});

test("malformed JSON returns a stable 400 response", async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{invalid"
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: {
      code: "INVALID_JSON",
      message: "Request body must contain valid JSON."
    }
  });
});

test("oversized JSON returns a stable 413 response", async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ payload: "x".repeat(110 * 1024) })
  });

  assert.equal(response.status, 413);
  assert.deepEqual(await response.json(), {
    error: {
      code: "PAYLOAD_TOO_LARGE",
      message: "Request body exceeds the allowed size."
    }
  });
});

test("each request receives a unique server-generated correlation ID", async () => {
  const first = await fetch(`${baseUrl}/api/health`, {
    headers: { "x-request-id": "caller-controlled-value" }
  });
  const second = await fetch(`${baseUrl}/api/health`);
  const firstId = first.headers.get("x-request-id");
  const secondId = second.headers.get("x-request-id");

  assert.match(firstId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.match(secondId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.notEqual(firstId, "caller-controlled-value");
  assert.notEqual(firstId, secondId);
});

test("correlation ID is present even when JSON parsing fails", async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{invalid"
  });

  assert.equal(response.status, 400);
  assert.ok(response.headers.get("x-request-id"));
});

test("graceful shutdown closes the HTTP server and is idempotent", async () => {
  const { registerGracefulShutdown } = require("../src/server");
  const shutdownServer = createApp().listen(0, "127.0.0.1");

  await new Promise((resolve) => shutdownServer.once("listening", resolve));

  const lifecycle = registerGracefulShutdown(shutdownServer, {
    timeoutMs: 100,
    logger: { info() {}, error() {} },
    setExitCode() {}
  });
  const closed = new Promise((resolve) => shutdownServer.once("close", resolve));

  lifecycle.shutdown("TEST");
  lifecycle.shutdown("TEST");

  await closed;

  assert.equal(shutdownServer.listening, false);
});

