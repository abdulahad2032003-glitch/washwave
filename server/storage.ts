import initSqlJs, { Database as SqlJsDatabase } from "sql.js";
import * as fs from "node:fs";
import * as path from "node:path";

// ─── DB setup: load from file or create fresh ────────────────────────────────
const DB_PATH = path.resolve(process.cwd(), "data.db");

let db: SqlJsDatabase;

async function initDb() {
  // Locate the wasm file relative to this module's location.
  // Works whether running from source (node_modules) or bundled (dist/).
  const wasmPaths = [
    path.resolve(__dirname, "sql-wasm.wasm"),
    path.resolve(__dirname, "../node_modules/sql.js/dist/sql-wasm.wasm"),
    path.resolve(process.cwd(), "node_modules/sql.js/dist/sql-wasm.wasm"),
  ];
  const wasmPath = wasmPaths.find(p => fs.existsSync(p));
  const SQL = await initSqlJs(
    wasmPath ? { locateFile: () => wasmPath } : undefined
  );
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }
  createTables();
  seedDemoData();
}

function persist() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function now() { return new Date().toISOString(); }
function normalizePlate(plate: string) { return plate.toUpperCase().replace(/[^A-Z0-9]/g, ""); }

function run(sql: string, params: any[] = []) {
  db.run(sql, params);
  persist();
}

function getOne<T = any>(sql: string, params: any[] = []): T | undefined {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  if (stmt.step()) {
    const row = stmt.getAsObject() as any;
    stmt.free();
    return rowToCamel(row) as T;
  }
  stmt.free();
  return undefined;
}

function getAll<T = any>(sql: string, params: any[] = []): T[] {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(rowToCamel(stmt.getAsObject() as any) as T);
  }
  stmt.free();
  return rows;
}

function insertReturning<T = any>(sql: string, params: any[] = []): T {
  db.run(sql, params);
  const row = getOne<T>("SELECT * FROM " + sql.match(/INTO (\w+)/i)?.[1] + " WHERE id = last_insert_rowid()");
  persist();
  return row!;
}

// Convert snake_case DB row to camelCase object
function rowToCamel(row: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [key, val] of Object.entries(row)) {
    const camel = key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
    // Convert SQLite integers to booleans for known boolean columns
    if (["isActive", "isUnlimited", "isReversed"].includes(camel)) {
      result[camel] = val === 1 || val === true;
    } else {
      result[camel] = val;
    }
  }
  return result;
}

// ─── Create tables ────────────────────────────────────────────────────────────
function createTables() {
  db.run(`
    CREATE TABLE IF NOT EXISTS staff (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      pin TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'staff',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS service_packages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS pass_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      billing_type TEXT NOT NULL DEFAULT 'prepaid',
      wash_count INTEGER,
      is_unlimited INTEGER NOT NULL DEFAULT 0,
      max_vehicles INTEGER NOT NULL DEFAULT 1,
      service_package_id INTEGER REFERENCES service_packages(id),
      price REAL NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      plate TEXT NOT NULL UNIQUE,
      make TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS customer_passes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      pass_rule_id INTEGER NOT NULL REFERENCES pass_rules(id),
      service_package_id INTEGER REFERENCES service_packages(id),
      status TEXT NOT NULL DEFAULT 'active',
      washes_remaining INTEGER,
      washes_used INTEGER NOT NULL DEFAULT 0,
      renewal_date TEXT,
      purchased_at TEXT NOT NULL DEFAULT '',
      assigned_by_staff_id INTEGER REFERENCES staff(id),
      notes TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_pass_id INTEGER NOT NULL REFERENCES customer_passes(id),
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      vehicle_id INTEGER NOT NULL REFERENCES vehicles(id),
      staff_id INTEGER NOT NULL REFERENCES staff(id),
      redeemed_at TEXT NOT NULL DEFAULT '',
      is_reversed INTEGER NOT NULL DEFAULT 0,
      reversed_at TEXT,
      reversed_by_staff_id INTEGER REFERENCES staff(id),
      reversal_reason TEXT,
      service_package_id INTEGER REFERENCES service_packages(id)
    );
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id INTEGER,
      staff_id INTEGER REFERENCES staff(id),
      staff_name TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      meta TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT ''
    );
  `);
}

