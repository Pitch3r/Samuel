/**
 * Runs once, when the server starts.
 *
 * After a form action that ends in a redirect (signing in, signing out,
 * deleting), Next.js asks itself for the next page at http://localhost:PORT
 * and passes the visitor's cookies along. Hostinger, like other shared hosts,
 * gives the app a private socket and ignores the port, so whoever does listen
 * on that port, perhaps another customer's program, would receive the session
 * cookie. A data: address is answered inside this process and never reaches
 * the network: Next.js gets a reply it cannot use and lets the browser load
 * the next page itself. (The Primeresearch website uses the same fix.)
 *
 * __NEXT_PRIVATE_ORIGIN belongs to the framework and may change, so
 * tests/e2e/private-socket.spec.ts runs the app this way and fails if anything
 * reaches the port.
 */
export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production") {
    process.env.__NEXT_PRIVATE_ORIGIN = "data:,";
  }
}
