import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Plus, UserCog, Edit3 } from "lucide-react";

export default function AdminStaff() {
  const { toast } = useToast();
  const { staff: currentStaff } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", email: "", pin: "", role: "staff", isActive: true });
  const [loading, setLoading] = useState(false);

  const { data: allStaff = [] } = useQuery({ queryKey: ["/api/staff"] });

  const openCreate = () => {
    setEditId(null);
    setForm({ name: "", email: "", pin: "", role: "staff", isActive: true });
    setShowForm(true);
  };

  const openEdit = (s: any) => {
    setEditId(s.id);
    setForm({ name: s.name, email: s.email, pin: "", role: s.role, isActive: s.isActive });
    setShowForm(true);
  };

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.email.trim()) return;
    if (!editId && !form.pin.trim()) {
      toast({ title: "PIN required", variant: "destructive" });
      return;
    }
    if (form.pin && form.pin.length !== 4) {
      toast({ title: "PIN must be 4 digits", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const payload: any = { name: form.name, email: form.email, role: form.role, isActive: form.isActive };
      if (form.pin) payload.pin = form.pin;
      if (editId) {
        await apiRequest("PATCH", `/api/staff/${editId}`, payload);
        toast({ title: "Staff updated!" });
      } else {
        await apiRequest("POST", "/api/staff", payload);
        toast({ title: "Staff created!" });
      }
      setShowForm(false);
      queryClient.invalidateQueries({ queryKey: ["/api/staff"] });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 max-w-2xl mx-auto pb-24 space-y-4">
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="text-xl font-bold">Staff</h1>
          <p className="text-sm text-muted-foreground">{(allStaff as any[]).length} accounts</p>
        </div>
        <Button size="sm" onClick={openCreate} data-testid="button-create-staff">
          <Plus size={14} className="mr-1" /> Add Staff
        </Button>
      </div>

      <div className="space-y-2">
        {(allStaff as any[]).map((s: any) => (
          <Card key={s.id} className={!s.isActive ? "opacity-60" : ""} data-testid={`card-staff-${s.id}`}>
            <CardContent className="p-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <UserCog size={16} className="text-primary" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-sm">{s.name}</p>
                  {s.id === currentStaff?.id && <Badge variant="outline" className="text-xs">You</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">{s.email}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={s.role === "admin" ? "default" : "secondary"} className="text-xs capitalize">{s.role}</Badge>
                <Button size="sm" variant="ghost" onClick={() => openEdit(s)} data-testid={`button-edit-staff-${s.id}`}>
                  <Edit3 size={14} />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{editId ? "Edit Staff" : "Add Staff Member"}</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2">
            <div>
              <Label className="text-xs mb-1 block">Full Name *</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Jane Smith" data-testid="input-staff-name" />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Email *</Label>
              <Input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="jane@wavewash.ca" type="email" />
            </div>
            <div>
              <Label className="text-xs mb-1 block">{editId ? "New PIN (leave blank to keep)" : "4-Digit PIN *"}</Label>
              <Input
                value={form.pin}
                onChange={e => setForm(f => ({ ...f, pin: e.target.value.replace(/\D/, "").slice(0, 4) }))}
                placeholder="••••"
                type="password"
                maxLength={4}
                inputMode="numeric"
                data-testid="input-staff-pin"
              />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Role</Label>
              <Select value={form.role} onValueChange={v => setForm(f => ({ ...f, role: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="staff">Staff</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-xs">Active</Label>
              <Switch checked={form.isActive} onCheckedChange={v => setForm(f => ({ ...f, isActive: v }))} />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button className="flex-1" disabled={!form.name.trim() || !form.email.trim() || loading} onClick={handleSubmit} data-testid="button-save-staff">
                {loading ? "Saving..." : editId ? "Save" : "Create"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
