import { serveDir } from "@std/http/file-server";

Deno.serve(
  { port: 8080 },
  (req) =>
    serveDir(req, {
      fsRoot: "./static",
      urlRoot: "",
    }),
);
