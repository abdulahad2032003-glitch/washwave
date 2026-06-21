import type { Express, Request, Response, NextFunction } from "express";
import type { Server } from "http";
import { storage } from "./storage";

// ─── Auth middleware ──────────────────────────────────────────────────────────
function isAuthenticated(req: Request, res: Response, next: NextFunction) {
  if (req.session?.staffId) return next();
  return res.status(401).json({ error: "Not authenticated" });
}

export function registerRoutes(httpServer: Server, app: Express) {
  // ─── Auth ─────────────────────────────────────────────────────────────────
  app.post("/api/auth/login", (req, res) => {
    const { pin } = req.body;
    if (!pin) return res.status(400).json({ error: "PIN required" });
    const staff = storage.getStaffByPin(pin);
    if (!staff) return res.status(401).json({ error: "Invalid PIN" });
    // Write session — explicitly save to guarantee Set-Cookie is sent
    req.session.staffId = staff.id;
    req.session.staffRole = staff.role;
    req.session.staffName = staff.name;
    req.session.save((err) => {
      if (err) return res.status(500).json({ error: "Session error" });
      return res.json({ staff });
    });
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy(() => {
      res.clearCookie("__Host-ww.sid", { path: "/" });
      res.json({ ok: true });
    });
  });

  app.get("/api/auth/me", (req, res) => {
    if (!req.session?.staffId) return res.status(401).json({ error: "Not authenticated" });
    const staff = storage.getStaffById(req.session.staffId);
    if (!staff) return res.status(401).json({ error: "Not authenticated" });
    return res.json({ staff });
  });

  // ─── Staff ────────────────────────────────────────────────────────────────
  app.get("/api/staff", isAuthenticated, (_req, res) => res.json(storage.getAllStaff()));
  app.post("/api/staff", isAuthenticated, (req, res) => {
    try {
      const s = storage.createStaff(req.body);
      return res.json(s);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  });
  app.patch("/api/staff/:id", isAuthenticated, (req, res) => {
    const s = storage.updateStaff(Number(req.params.id), req.body);
    if (!s) return res.status(404).json({ error: "Not found" });
    return res.json(s);
  });

  // ─── Service Packages ────────────────────────────────────────────────────
  app.get("/api/service-packages", isAuthenticated, (_req, res) => res.json(storage.getServicePackages()));
  app.post("/api/service-packages", isAuthenticated, (req, res) => {
    const p = storage.createServicePackage(req.body);
    return res.json(p);
  });
  app.patch("/api/service-packages/:id", isAuthenticated, (req, res) => {
    const p = storage.updateServicePackage(Number(req.params.id), req.body);
    if (!p) return res.status(404).json({ error: "Not found" });
    return res.json(p);
  });

  // ─── Pass Rules ───────────────────────────────────────────────────────────
  app.get("/api/pass-rules", isAuthenticated, (_req, res) => res.json(storage.getPassRules()));
  app.post("/api/pass-rules", isAuthenticated, (req, res) => {
    const p = storage.createPassRule(req.body);
    storage.log("create_pass_rule", "pass_rule", p.id, null, "system", `Created pass rule: ${p.name}`);
    return res.json(p);
  });
  app.patch("/api/pass-rules/:id", isAuthenticated, (req, res) => {
    const p = storage.updatePassRule(Number(req.params.id), req.body);
    if (!p) return res.status(404).json({ error: "Not found" });
    storage.log("edit_pass_rule", "pass_rule", p.id, null, "system", `Updated pass rule: ${p.name}`);
    return res.json(p);
  });
  app.post("/api/pass-rules/:id/clone", isAuthenticated, (req, res) => {
    const p = storage.clonePassRule(Number(req.params.id));
    if (!p) return res.status(404).json({ error: "Not found" });
    storage.log("clone_pass_rule", "pass_rule", p.id, null, "system", `Cloned pass rule: ${p.name}`);
    return res.json(p);
  });

  // ─── Customers ────────────────────────────────────────────────────────────
  app.get("/api/customers", isAuthenticated, (req, res) => {
    const q = req.query.q as string;
    if (q) return res.json(storage.searchCustomers(q));
    return res.json(storage.getAllCustomers());
  });
  app.get("/api/customers/:id", isAuthenticated, (req, res) => {
    const c = storage.getCustomer(Number(req.params.id));
    if (!c) return res.status(404).json({ error: "Not found" });
    return res.json(c);
  });
  app.post("/api/customers", isAuthenticated, (req, res) => {
    try {
      const c = storage.createCustomer(req.body);
      const staffId = req.body.staffId;
      const staffName = req.body.staffName ?? "staff";
      storage.log("create_customer", "customer", c.id, staffId, staffName, `Created customer: ${c.name}`);
      return res.json(c);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  });
  app.patch("/api/customers/:id", isAuthenticated, (req, res) => {
    const c = storage.updateCustomer(Number(req.params.id), req.body);
    if (!c) return res.status(404).json({ error: "Not found" });
    const staffId = req.body.staffId;
    const staffName = req.body.staffName ?? "staff";
    storage.log("edit_customer", "customer", c.id, staffId, staffName, `Edited customer: ${c.name}`);
    return res.json(c);
  });

  // ─── Vehicles ────────────────────────────────────────────────────────────
  app.get("/api/customers/:id/vehicles", isAuthenticated, (req, res) => {
    return res.json(storage.getVehiclesByCustomer(Number(req.params.id)));
  });
  app.post("/api/vehicles", isAuthenticated, (req, res) => {
    try {
      const v = storage.createVehicle(req.body);
      storage.log("add_vehicle", "vehicle", v.id, null, "staff", `Added vehicle ${v.plate}`);
      return res.json(v);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  });
  app.patch("/api/vehicles/:id", isAuthenticated, (req, res) => {
    const v = storage.updateVehicle(Number(req.params.id), req.body);
    if (!v) return res.status(404).json({ error: "Not found" });
    return res.json(v);
  });

  // ─── Plate Lookup ────────────────────────────────────────────────────────
  app.get("/api/lookup/:plate", isAuthenticated, (req, res) => {
    const result = storage.lookupByPlate(req.params.plate);
    if (!result) return res.status(404).json({ error: "Plate not found" });

    // Enrich with pass rule & service package
    const passRule = result.pass ? storage.getPassRule(result.pass.passRuleId) : null;
    const allPkgs = storage.getServicePackages();
    const pkgMap = Object.fromEntries(allPkgs.map(p => [p.id, p]));

    return res.json({ ...result, passRule, pkgMap });
  });

  // ─── Customer Passes ─────────────────────────────────────────────────────
  app.get("/api/customers/:id/passes", isAuthenticated, (req, res) => {
    const passes = storage.getPassesByCustomer(Number(req.params.id));
    const rules = storage.getPassRules();
    const pkgs = storage.getServicePackages();
    const ruleMap = Object.fromEntries(rules.map(r => [r.id, r]));
    const pkgMap = Object.fromEntries(pkgs.map(p => [p.id, p]));
    return res.json({ passes, ruleMap, pkgMap });
  });
  app.post("/api/passes", isAuthenticated, (req, res) => {
    try {
      const rule = storage.getPassRule(req.body.passRuleId);
      if (!rule) return res.status(400).json({ error: "Pass rule not found" });
      const washesRemaining = rule.isUnlimited ? null : (rule.washCount ?? null);
      const p = storage.assignPass({ ...req.body, washesRemaining, washesUsed: 0, status: "active" });
      const staffName = req.body.staffName ?? "staff";
      storage.log("assign_pass", "customer", req.body.customerId, req.body.assignedByStaffId, staffName, `Assigned pass to customer ${req.body.customerId}`);
      return res.json(p);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  });
  app.patch("/api/passes/:id", isAuthenticated, (req, res) => {
    const p = storage.updatePass(Number(req.params.id), req.body);
    if (!p) return res.status(404).json({ error: "Not found" });
    return res.json(p);
  });

  // ─── Redemptions ─────────────────────────────────────────────────────────
  app.post("/api/redeem", isAuthenticated, (req, res) => {
    const { passId, vehicleId, customerId, staffId, packageId, staffName } = req.body;
    try {
      const redemption = storage.redeemWash(passId, vehicleId, customerId, staffId, packageId ?? null);
      storage.log("redeem", "redemption", redemption.id, staffId, staffName ?? "staff", `Redeemed wash for vehicle ${vehicleId}`);
      return res.json({ redemption });
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  });

  app.post("/api/redeem/:id/reverse", isAuthenticated, (req, res) => {
    const { staffId, reason, staffName } = req.body;
    const reversed = storage.reverseRedemption(Number(req.params.id), staffId, reason);
    if (!reversed) return res.status(404).json({ error: "Redemption not found or already reversed" });
    storage.log("reverse", "redemption", reversed.id, staffId, staffName ?? "staff", `Reversed redemption ${reversed.id}: ${reason}`);
    return res.json({ redemption: reversed });
  });

  app.get("/api/customers/:id/redemptions", isAuthenticated, (req, res) => {
    const redemptions = storage.getRedemptionsByCustomer(Number(req.params.id));
    const allStaff = storage.getAllStaff();
    const allVehicles = storage.getVehiclesByCustomer(Number(req.params.id));
    const allPkgs = storage.getServicePackages();
    const staffMap = Object.fromEntries(allStaff.map(s => [s.id, s]));
    const vehicleMap = Object.fromEntries(allVehicles.map(v => [v.id, v]));
    const pkgMap = Object.fromEntries(allPkgs.map(p => [p.id, p]));
    return res.json({ redemptions, staffMap, vehicleMap, pkgMap });
  });

  app.get("/api/redemptions", isAuthenticated, (req, res) => {
    const limit = Number(req.query.limit) || 100;
    const redemptions = storage.getRecentRedemptions(limit);
    const allStaff = storage.getAllStaff();
    const allCustomers = storage.getAllCustomers();
    const allVehicles = storage.getAllCustomers().flatMap(c => storage.getVehiclesByCustomer(c.id));
    const allPkgs = storage.getServicePackages();
    const staffMap = Object.fromEntries(allStaff.map(s => [s.id, s]));
    const customerMap = Object.fromEntries(allCustomers.map(c => [c.id, c]));
    const vehicleMap = Object.fromEntries(allVehicles.map(v => [v.id, v]));
    const pkgMap = Object.fromEntries(allPkgs.map(p => [p.id, p]));
    return res.json({ redemptions, staffMap, customerMap, vehicleMap, pkgMap });
  });

  // ─── Audit Log ────────────────────────────────────────────────────────────
  app.get("/api/audit", isAuthenticated, (req, res) => {
    const limit = Number(req.query.limit) || 200;
    return res.json(storage.getAuditLog(limit));
  });

  // ─── Dashboard ────────────────────────────────────────────────────────────
  app.get("/api/dashboard", isAuthenticated, (_req, res) => {
    return res.json(storage.getDashboardStats());
  });
}
