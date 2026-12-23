import { handleMcp, methodNotAllowed } from "@/lib/mcp";

/** For clients that can send a header: Authorization: Bearer <key>. */
export const maxDuration = 30;
export const POST = (request: Request) => handleMcp(request, request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1]);
export { methodNotAllowed as GET, methodNotAllowed as DELETE };
