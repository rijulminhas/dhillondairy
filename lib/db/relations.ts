// Drizzle relations are declared next to the tables in schema.ts so the
// relational query API and migrations share one source of truth.
export {
  customersRelations,
  deliveriesRelations,
  deliveryItemsRelations,
  invoicesRelations,
  invoiceItemsRelations,
  paymentsRelations,
  paymentAllocationsRelations,
} from "./schema";