// ─── Types (mirroring schema.ts shapes) ──────────────────────────────────────
export interface Staff { id: number; name: string; email: string; pin: string; role: string; isActive: boolean; createdAt: string; }
export interface ServicePackage { id: number; name: string; description: string; isActive: boolean; sortOrder: number; }
export interface PassRule { id: number; name: string; billingType: string; washCount: number | null; isUnlimited: boolean; maxVehicles: number; servicePackageId: number | null; price: number; isActive: boolean; notes: string; createdAt: string; }
export interface Customer { id: number; name: string; phone: string; email: string; notes: string; isActive: boolean; createdAt: string; }
export interface Vehicle { id: number; customerId: number; plate: string; make: string; model: string; color: string; isActive: boolean; }
export interface CustomerPass { id: number; customerId: number; passRuleId: number; servicePackageId: number | null; status: string; washesRemaining: number | null; washesUsed: number; renewalDate: string | null; purchasedAt: string; assignedByStaffId: number | null; notes: string; }
export interface Redemption { id: number; customerPassId: number; customerId: number; vehicleId: number; staffId: number; redeemedAt: string; isReversed: boolean; reversedAt: string | null; reversedByStaffId: number | null; reversalReason: string | null; servicePackageId: number | null; }
export interface AuditLog { id: number; action: string; entityType: string; entityId: number | null; staffId: number | null; staffName: string; description: string; meta: string; createdAt: string; }

// Insert types
type InsertStaff = Omit<Staff, "id" | "createdAt">;
type InsertServicePackage = Omit<ServicePackage, "id">;
type InsertPassRule = Omit<PassRule, "id" | "createdAt">;
type InsertCustomer = Omit<Customer, "id" | "createdAt">;
type InsertVehicle = Omit<Vehicle, "id">;
type InsertCustomerPass = Omit<CustomerPass, "id" | "purchasedAt">;

// ─── Storage class ────────────────────────────────────────────────────────────
export class SqliteStorage {
  // ─── Auth ─────────────────────────────────────────────────────────────────
  getStaffByPin(pin: string): Staff | undefined {
    return getOne<Staff>("SELECT * FROM staff WHERE pin=? AND is_active=1", [pin]);
  }
  getStaffById(id: number): Staff | undefined {
    return getOne<Staff>("SELECT * FROM staff WHERE id=?", [id]);
  }
  getAllStaff(): Staff[] {
    return getAll<Staff>("SELECT * FROM staff ORDER BY id");
  }
  createStaff(data: InsertStaff): Staff {
    return insertReturning<Staff>(
      "INSERT INTO staff (name,email,pin,role,is_active,created_at) VALUES (?,?,?,?,?,?)",
      [data.name, data.email, data.pin, data.role, data.isActive ? 1 : 0, now()]
    );
  }
  updateStaff(id: number, data: Partial<InsertStaff>): Staff | undefined {
    const fields: string[] = [];
    const vals: any[] = [];
    if (data.name !== undefined) { fields.push("name=?"); vals.push(data.name); }
    if (data.email !== undefined) { fields.push("email=?"); vals.push(data.email); }
    if (data.pin !== undefined) { fields.push("pin=?"); vals.push(data.pin); }
    if (data.role !== undefined) { fields.push("role=?"); vals.push(data.role); }
    if (data.isActive !== undefined) { fields.push("is_active=?"); vals.push(data.isActive ? 1 : 0); }
    if (fields.length === 0) return this.getStaffById(id);
    run(`UPDATE staff SET ${fields.join(",")} WHERE id=?`, [...vals, id]);
    return this.getStaffById(id);
  }

