/**
 * Creates the database tables (the app also does this by itself on first use).
 *
 *   DATABASE_URL=mysql://user:password@127.0.0.1:3306/database npm run db:migrate
 */
import { closePool, ready } from "../src/lib/data/db";

ready()
  .then(async () => {
    console.log("Database tables are ready.");
    await closePool();
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
