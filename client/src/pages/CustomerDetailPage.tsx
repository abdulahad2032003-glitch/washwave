import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Car, CreditCard, History, User, Plus,
  CheckCircle2, XCircle, Droplets, RotateCcw
} from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const custId = Number(id);
  const [, navigate] = useLocation();
  const { staff } = useAuth();
  const { toast } = useToast();
  const [showAssignPass, setShowAssignPass] = useState(false);
  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [editMode, setEditMode] = useState(false);

  const { data: customer, isLoading: custLoading } = useQuery({ queryKey: ["/api/customers", custId], queryFn: async () => {
    const r = await fetch(`${location.origin.includes("localhost") ? "" : ""}/api/customers/${custId}`);
    if (!r.ok) throw new Error("Not found");
    return r.json();
  }});

  const { data: vehiclesData } = useQuery({ queryKey: ["/api/customers", custId, "vehicles"] , queryFn: async () => {
    const r = await fetch(`/api/customers/${custId}/vehicles`);
    return r.json();
  }});

  const { data: passesData } = useQuery({ queryKey: ["/api/customers", custId, "passes"], queryFn: async () => {
    const r = await fetch(`/api/customers/${custId}/passes`);
    return r.json();
  }});

  const { data: redemptionsData } = useQuery({ queryKey: ["/api/customers", custId, "redemptions"], queryFn: async () => {
    const r = await fetch(`/api/customers/${custId}/redemptions`);
    return r.json();
  }});

  const { data: passRulesData } = useQuery({ queryKey: ["/api/pass-rules"] });
  const { data: packagesData } = useQuery({ queryKey: ["/api/service-packages"] });

  if (custLoading) return <div className="p-6 text-muted-foreground">Loading...</div>;
  if (!customer) return <div className="p-6">Customer not found</div>;

  const vehicles = vehiclesData ?? [];
  const { passes = [], ruleMap = {}, pkgMap: passPkgMap = {} } = passesData ?? {};
  const { redemptions = [], staffMap = {}, vehicleMap = {}, pkgMap = {} } = redemptionsData ?? {};
  const passRules = (passRulesData ?? []).filter((r: any) => r.isActive);
  const packages = (packagesData ?? []).filter((p: any) => p.isActive);
  const activePass = passes.find((p: any) => p.status === "active");

  return (
    <div className="p-4 max-w-2xl mx-auto pb-24">
      {/* Back */}
      <div className="flex items-center gap-2 mb-4 pt-2">
        <button onClick={() => navigate("/")} className="p-2 rounded-lg hover:bg-secondary transition-colors">
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-xl font-bold">{customer.name}</h1>
          <p className="text-sm text-muted-foreground">{customer.phone} {customer.email && `· ${customer.email}`}</p>
        </div>
      </div>

      {/* Active pass summary */}
      {activePass ? (
        <PassSummaryCard pass={activePass} rule={ruleMap[activePass.passRuleId]} pkg={passPkgMap[activePass.servicePackageId]} />
      ) : (
        <Card className="border-dashed mb-4">
          <CardContent className="p-4 text-center text-sm text-muted-foreground">
            No active pass · <button className="text-primary underline" onClick={() => setShowAssignPass(true)}>Assign one</button>
          </CardContent>
        </Card>
      )}

      {/* Action buttons */}
      <div className="flex gap-2 mb-4 flex-wrap">
        <Button size="sm" variant="outline" onClick={() => setShowAssignPass(true)} data-testid="button-assign-pass">
          <CreditCard size={14} className="mr-1" /> Assign Pass
        </Button>
        <Button size="sm" variant="outline" onClick={() => setShowAddVehicle(true)} data-testid="button-add-vehicle">
          <Car size={14} className="mr-1" /> Add Vehicle
        </Button>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="vehicles">
        <TabsList className="w-full">
          <TabsTrigger value="vehicles" className="flex-1">Vehicles ({vehicles.length})</TabsTrigger>
          <TabsTrigger value="passes" className="flex-1">Passes ({passes.length})</TabsTrigger>
          <TabsTrigger value="history" className="flex-1">History ({redemptions.length})</TabsTrigger>
        </TabsList>

        {/* Vehicles tab */}
        <TabsContent value="vehicles" className="space-y-2 mt-3">
          {vehicles.map((v: any) => (
            <Card key={v.id}>
              <CardContent className="p-3 flex items-center gap-3">
                <Car size={18} className="text-muted-foreground shrink-0" />
                <div className="flex-1">
                  <p className="plate-display font-bold">{v.plate}</p>
                  <p className="text-xs text-muted-foreground">{[v.color, v.make, v.model].filter(Boolean).join(" ") || "No details"}</p>
                </div>
                <Badge variant={v.isActive ? "default" : "secondary"} className="text-xs">{v.isActive ? "Active" : "Inactive"}</Badge>
              </CardContent>
            </Card>
          ))}
          {vehicles.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No vehicles linked yet</p>}
        </TabsContent>

        {/* Passes tab */}
        <TabsContent value="passes" className="space-y-2 mt-3">
          {passes.map((p: any) => (
            <Card key={p.id} className={p.status === "active" ? "border-primary/30" : ""}>
              <CardContent className="p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{ruleMap[p.passRuleId]?.name ?? "Pass"}</span>
                  <Badge variant={p.status === "active" ? "default" : "secondary"} className="text-xs capitalize">{p.status}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{passPkgMap[p.servicePackageId]?.name ?? ""}</p>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Used: {p.washesUsed}</span>
                  <span>Remaining: {p.washesRemaining ?? "∞"}</span>
                  <span>{new Date(p.purchasedAt).toLocaleDateString()}</span>
                </div>
              </CardContent>
            </Card>
          ))}
          {passes.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No passes yet</p>}
        </TabsContent>

        {/* History tab */}
        <TabsContent value="history" className="space-y-2 mt-3">
          {redemptions.map((r: any) => (
            <Card key={r.id} className={r.isReversed ? "opacity-60" : ""}>
              <CardContent className="p-3 flex items-start gap-3">
                {r.isReversed
                  ? <RotateCcw size={18} className="text-destructive mt-0.5 shrink-0" />
                  : <Droplets size={18} className="text-sky-500 mt-0.5 shrink-0" />}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="plate-display text-sm font-semibold truncate">{vehicleMap[r.vehicleId]?.plate ?? "?"}</p>
                    <span className="text-xs text-muted-foreground shrink-0">{formatTime(r.redeemedAt)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {pkgMap[r.servicePackageId]?.name ?? "—"} · {staffMap[r.staffId]?.name ?? "staff"}
                  </p>
                  {r.isReversed && <p className="text-xs text-destructive mt-0.5">Reversed: {r.reversalReason}</p>}
                </div>
              </CardContent>
            </Card>
          ))}
          {redemptions.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No wash history yet</p>}
        </TabsContent>
      </Tabs>

      {/* Assign Pass Dialog */}
      <AssignPassDialog
        open={showAssignPass}
        onClose={() => setShowAssignPass(false)}
        customerId={custId}
        passRules={passRules}
        packages={packages}
        staffId={staff!.id}
        staffName={staff!.name}
        onDone={() => {
          setShowAssignPass(false);
          queryClient.invalidateQueries({ queryKey: ["/api/customers", custId, "passes"] });
        }}
      />

      {/* Add Vehicle Dialog */}
      <AddVehicleDialog
        open={showAddVehicle}
        onClose={() => setShowAddVehicle(false)}
        customerId={custId}
        existingCount={vehicles.length}
        maxVehicles={activePass ? (ruleMap[activePass.passRuleId]?.maxVehicles ?? 1) : 2}
        onDone={() => {
          setShowAddVehicle(false);
          queryClient.invalidateQueries({ queryKey: ["/api/customers", custId, "vehicles"] });
        }}
      />
    </div>
  );
}