  // ─── Service Packages ─────────────────────────────────────────────────────
  getServicePackages(): ServicePackage[] {
    return getAll<ServicePackage>("SELECT * FROM service_packages ORDER BY sort_order");
  }
  createServicePackage(data: InsertServicePackage): ServicePackage {
    return insertReturning<ServicePackage>(
      "INSERT INTO service_packages (name,description,is_active,sort_order) VALUES (?,?,?,?)",
      [data.name, data.description, data.isActive ? 1 : 0, data.sortOrder]
    );
  }
  updateServicePackage(id: number, data: Partial<InsertServicePackage>): ServicePackage | undefined {
    const fields: string[] = [];
    const vals: any[] = [];
    if (data.name !== undefined) { fields.push("name=?"); vals.push(data.name); }
    if (data.description !== undefined) { fields.push("description=?"); vals.push(data.description); }
    if (data.isActive !== undefined) { fields.push("is_active=?"); vals.push(data.isActive ? 1 : 0); }
    if (data.sortOrder !== undefined) { fields.push("sort_order=?"); vals.push(data.sortOrder); }
    if (fields.length === 0) return getOne<ServicePackage>("SELECT * FROM service_packages WHERE id=?", [id]);
    run(`UPDATE service_packages SET ${fields.join(",")} WHERE id=?`, [...vals, id]);
    return getOne<ServicePackage>("SELECT * FROM service_packages WHERE id=?", [id]);
  }

  // ─── Pass Rules ───────────────────────────────────────────────────────────
  getPassRules(): PassRule[] {
    return getAll<PassRule>("SELECT * FROM pass_rules ORDER BY id");
  }
  getPassRule(id: number): PassRule | undefined {
    return getOne<PassRule>("SELECT * FROM pass_rules WHERE id=?", [id]);
  }
  createPassRule(data: InsertPassRule): PassRule {
    return insertReturning<PassRule>(
      "INSERT INTO pass_rules (name,billing_type,wash_count,is_unlimited,max_vehicles,service_package_id,price,is_active,notes,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
      [data.name, data.billingType, data.washCount ?? null, data.isUnlimited ? 1 : 0, data.maxVehicles, data.servicePackageId ?? null, data.price, data.isActive ? 1 : 0, data.notes, now()]
    );
  }
  updatePassRule(id: number, data: Partial<InsertPassRule>): PassRule | undefined {
    const fields: string[] = [];
    const vals: any[] = [];
    if (data.name !== undefined) { fields.push("name=?"); vals.push(data.name); }
    if (data.billingType !== undefined) { fields.push("billing_type=?"); vals.push(data.billingType); }
    if (data.washCount !== undefined) { fields.push("wash_count=?"); vals.push(data.washCount); }
    if (data.isUnlimited !== undefined) { fields.push("is_unlimited=?"); vals.push(data.isUnlimited ? 1 : 0); }
    if (data.maxVehicles !== undefined) { fields.push("max_vehicles=?"); vals.push(data.maxVehicles); }
    if (data.servicePackageId !== undefined) { fields.push("service_package_id=?"); vals.push(data.servicePackageId); }
    if (data.price !== undefined) { fields.push("price=?"); vals.push(data.price); }
    if (data.isActive !== undefined) { fields.push("is_active=?"); vals.push(data.isActive ? 1 : 0); }
    if (data.notes !== undefined) { fields.push("notes=?"); vals.push(data.notes); }
    if (fields.length === 0) return this.getPassRule(id);
    run(`UPDATE pass_rules SET ${fields.join(",")} WHERE id=?`, [...vals, id]);
    return this.getPassRule(id);
  }
  clonePassRule(id: number): PassRule | undefined {
    const orig = this.getPassRule(id);
    if (!orig) return undefined;
    return this.createPassRule({ ...orig, name: `${orig.name} (Copy)` });
  }

