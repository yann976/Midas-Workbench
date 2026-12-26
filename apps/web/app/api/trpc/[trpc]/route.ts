import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { reader, router } from "../../../../server/router";

export function GET(req: Request) {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router,
    createContext: () => ({ db: reader }),
  });
}
