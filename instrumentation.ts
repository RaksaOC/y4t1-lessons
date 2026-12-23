/* Runs once when the server starts: begin counting requests for the admin panel. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") (await import("./lib/usage")).watchRequests();
}
