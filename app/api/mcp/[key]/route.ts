import { handleMcp, methodNotAllowed } from "@/lib/mcp";

/** For Claude's custom connector form, which takes a single link. */
export const maxDuration = 30;
export const POST = async (request: Request, { params }: { params: Promise<{ key: string }> }) => handleMcp(request, (await params).key);
export { methodNotAllowed as GET, methodNotAllowed as DELETE };
