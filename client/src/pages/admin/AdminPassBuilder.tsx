import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Plus, Copy, Edit3, EyeOff, Eye, Package, Droplets, Car, DollarSign, RefreshCw, Hash } from "lucide-react";

const emptyForm = {
  name: "", price: "", washCount: "", isUnlimited: false, billingType: "prepaid",
  maxVehicles: "1", servicePackageId: "", notes: "", isActive: true,
};

export default function AdminPassBuilder() {
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);

  const { data: passRules = [] } = useQuery({ queryKey: ["/api/pass-rules"] });
  const { data: packages = [] } = useQuery({ queryKey: ["/api/service-packages"] });

  const activePackages = (packages as any[]).filter((p: any) => p.isActive);

  const openCreate = () => {
    setEditId(null);
    setForm({ ...emptyForm });
    setShowForm(true);
  };

  const openEdit = (rule: any) => {
    setEditId(rule.id);
    setForm({
      name: rule.name,
      price: String(rule.price),
      washCount: rule.washCount ? String(rule.washCount) : "",
      isUnlimited: rule.isUnlimited,
      billingType: rule.billingType,
      maxVehicles: String(rule.maxVehicles),
      servicePackageId: rule.servicePackageId ? String(rule.servicePackageId) : "",
      notes: rule.notes ?? "",
      isActive: rule.isActive,
    });
    setShowForm(true);
  };

  const handleClone = async (id: number) => {
    try {
      const res = await apiRequest("POST", `/api/pass-rules/${id}/clone`, {});
      if (!res.ok) throw new Error("Clone failed");
      toast({ title: "Pass cloned!" });
      queryClient.invalidateQueries({ queryKey: ["/api/pass-rules"] });
    } catch {
      toast({ title: "Error cloning pass", variant: "destructive" });
    }
  };

  const handleToggleActive = async (rule: any) => {
    try {
      await apiRequest("PATCH", `/api/pass-rules/${rule.id}`, { isActive: !rule.isActive });
      queryClient.invalidateQueries({ queryKey: ["/api/pass-rules"] });
    } catch {
      toast({ title: "Error updating pass", variant: "destructive" });
    }
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) return;
    setLoading(true);
    try {
      const payload = {
        name: form.name,
        price: parseFloat(form.price) || 0,
        washCount: form.isUnlimited ? null : (parseInt(form.washCount) || null),
        isUnlimited: form.isUnlimited,
        billingType: form.billingType,
        maxVehicles: parseInt(form.maxVehicles) || 1,
        servicePackageId: form.servicePackageId ? parseInt(form.servicePackageId) : null,
        notes: form.notes,
        isActive: form.isActive,
      };
      if (editId) {
        const res = await apiRequest("PATCH", `/api/pass-rules/${editId}`, payload);
        if (!res.ok) throw new Error("Update failed");
        toast({ title: "Pass updated!" });
      } else {
        const res = await apiRequest("POST", "/api/pass-rules", payload);
        if (!res.ok) throw new Error("Create failed");
        toast({ title: "Pass created!" });
      }
      setShowForm(false);
      queryClient.invalidateQueries({ queryKey: ["/api/pass-rules"] });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const getPkg = (id: number | null) => (packages as any[]).find((p: any) => p.id === id);

  return (
    <div className="p-4 max-w-2xl mx-auto pb-24 space-y-4">
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="text-xl font-bold">Pass Builder</h1>
          <p className="text-sm text-muted-foreground">Create and manage pass templates</p>
        </div>
        <Button size="sm" onClick={openCreate} data-testid="button-create-pass">
          <Plus size={14} className="mr-1" /> New Pass
        </Button>
      </div>

      {/* Pass cards */}
      <div className="space-y-3">
        {(passRules as any[]).map((rule: any) => {
          const pkg = getPkg(rule.servicePackageId);
          return (
            <Card key={rule.id} className={!rule.isActive ? "opacity-60" : ""} data-testid={`card-pass-${rule.id}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-base">{rule.name}</h3>
                      <Badge variant={rule.billingType === "recurring" ? "default" : "secondary"} className="text-xs">
                        {rule.billingType === "recurring" ? "Monthly" : "Prepaid"}
                      </Badge>
                      {!rule.isActive && <Badge variant="outline" className="text-xs">Inactive</Badge>}
                    </div>
                    {rule.notes && <p className="text-xs text-muted-foreground mt-0.5 truncate">{rule.notes}</p>}
                  </div>
                  <span className="text-xl font-bold text-primary shrink-0">${rule.price}</span>
                </div>

                <div className="grid grid-cols-2 gap-2 mb-3">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Hash size={13} className="text-primary/60" />
                    <span>{rule.isUnlimited ? "Unlimited washes" : `${rule.washCount} washes`}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Car size={13} className="text-primary/60" />
                    <span>{rule.maxVehicles} vehicle{rule.maxVehicles > 1 ? "s" : ""} max</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Droplets size={13} className="text-sky-500" />
                    <span>{pkg?.name ?? "Any service"}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <RefreshCw size={13} className="text-primary/60" />
                    <span>{rule.billingType === "recurring" ? "Auto-renews monthly" : "No expiry"}</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => openEdit(rule)} data-testid={`button-edit-pass-${rule.id}`}>
                    <Edit3 size={12} className="mr-1" /> Edit
                  </Button>
                  <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => handleClone(rule.id)} data-testid={`button-clone-pass-${rule.id}`}>
                    <Copy size={12} className="mr-1" /> Clone
                  </Button>
                  <Button size="sm" variant="ghost" className="text-xs" onClick={() => handleToggleActive(rule)} data-testid={`button-toggle-pass-${rule.id}`}>
                    {rule.isActive ? <EyeOff size={14} /> : <Eye size={14} />}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {(passRules as any[]).length === 0 && (
          <Card className="border-dashed">
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              No passes yet. Create your first pass template.
            </CardContent>
          </Card>
        )}
      </div>

      {/* Form dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-sm max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? "Edit Pass" : "Create New Pass"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            {/* Name */}
            <div>
              <Label className="text-xs mb-1 block">Pass Name *</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. 6-Wash Bundle" data-testid="input-pass-name" />
            </div>

            {/* Price */}
            <div>
              <Label className="text-xs mb-1 block">Price ($)</Label>
              <div className="relative">
                <DollarSign size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} placeholder="49.00" className="pl-8" type="number" step="0.01" data-testid="input-pass-price" />
              </div>
            </div>

            {/* Billing type */}
            <div>
              <Label className="text-xs mb-1 block">Billing Type</Label>
              <Select value={form.billingType} onValueChange={v => setForm(f => ({ ...f, billingType: v }))}>
                <SelectTrigger data-testid="select-billing-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="prepaid">Prepaid (fixed washes)</SelectItem>
                  <SelectItem value="recurring">Recurring Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Wash count / unlimited */}
            <div className="flex items-center justify-between">
              <Label className="text-xs">Unlimited Washes</Label>
              <Switch checked={form.isUnlimited} onCheckedChange={v => setForm(f => ({ ...f, isUnlimited: v }))} data-testid="switch-unlimited" />
            </div>

            {!form.isUnlimited && (
              <div>
                <Label className="text-xs mb-1 block">Number of Washes</Label>
                <Input value={form.washCount} onChange={e => setForm(f => ({ ...f, washCount: e.target.value }))} placeholder="e.g. 6" type="number" min="1" data-testid="input-wash-count" />
              </div>
            )}

            {/* Max vehicles */}
            <div>
              <Label className="text-xs mb-1 block">Max Vehicles</Label>
              <Select value={form.maxVehicles} onValueChange={v => setForm(f => ({ ...f, maxVehicles: v }))}>
                <SelectTrigger data-testid="select-max-vehicles"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 Vehicle</SelectItem>
                  <SelectItem value="2">2 Vehicles (Family)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Service package */}
            <div>
              <Label className="text-xs mb-1 block">Service Package</Label>
              <Select value={form.servicePackageId} onValueChange={v => setForm(f => ({ ...f, servicePackageId: v }))}>
                <SelectTrigger data-testid="select-service-package"><SelectValue placeholder="None specified" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">None specified</SelectItem>
                  {activePackages.map((p: any) => (
                    <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Notes */}
            <div>
              <Label className="text-xs mb-1 block">Notes</Label>
              <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} className="text-sm" placeholder="Optional internal notes" />
            </div>

            {/* Active toggle */}
            <div className="flex items-center justify-between">
              <Label className="text-xs">Active (visible to assign)</Label>
              <Switch checked={form.isActive} onCheckedChange={v => setForm(f => ({ ...f, isActive: v }))} />
            </div>

            {/* Actions */}
            <div className="flex gap-2 pt-1">
              <Button variant="outline" className="flex-1" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button className="flex-1" disabled={!form.name.trim() || loading} onClick={handleSubmit} data-testid="button-save-pass">
                {loading ? "Saving..." : editId ? "Save Changes" : "Create Pass"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
