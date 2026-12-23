import "server-only";
import { ZodError } from "zod";
import { firstIssue } from "./schemas";

/** An error whose text is safe to show to a person or to Claude. */
export class UserError extends Error {}

export function check<T>({ data, error }: { data: T; error: { code?: string; message: string } | null }): NonNullable<T> {
  if (error) {
    if (error.code === "P0001") throw new UserError(error.message); // raised on purpose by our SQL rules
    throw new Error(`Database error ${error.code ?? ""}: ${error.message}`);
  }
  return data as NonNullable<T>;
}
export function publicMessage(e: unknown): string {
  if (e instanceof UserError) return e.message;
  if (e instanceof ZodError) return firstIssue(e);
  console.error("[paidup]", e);
  return "Something went wrong on our side. Please try again.";
}
