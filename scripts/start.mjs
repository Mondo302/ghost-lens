// Production start: one process serves the API, /media and the built web client (web/dist).
process.env.NODE_ENV ??= "production";
await import("../server/src/index.js");
