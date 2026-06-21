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
import { useToast } from "@/hooks/use-toast";
import { Search, Plus, User, Phone, Mail, Car } from "lucide-react";
import { Link } from "wouter";
import { useAuth } from "@/components/AuthProvider";

export default function AdminCustomers() {
  const { staff } = useAuth();
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", email: "", notes: "" });
  const [loading, setLoading] = useState(false);

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ["/api/customers", { q: query }],
    queryFn: async () => {
      const url = query ? `/api/customers?q=${encodeURIComponent(query)}` : "/api/customers";
      const r = await fetch(url);
      return r.json();
    },
  });

  const handleCreate = async () => {
    if (!form.name.trim()) return;
    setLoading(true);
    try {
      const res = await apiRequest("POST", "/api/customers", {
        ...form,
        isActive: true,
        staffId: staff!.id,
        staffName: staff!.name,
      });
      if (!res.ok) throw new Error("Failed to create");
      toast({ title: "Customer created!" });
      setShowCreate(false);
      setForm({ name: "", phone: "", email: "", notes: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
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
          <h1 className="text-xl font-bold">Customers</h1>
          <p className="text-sm text-muted-foreground">{customers.length} accounts</p>
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)} data-testid="button-create-customer">
          <Plus size={14} className="mr-1" /> New Customer
        </Button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search by name, phone, or email..."
          className="pl-9"
          data-testid="input-search-customers"
        />
      </div>

      {/* Customer list */}
      <div className="space-y-2">
        {isLoading && <p className="text-sm text-muted-foreground text-center py-4">Loading...</p>}
        {!isLoading && customers.length === 0 && <p className="text-sm text-muted-foreground text-center py-6">No customers found</p>}
        {customers.map((c: any) => (
          <Link key={c.id} href={`/customer/${c.id}`}>
            <Card className="cursor-pointer hover:border-primary/40 transition-colors" data-testid={`card-customer-${c.id}`}>
              <CardContent className="p-3 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <User size={18} className="text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate">{c.name}</p>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                    {c.phone && <span className="flex items-center gap-1"><Phone size={11} />{c.phone}</span>}
                    {c.email && <span className="flex items-center gap-1 truncate"><Mail size={11} />{c.email}</span>}
                  </div>
                </div>
                <Badge variant={c.isActive ? "default" : "secondary"} className="text-xs shrink-0">
                  {c.isActive ? "Active" : "Inactive"}
                </Badge>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Create customer dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>New Customer</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2">
            <div>
              <Label className="text-xs mb-1 block">Full Name *</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Jane Smith" data-testid="input-customer-name" />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Phone</Label>
              <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="519-555-0100" />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Email</Label>
              <Input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="jane@email.com" type="email" />
            </div>
            <div>
              <Label className="text-xs mb-1 block">Notes</Label>
              <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} placeholder="Optional notes" className="text-sm" />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button className="flex-1" disabled={!form.name.trim() || loading} onClick={handleCreate} data-testid="button-confirm-create-customer">
                {loading ? "Saving..." : "Create"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