function PassSummaryCard({ pass, rule, pkg }: any) {
  const isRecurring = rule?.billingType === "recurring";
  return (
    <Card className="border-primary/40 bg-primary/5 mb-4">
      <CardContent className="p-4 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CreditCard size={16} className="text-primary" />
            <span className="font-bold text-sm">{rule?.name ?? "Active Pass"}</span>
          </div>
          <Badge>{isRecurring ? "Monthly" : "Prepaid"}</Badge>
        </div>
        {pkg && <p className="text-sm text-muted-foreground flex items-center gap-1"><Droplets size={13} className="text-sky-500" />{pkg.name}</p>}
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Washes remaining</span>
          <span className="text-3xl font-bold text-primary plate-display">{pass.washesRemaining ?? "∞"}</span>
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Used: {pass.washesUsed}</span>
          {pass.renewalDate && <span>Renews: {new Date(pass.renewalDate).toLocaleDateString()}</span>}
        </div>
      </CardContent>
    </Card>
  );
}

function AssignPassDialog({ open, onClose, customerId, passRules, packages, staffId, staffName, onDone }: any) {
  const { toast } = useToast();
  const [selectedRule, setSelectedRule] = useState("");
  const [selectedPkg, setSelectedPkg] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  const rule = passRules.find((r: any) => r.id === Number(selectedRule));

  const handleSubmit = async () => {
    if (!selectedRule) return;
    setLoading(true);
    try {
      const res = await apiRequest("POST", "/api/passes", {
        customerId,
        passRuleId: Number(selectedRule),
        servicePackageId: selectedPkg ? Number(selectedPkg) : (rule?.servicePackageId ?? null),
        status: "active",
        assignedByStaffId: staffId,
        staffName,
        notes,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast({ title: "Pass assigned!" });
      onDone();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Assign Pass</DialogTitle></DialogHeader>
        <div className="space-y-3 pt-2">
          <div>
            <Label className="text-xs mb-1 block">Pass</Label>
            <Select value={selectedRule} onValueChange={setSelectedRule}>
              <SelectTrigger data-testid="select-pass-rule"><SelectValue placeholder="Choose a pass..." /></SelectTrigger>
              <SelectContent>
                {passRules.map((r: any) => (
                  <SelectItem key={r.id} value={String(r.id)}>
                    {r.name} — ${r.price} · {r.billingType}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {rule && (
            <div className="text-xs bg-secondary/50 rounded-lg p-2 space-y-1">
              <p>Washes: {rule.isUnlimited ? "Unlimited" : rule.washCount}</p>
              <p>Max vehicles: {rule.maxVehicles}</p>
              <p>Billing: {rule.billingType}</p>
            </div>
          )}

          <div>
            <Label className="text-xs mb-1 block">Service Package (override)</Label>
            <Select value={selectedPkg} onValueChange={setSelectedPkg}>
              <SelectTrigger><SelectValue placeholder="Use pass default" /></SelectTrigger>
              <SelectContent>
                {packages.map((p: any) => (
                  <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-xs mb-1 block">Notes</Label>
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="text-sm" placeholder="Optional notes" />
          </div>

          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button className="flex-1" disabled={!selectedRule || loading} onClick={handleSubmit} data-testid="button-confirm-assign">
              {loading ? "Saving..." : "Assign Pass"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AddVehicleDialog({ open, onClose, customerId, existingCount, maxVehicles, onDone }: any) {
  const { toast } = useToast();
  const [plate, setPlate] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [color, setColor] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!plate.trim()) return;
    if (existingCount >= maxVehicles) {
      toast({ title: "Vehicle limit reached", description: `This pass allows ${maxVehicles} vehicle(s) max.`, variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest("POST", "/api/vehicles", { customerId, plate: plate.trim(), make, model, color, isActive: true });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast({ title: "Vehicle added!" });
      setPlate(""); setMake(""); setModel(""); setColor("");
      onDone();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Add Vehicle</DialogTitle></DialogHeader>
        <div className="space-y-3 pt-2">
          <div>
            <Label className="text-xs mb-1 block">Licence Plate *</Label>
            <Input value={plate} onChange={e => setPlate(e.target.value.toUpperCase())} placeholder="e.g. ABCD123" className="plate-display tracking-widest" data-testid="input-vehicle-plate" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs mb-1 block">Make</Label>
              <Input value={make} onChange={e => setMake(e.target.value)} placeholder="Toyota" />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Model</Label>
              <Input value={model} onChange={e => setModel(e.target.value)} placeholder="Camry" />
            </div>
          </div>
          <div>
            <Label className="text-xs mb-1 block">Color</Label>
            <Input value={color} onChange={e => setColor(e.target.value)} placeholder="Silver" />
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button className="flex-1" disabled={!plate.trim() || loading} onClick={handleSubmit} data-testid="button-confirm-vehicle">
              {loading ? "Saving..." : "Add Vehicle"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function formatTime(iso: string) {
  try {
    return format(new Date(iso), "MMM d, h:mm a");
  } catch {
    return iso;
  }
}