  // ─── Customers ────────────────────────────────────────────────────────────
  getAllCustomers(): Customer[] {
    return getAll<Customer>("SELECT * FROM customers ORDER BY id");
  }
  searchCustomers(query: string): Customer[] {
    const q = `%${query}%`;
    return getAll<Customer>("SELECT * FROM customers WHERE name LIKE ? OR phone LIKE ? OR email LIKE ?", [q, q, q]);
  }
  getCustomer(id: number): Customer | undefined {
    return getOne<Customer>("SELECT * FROM customers WHERE id=?", [id]);
  }
  createCustomer(data: InsertCustomer): Customer {
    return insertReturning<Customer>(
      "INSERT INTO customers (name,phone,email,notes,is_active,created_at) VALUES (?,?,?,?,?,?)",
      [data.name, data.phone, data.email, data.notes, data.isActive ? 1 : 0, now()]
    );
  }
  updateCustomer(id: number, data: Partial<InsertCustomer>): Customer | undefined {
    const fields: string[] = [];
    const vals: any[] = [];
    if (data.name !== undefined) { fields.push("name=?"); vals.push(data.name); }
    if (data.phone !== undefined) { fields.push("phone=?"); vals.push(data.phone); }
    if (data.email !== undefined) { fields.push("email=?"); vals.push(data.email); }
    if (data.notes !== undefined) { fields.push("notes=?"); vals.push(data.notes); }
    if (data.isActive !== undefined) { fields.push("is_active=?"); vals.push(data.isActive ? 1 : 0); }
    if (fields.length === 0) return this.getCustomer(id);
    run(`UPDATE customers SET ${fields.join(",")} WHERE id=?`, [...vals, id]);
    return this.getCustomer(id);
  }

  // ─── Vehicles ─────────────────────────────────────────────────────────────
  getVehiclesByCustomer(customerId: number): Vehicle[] {
    return getAll<Vehicle>("SELECT * FROM vehicles WHERE customer_id=?", [customerId]);
  }
  getVehicleByPlate(plate: string): Vehicle | undefined {
    return getOne<Vehicle>("SELECT * FROM vehicles WHERE plate=?", [normalizePlate(plate)]);
  }
  createVehicle(data: InsertVehicle): Vehicle {
    return insertReturning<Vehicle>(
      "INSERT INTO vehicles (customer_id,plate,make,model,color,is_active) VALUES (?,?,?,?,?,?)",
      [data.customerId, normalizePlate(data.plate), data.make, data.model, data.color, data.isActive ? 1 : 0]
    );
  }
  updateVehicle(id: number, data: Partial<InsertVehicle>): Vehicle | undefined {
    const fields: string[] = [];
    const vals: any[] = [];
    if (data.plate !== undefined) { fields.push("plate=?"); vals.push(normalizePlate(data.plate)); }
    if (data.make !== undefined) { fields.push("make=?"); vals.push(data.make); }
    if (data.model !== undefined) { fields.push("model=?"); vals.push(data.model); }
    if (data.color !== undefined) { fields.push("color=?"); vals.push(data.color); }
    if (data.isActive !== undefined) { fields.push("is_active=?"); vals.push(data.isActive ? 1 : 0); }
    if (fields.length === 0) return getOne<Vehicle>("SELECT * FROM vehicles WHERE id=?", [id]);
    run(`UPDATE vehicles SET ${fields.join(",")} WHERE id=?`, [...vals, id]);
    return getOne<Vehicle>("SELECT * FROM vehicles WHERE id=?", [id]);
  }

