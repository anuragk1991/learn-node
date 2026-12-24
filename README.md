# learn-node

A small Node.js and Express project for practising maintainable API development.

## Requirements

- Node.js 22 or newer
- npm

## Setup

```bash
npm install
npm run dev
```

The server listens on `0.0.0.0:8383` by default. Set the `PORT` environment variable to use another port. On `SIGTERM` or `SIGINT`, it stops accepting new connections and allows active requests to finish. If shutdown exceeds 10 seconds, remaining connections are closed.

## API

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Returns `{"status":"ok"}` when the process is responding |

Unknown routes return a JSON `404` response with a stable error code and message.

## Tests

Run the built-in Node.js test runner:

```bash
npm test
```

The tests start the Express app on an ephemeral local port and exercise the HTTP interface without requiring a database or external service.

## Project structure

- `src/index.js` — app factory and executable server entry point
- `src/routes/api.js` — API routes
- `tests/app.test.js` — HTTP-level regression tests

The app factory is exported so tests and future integrations can construct the application without starting a fixed-port server.
