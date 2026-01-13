import { SQL } from "drizzle-orm";

export type SQLCondition = SQL<unknown>;
export type SQLConditions = SQLCondition[];
