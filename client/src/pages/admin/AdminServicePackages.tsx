import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Plus, Edit3, Droplets } from "lucide-react";

export default function AdminServicePackages() {
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", description: "", isActive: true, sortOrder: "0" });
  const [loading, setLoading] = useState(false);

  const { data: packages = [] } = useQuery({ queryKey: ["/api/service-packages"] });

  const openCreate = () => {
    setEditId(null);
    setForm({ name: "", description: "", isActive: true, sortOrder: "0" });
    setShowForm(true);
  };

  const openEdit = (p: any) => {
    setEditId(p.id);
    setForm({ name: p.name, description: p.description, isActive: p.isActive, sortOrder: String(p.sortOrder) });
    setShowForm(true);
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) return;
    setLoading(true);
    try {
      const payload = { name: form.name, description: form.description, isActive: form.isActive, sortOrder: parseInt(form.sortOrder) || 0 };
      if (editId) {
        await apiRequest("PATCH", `/api/service-packages/${editId}`, payload);
        toast({ title: "Package updated!" });
      } else {
        await apiRequest("POST", "/api/service-packages", payload);
        toast({ title: "Package created!" });
      }
      setShowForm(false);
      queryClient.invalidateQueries({ queryKey: ["/api/service-packages"] });
    } catch {
      toast({ title: "Error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 max-w-2xl mx-auto pb-24 space-y-4">
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="text-xl font-bold">Service Packages</h1>
          <p className="text-sm text-muted-foreground">Define what's included in each service level</p>
        </div>
        <Button size="sm" onClick={openCreate} data-testid="button-create-package">
          <Plus size={14} className="mr-1" /> New Package
        </Button>
      </div>

      <div className="space-y-2">
        {(packages as any[]).sort((a: any, b: any) => a.sortOrder - b.sortOrder).map((p: any) => (
          <Card key={p.id} className={!p.isActive ? "opacity-60" : ""} data-testid={`card-package-${p.id}`}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-sky-100 dark:bg-sky-950/40 flex items-center justify-center shrink-0">
                <Droplets size={18} className="text-sky-600 dark:text-sky-400" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-sm">{p.name}</p>
                  {!p.isActive && <Badge variant="outline" className="text-xs">Inactive</Badge>}
                </div>
                {p.description && <p className="text-xs text-muted-foreground">{p.description}</p>}
              </div>
              <Button size="sm" variant="ghost" onClick={() => openEdit(p)} data-testid={`button-edit-package-${p.id}`}>
                <Edit3 size={14} />
              </Button>
            </CardContent>
          </Card>
        ))}
        {(packages as any[]).length === 0 && (
          <Card className="border-dashed">
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              No service packages yet
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{editId ? "Edit Package" : "New Service Package"}</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2">
            <div>
              <Label className="text-xs mb-1 block">Package Name *</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Wash + Vacuum" data-testid="input-package-name" />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Description</Label>
              <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={2} className="text-sm" placeholder="What's included?" />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Sort Order</Label>
              <Input value={form.sortOrder} onChange={e => setForm(f => ({ ...f, sortOrder: e.target.value }))} type="number" min="0" placeholder="0" />
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-xs">Active</Label>
              <Switch checked={form.isActive} onCheckedChange={v => setForm(f => ({ ...f, isActive: v }))} />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button className="flex-1" disabled={!form.name.trim() || loading} onClick={handleSubmit} data-testid="button-save-package">
                {loading ? "Saving..." : editId ? "Save Changes" : "Create"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
