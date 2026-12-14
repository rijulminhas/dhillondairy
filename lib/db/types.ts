import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

/** Driver-agnostic database/transaction type so services run on postgres.js and PGlite (tests). */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