  // ─── Customer Passes ──────────────────────────────────────────────────────
  getPassesByCustomer(customerId: number): CustomerPass[] {
    return getAll<CustomerPass>("SELECT * FROM customer_passes WHERE customer_id=? ORDER BY id DESC", [customerId]);
  }
  getActivePassByCustomer(customerId: number): CustomerPass | undefined {
    return getOne<CustomerPass>("SELECT * FROM customer_passes WHERE customer_id=? AND status='active' LIMIT 1", [customerId]);
  }
  assignPass(data: InsertCustomerPass): CustomerPass {
    return insertReturning<CustomerPass>(
      "INSERT INTO customer_passes (customer_id,pass_rule_id,service_package_id,status,washes_remaining,washes_used,renewal_date,purchased_at,assigned_by_staff_id,notes) VALUES (?,?,?,?,?,?,?,?,?,?)",
      [data.customerId, data.passRuleId, data.servicePackageId ?? null, data.status, data.washesRemaining ?? null, data.washesUsed ?? 0, data.renewalDate ?? null, now(), data.assignedByStaffId ?? null, data.notes ?? ""]
    );
  }
  updatePass(id: number, data: Partial<InsertCustomerPass>): CustomerPass | undefined {
    const fields: string[] = [];
    const vals: any[] = [];
    if (data.status !== undefined) { fields.push("status=?"); vals.push(data.status); }
    if (data.washesRemaining !== undefined) { fields.push("washes_remaining=?"); vals.push(data.washesRemaining); }
    if (data.washesUsed !== undefined) { fields.push("washes_used=?"); vals.push(data.washesUsed); }
    if (data.renewalDate !== undefined) { fields.push("renewal_date=?"); vals.push(data.renewalDate); }
    if (data.notes !== undefined) { fields.push("notes=?"); vals.push(data.notes); }
    if (fields.length === 0) return getOne<CustomerPass>("SELECT * FROM customer_passes WHERE id=?", [id]);
    run(`UPDATE customer_passes SET ${fields.join(",")} WHERE id=?`, [...vals, id]);
    return getOne<CustomerPass>("SELECT * FROM customer_passes WHERE id=?", [id]);
  }

  // ─── Plate Lookup ─────────────────────────────────────────────────────────
  lookupByPlate(plate: string) {
    const vehicle = this.getVehicleByPlate(plate);
    if (!vehicle) return undefined;
    const customer = this.getCustomer(vehicle.customerId);
    if (!customer) return undefined;
    const pass = this.getActivePassByCustomer(customer.id);
    const vehicles = this.getVehiclesByCustomer(customer.id);
    return { vehicle, customer, pass, vehicles };
  }

  // ─── Redemptions ──────────────────────────────────────────────────────────
  redeemWash(passId: number, vehicleId: number, customerId: number, staffId: number, packageId: number | null): Redemption {
    const pass = getOne<CustomerPass>("SELECT * FROM customer_passes WHERE id=?", [passId]);
    if (!pass) throw new Error("Pass not found");

    if (pass.washesRemaining !== null && pass.washesRemaining !== undefined) {
      if (pass.washesRemaining <= 0) throw new Error("No washes remaining");
      run("UPDATE customer_passes SET washes_remaining=?, washes_used=? WHERE id=?",
        [pass.washesRemaining - 1, pass.washesUsed + 1, passId]);
    } else {
      run("UPDATE customer_passes SET washes_used=? WHERE id=?", [pass.washesUsed + 1, passId]);
    }

    return insertReturning<Redemption>(
      "INSERT INTO redemptions (customer_pass_id,customer_id,vehicle_id,staff_id,redeemed_at,is_reversed,service_package_id) VALUES (?,?,?,?,?,0,?)",
      [passId, customerId, vehicleId, staffId, now(), packageId ?? null]
    );
  }

