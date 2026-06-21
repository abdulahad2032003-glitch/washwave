import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ─── Staff / Auth ─────────────────────────────────────────────────────────────
export const staff = sqliteTable("staff", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  pin: text("pin").notNull(), // 4-digit PIN (hashed in prod)
  role: text("role").notNull().default("staff"), // "staff" | "admin"
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(""),
});

// ─── Service Packages ────────────────────────────────────────────────────────
export const servicePackages = sqliteTable("service_packages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(), // e.g. "Wash Only", "Wash + Vacuum", "Full Detail"
  description: text("description").notNull().default(""),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

// ─── Pass Rules (the template) ───────────────────────────────────────────────
export const passRules = sqliteTable("pass_rules", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(), // e.g. "6-Wash Bundle"
  billingType: text("billing_type").notNull().default("prepaid"), // "prepaid" | "recurring"
  washCount: integer("wash_count"), // null = unlimited (for recurring)
  isUnlimited: integer("is_unlimited", { mode: "boolean" }).notNull().default(false),
  maxVehicles: integer("max_vehicles").notNull().default(1),
  servicePackageId: integer("service_package_id").references(() => servicePackages.id),
  price: real("price").notNull().default(0),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  notes: text("notes").notNull().default(""),
  createdAt: text("created_at").notNull().default(""),
});

// ─── Customers ───────────────────────────────────────────────────────────────
export const customers = sqliteTable("customers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  notes: text("notes").notNull().default(""),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(""),
});

// ─── Vehicles ────────────────────────────────────────────────────────────────
export const vehicles = sqliteTable("vehicles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  customerId: integer("customer_id").notNull().references(() => customers.id),
  plate: text("plate").notNull().unique(), // normalized uppercase no spaces
  make: text("make").notNull().default(""),
  model: text("model").notNull().default(""),
  color: text("color").notNull().default(""),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
});

// ─── Customer Passes (instance assigned to a customer) ───────────────────────
export const customerPasses = sqliteTable("customer_passes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  customerId: integer("customer_id").notNull().references(() => customers.id),
  passRuleId: integer("pass_rule_id").notNull().references(() => passRules.id),
  servicePackageId: integer("service_package_id").references(() => servicePackages.id),
  status: text("status").notNull().default("active"), // "active" | "expired" | "cancelled"
  washesRemaining: integer("washes_remaining"), // null = unlimited
  washesUsed: integer("washes_used").notNull().default(0),
  // For recurring: track renewal date
  renewalDate: text("renewal_date"),
  purchasedAt: text("purchased_at").notNull().default(""),
  assignedByStaffId: integer("assigned_by_staff_id").references(() => staff.id),
  notes: text("notes").notNull().default(""),
});

// ─── Redemptions ─────────────────────────────────────────────────────────────
export const redemptions = sqliteTable("redemptions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  customerPassId: integer("customer_pass_id").notNull().references(() => customerPasses.id),
  customerId: integer("customer_id").notNull().references(() => customers.id),
  vehicleId: integer("vehicle_id").notNull().references(() => vehicles.id),
  staffId: integer("staff_id").notNull().references(() => staff.id),
  redeemedAt: text("redeemed_at").notNull().default(""),
  isReversed: integer("is_reversed", { mode: "boolean" }).notNull().default(false),
  reversedAt: text("reversed_at"),
  reversedByStaffId: integer("reversed_by_staff_id").references(() => staff.id),
  reversalReason: text("reversal_reason"),
  servicePackageId: integer("service_package_id").references(() => servicePackages.id),
});

// ─── Audit Log ───────────────────────────────────────────────────────────────
export const auditLog = sqliteTable("audit_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  action: text("action").notNull(), // "redeem" | "reverse" | "assign_pass" | "edit_customer" | "create_pass_rule" | "login"
  entityType: text("entity_type").notNull(), // "customer" | "vehicle" | "pass" | "redemption"
  entityId: integer("entity_id"),
  staffId: integer("staff_id").references(() => staff.id),
  staffName: text("staff_name").notNull().default(""),
  description: text("description").notNull().default(""),
  meta: text("meta").notNull().default("{}"), // JSON string
  createdAt: text("created_at").notNull().default(""),
});

// ─── Insert Schemas & Types ───────────────────────────────────────────────────
export const insertStaffSchema = createInsertSchema(staff).omit({ id: true, createdAt: true });
export type InsertStaff = z.infer<typeof insertStaffSchema>;
export type Staff = typeof staff.$inferSelect;

export const insertServicePackageSchema = createInsertSchema(servicePackages).omit({ id: true });
export type InsertServicePackage = z.infer<typeof insertServicePackageSchema>;
export type ServicePackage = typeof servicePackages.$inferSelect;

export const insertPassRuleSchema = createInsertSchema(passRules).omit({ id: true, createdAt: true });
export type InsertPassRule = z.infer<typeof insertPassRuleSchema>;
export type PassRule = typeof passRules.$inferSelect;

export const insertCustomerSchema = createInsertSchema(customers).omit({ id: true, createdAt: true });
export type InsertCustomer = z.infer<typeof insertCustomerSchema>;
export type Customer = typeof customers.$inferSelect;

export const insertVehicleSchema = createInsertSchema(vehicles).omit({ id: true });
export type InsertVehicle = z.infer<typeof insertVehicleSchema>;
export type Vehicle = typeof vehicles.$inferSelect;

export const insertCustomerPassSchema = createInsertSchema(customerPasses).omit({ id: true, purchasedAt: true });
export type InsertCustomerPass = z.infer<typeof insertCustomerPassSchema>;
export type CustomerPass = typeof customerPasses.$inferSelect;

export const insertRedemptionSchema = createInsertSchema(redemptions).omit({ id: true, redeemedAt: true, isReversed: true });
export type InsertRedemption = z.infer<typeof insertRedemptionSchema>;
export type Redemption = typeof redemptions.$inferSelect;

export const insertAuditLogSchema = createInsertSchema(auditLog).omit({ id: true, createdAt: true });
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLog.$inferSelect;