  reverseRedemption(redemptionId: number, staffId: number, reason: string): Redemption | undefined {
    const redemption = getOne<Redemption>("SELECT * FROM redemptions WHERE id=?", [redemptionId]);
    if (!redemption || redemption.isReversed) return undefined;

    const pass = getOne<CustomerPass>("SELECT * FROM customer_passes WHERE id=?", [redemption.customerPassId]);
    if (pass) {
      if (pass.washesRemaining !== null && pass.washesRemaining !== undefined) {
        run("UPDATE customer_passes SET washes_remaining=?, washes_used=? WHERE id=?",
          [pass.washesRemaining + 1, Math.max(0, pass.washesUsed - 1), pass.id]);
      } else {
        run("UPDATE customer_passes SET washes_used=? WHERE id=?", [Math.max(0, pass.washesUsed - 1), pass.id]);
      }
    }

    run("UPDATE redemptions SET is_reversed=1, reversed_at=?, reversed_by_staff_id=?, reversal_reason=? WHERE id=?",
      [now(), staffId, reason, redemptionId]);
    persist();
    return getOne<Redemption>("SELECT * FROM redemptions WHERE id=?", [redemptionId]);
  }

  getRedemptionsByCustomer(customerId: number): Redemption[] {
    return getAll<Redemption>("SELECT * FROM redemptions WHERE customer_id=? ORDER BY redeemed_at DESC", [customerId]);
  }
  getRedemptionsByVehicle(vehicleId: number): Redemption[] {
    return getAll<Redemption>("SELECT * FROM redemptions WHERE vehicle_id=? ORDER BY redeemed_at DESC", [vehicleId]);
  }
  getRecentRedemptions(limit = 50): Redemption[] {
    return getAll<Redemption>("SELECT * FROM redemptions ORDER BY redeemed_at DESC LIMIT ?", [limit]);
  }

  // ─── Audit Log ────────────────────────────────────────────────────────────
  log(action: string, entityType: string, entityId: number | null, staffId: number | null, staffName: string, description: string, meta?: object) {
    run(
      "INSERT INTO audit_log (action,entity_type,entity_id,staff_id,staff_name,description,meta,created_at) VALUES (?,?,?,?,?,?,?,?)",
      [action, entityType, entityId ?? null, staffId ?? null, staffName, description, JSON.stringify(meta ?? {}), now()]
    );
  }
  getAuditLog(limit = 100): AuditLog[] {
    return getAll<AuditLog>("SELECT * FROM audit_log ORDER BY created_at DESC LIMIT ?", [limit]);
  }

  // ─── Dashboard ────────────────────────────────────────────────────────────
  getDashboardStats() {
    const activeCustomers = (getOne<any>("SELECT COUNT(*) as c FROM customers WHERE is_active=1") ?? {}).c ?? 0;
    const activeSubs = (getOne<any>("SELECT COUNT(*) as c FROM customer_passes WHERE status='active' AND pass_rule_id IN (SELECT id FROM pass_rules WHERE billing_type='recurring')") ?? {}).c ?? 0;
    const prepaidPasses = (getOne<any>("SELECT COUNT(*) as c FROM customer_passes WHERE pass_rule_id IN (SELECT id FROM pass_rules WHERE billing_type='prepaid')") ?? {}).c ?? 0;
    const totalRedeemed = (getOne<any>("SELECT COUNT(*) as c FROM redemptions WHERE is_reversed=0") ?? {}).c ?? 0;
    const remaining = (getOne<any>("SELECT COALESCE(SUM(washes_remaining),0) as t FROM customer_passes WHERE status='active'") ?? {}).t ?? 0;
    const reversals = (getOne<any>("SELECT COUNT(*) as c FROM redemptions WHERE is_reversed=1") ?? {}).c ?? 0;
    const recentRedemptions = this.getRecentRedemptions(10);
    return { totalActiveCustomers: activeCustomers, totalActiveSubscriptions: activeSubs, totalPrepaidPasses: prepaidPasses, totalWashesRedeemed: totalRedeemed, totalWashesRemaining: remaining, totalReversals: reversals, recentRedemptions };
  }
}

export const storage = new SqliteStorage();

// ─── Seed Demo Data ───────────────────────────────────────────────────────────
function seedDemoData() {
  const existing = getAll("SELECT id FROM staff LIMIT 1");
  if (existing.length > 0) return;

  const admin = storage.createStaff({ name: "Admin", email: "admin@wavewash.ca", pin: "1234", role: "admin", isActive: true });
  const staff1 = storage.createStaff({ name: "Sarah M.", email: "sarah@wavewash.ca", pin: "2222", role: "staff", isActive: true });
  const staff2 = storage.createStaff({ name: "Jordan K.", email: "jordan@wavewash.ca", pin: "3333", role: "staff", isActive: true });

  const pkgWash = storage.createServicePackage({ name: "Wash Only", description: "Exterior touchless wash", isActive: true, sortOrder: 1 });
  const pkgVacuum = storage.createServicePackage({ name: "Wash + Vacuum", description: "Exterior wash with interior vacuum", isActive: true, sortOrder: 2 });
  const pkgFull = storage.createServicePackage({ name: "Full Detail", description: "Wash + Vacuum + Interior Sanitizing", isActive: true, sortOrder: 3 });

  const rule6 = storage.createPassRule({ name: "6-Wash Bundle", billingType: "prepaid", washCount: 6, isUnlimited: false, maxVehicles: 1, servicePackageId: pkgWash.id, price: 49, isActive: true, notes: "" });
  const rule10 = storage.createPassRule({ name: "10-Wash Bundle", billingType: "prepaid", washCount: 10, isUnlimited: false, maxVehicles: 1, servicePackageId: pkgWash.id, price: 79, isActive: true, notes: "" });
  const ruleFamily = storage.createPassRule({ name: "Family Plan – 10 Washes", billingType: "prepaid", washCount: 10, isUnlimited: false, maxVehicles: 2, servicePackageId: pkgVacuum.id, price: 99, isActive: true, notes: "Up to 2 family vehicles" });
  const ruleMthly = storage.createPassRule({ name: "Monthly Unlimited", billingType: "recurring", washCount: null, isUnlimited: true, maxVehicles: 1, servicePackageId: pkgWash.id, price: 39, isActive: true, notes: "Renews monthly" });
  const ruleMthlyPremium = storage.createPassRule({ name: "Monthly Premium", billingType: "recurring", washCount: null, isUnlimited: true, maxVehicles: 2, servicePackageId: pkgFull.id, price: 69, isActive: true, notes: "Unlimited full detail, 2 vehicles" });

  const c1 = storage.createCustomer({ name: "Priya Sharma", phone: "519-555-0101", email: "priya@email.com", notes: "Prefers morning slots", isActive: true });
  const c2 = storage.createCustomer({ name: "Mike Chen", phone: "519-555-0202", email: "mike@email.com", notes: "", isActive: true });
  const c3 = storage.createCustomer({ name: "Taylor & Jordan Smith", phone: "519-555-0303", email: "smithfamily@email.com", notes: "Family plan – both vehicles", isActive: true });
  const c4 = storage.createCustomer({ name: "Raj Patel", phone: "519-555-0404", email: "raj@email.com", notes: "Monthly subscriber", isActive: true });
  const c5 = storage.createCustomer({ name: "Emily Nguyen", phone: "519-555-0505", email: "emily@email.com", notes: "", isActive: true });

  const v1 = storage.createVehicle({ customerId: c1.id, plate: "ABCD123", make: "Toyota", model: "Camry", color: "Silver", isActive: true });
  const v2 = storage.createVehicle({ customerId: c2.id, plate: "XY22CWO", make: "Honda", model: "Civic", color: "Blue", isActive: true });
  const v3a = storage.createVehicle({ customerId: c3.id, plate: "SMITH01", make: "Ford", model: "Explorer", color: "Black", isActive: true });
  const v3b = storage.createVehicle({ customerId: c3.id, plate: "SMITH02", make: "Kia", model: "Sorento", color: "White", isActive: true });
  const v4 = storage.createVehicle({ customerId: c4.id, plate: "RAJ2026", make: "Tesla", model: "Model 3", color: "Red", isActive: true });
  const v5 = storage.createVehicle({ customerId: c5.id, plate: "EM5NGYN", make: "Mazda", model: "CX-5", color: "Grey", isActive: true });

  const p1 = storage.assignPass({ customerId: c1.id, passRuleId: rule6.id, servicePackageId: pkgWash.id, status: "active", washesRemaining: 4, washesUsed: 2, renewalDate: null, assignedByStaffId: admin.id, notes: "" });
  const p2 = storage.assignPass({ customerId: c2.id, passRuleId: rule10.id, servicePackageId: pkgWash.id, status: "active", washesRemaining: 7, washesUsed: 3, renewalDate: null, assignedByStaffId: admin.id, notes: "" });
  const p3 = storage.assignPass({ customerId: c3.id, passRuleId: ruleFamily.id, servicePackageId: pkgVacuum.id, status: "active", washesRemaining: 8, washesUsed: 2, renewalDate: null, assignedByStaffId: admin.id, notes: "Family plan" });
  const p4 = storage.assignPass({ customerId: c4.id, passRuleId: ruleMthly.id, servicePackageId: pkgWash.id, status: "active", washesRemaining: null, washesUsed: 5, renewalDate: "2026-07-21", assignedByStaffId: admin.id, notes: "" });
  const p5 = storage.assignPass({ customerId: c5.id, passRuleId: ruleMthlyPremium.id, servicePackageId: pkgFull.id, status: "active", washesRemaining: null, washesUsed: 3, renewalDate: "2026-07-21", assignedByStaffId: admin.id, notes: "" });

  const ts = (d: number) => new Date(Date.now() - d * 86400000).toISOString();
  const seedRows = [
    [p1.id, c1.id, v1.id, staff1.id, ts(5), pkgWash.id],
    [p1.id, c1.id, v1.id, staff1.id, ts(12), pkgWash.id],
    [p2.id, c2.id, v2.id, staff2.id, ts(3), pkgWash.id],
    [p2.id, c2.id, v2.id, staff1.id, ts(8), pkgWash.id],
    [p2.id, c2.id, v2.id, staff1.id, ts(15), pkgWash.id],
    [p3.id, c3.id, v3a.id, staff2.id, ts(2), pkgVacuum.id],
    [p3.id, c3.id, v3b.id, staff2.id, ts(7), pkgVacuum.id],
    [p4.id, c4.id, v4.id, staff1.id, ts(1), pkgWash.id],
    [p4.id, c4.id, v4.id, staff2.id, ts(4), pkgWash.id],
    [p5.id, c5.id, v5.id, admin.id, ts(6), pkgFull.id],
    [p5.id, c5.id, v5.id, admin.id, ts(11), pkgFull.id],
  ];
  for (const r of seedRows) {
    run("INSERT INTO redemptions (customer_pass_id,customer_id,vehicle_id,staff_id,redeemed_at,is_reversed,service_package_id) VALUES (?,?,?,?,?,0,?)", r);
  }
  run("UPDATE redemptions SET is_reversed=1, reversed_at=?, reversed_by_staff_id=?, reversal_reason=? WHERE id=(SELECT MAX(id) FROM redemptions WHERE is_reversed=0)",
    [ts(10), admin.id, "Customer came twice by mistake"]);

  storage.log("login", "staff", admin.id, admin.id, admin.name, "Admin logged in");
  storage.log("assign_pass", "customer", c1.id, admin.id, admin.name, "Assigned 6-Wash Bundle to Priya Sharma");
  storage.log("assign_pass", "customer", c3.id, admin.id, admin.name, "Assigned Family Plan to Smith Family");
  storage.log("reverse", "redemption", null, admin.id, admin.name, "Reversed redemption – duplicate entry", { reason: "Customer came twice by mistake" });
}

// ─── Export async init (called from server/index.ts) ─────────────────────────
export { initDb };
