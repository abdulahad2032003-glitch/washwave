import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Search, Droplets, RotateCcw, ChevronDown } from "lucide-react";
import { format } from "date-fns";

export default function AdminRedemptions() {
  const { staff } = useAuth();
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [showReverseId, setShowReverseId] = useState<number | null>(null);
  const [reason, setReason] = useState("");

  const { data, isLoading } = useQuery({ queryKey: ["/api/redemptions"] });

  const redemptions = (data?.redemptions ?? []) as any[];
  const customerMap = data?.customerMap ?? {};
  const vehicleMap = data?.vehicleMap ?? {};
  const pkgMap = data?.pkgMap ?? {};
  const staffMap = data?.staffMap ?? {};

  const filtered = redemptions.filter((r: any) => {
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      customerMap[r.customerId]?.name?.toLowerCase().includes(q) ||
      vehicleMap[r.vehicleId]?.plate?.toLowerCase().includes(q) ||
      staffMap[r.staffId]?.name?.toLowerCase().includes(q)
    );
  });

  const handleReverse = async () => {
    if (!showReverseId || !reason.trim()) return;
    try {
      const res = await apiRequest("POST", `/api/redeem/${showReverseId}/reverse`, {
        staffId: staff!.id,
        staffName: staff!.name,
        reason,
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Reversed successfully" });
      setShowReverseId(null);
      setReason("");
      queryClient.invalidateQueries({ queryKey: ["/api/redemptions"] });
    } catch {
      toast({ title: "Error reversing", variant: "destructive" });
    }
  };

  return (
    <div className="p-4 max-w-2xl mx-auto pb-24 space-y-4">
      <div className="pt-2">
        <h1 className="text-xl font-bold">Redemptions</h1>
        <p className="text-sm text-muted-foreground">{filtered.length} records</p>
      </div>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search by customer, plate, or staff..."
          className="pl-9"
          data-testid="input-search-redemptions"
        />
      </div>

      <div className="space-y-2">
        {isLoading && <p className="text-sm text-muted-foreground text-center py-4">Loading...</p>}
        {!isLoading && filtered.length === 0 && <p className="text-sm text-muted-foreground text-center py-6">No redemptions found</p>}
        {filtered.map((r: any) => (
          <Card key={r.id} className={r.isReversed ? "opacity-60 border-destructive/30" : ""} data-testid={`card-redemption-${r.id}`}>
            <CardContent className="p-3 flex items-start gap-3">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${r.isReversed ? "bg-destructive/10" : "bg-sky-100 dark:bg-sky-950/40"}`}>
                {r.isReversed ? <RotateCcw size={14} className="text-destructive" /> : <Droplets size={14} className="text-sky-600 dark:text-sky-400" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-sm">{customerMap[r.customerId]?.name ?? "—"}</span>
                  <span className="plate-display text-xs text-muted-foreground">{vehicleMap[r.vehicleId]?.plate ?? "?"}</span>
                  {r.isReversed && <Badge variant="destructive" className="text-xs">Reversed</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">
                  {pkgMap[r.servicePackageId]?.name ?? "—"} · by {staffMap[r.staffId]?.name ?? "—"}
                </p>
                {r.isReversed && r.reversalReason && (
                  <p className="text-xs text-destructive mt-0.5">Reason: {r.reversalReason}</p>
                )}
              </div>
              <div className="text-right shrink-0 space-y-1">
                <p className="text-xs text-muted-foreground">{formatTime(r.redeemedAt)}</p>
                {!r.isReversed && staff?.role === "admin" && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs h-7"
                    onClick={() => { setShowReverseId(r.id); setReason(""); }}
                    data-testid={`button-reverse-${r.id}`}
                  >
                    <RotateCcw size={11} className="mr-1" /> Reverse
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Reverse Dialog */}
      <Dialog open={showReverseId !== null} onOpenChange={() => setShowReverseId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Reverse Redemption #{showReverseId}</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2">
            <p className="text-sm text-muted-foreground">Provide a reason. This will be logged and the wash balance restored.</p>
            <Textarea
              value={reason}
              onChange={e => setReason(e.target.value)}
              rows={3}
              placeholder="e.g. Staff error, duplicate entry"
              className="text-sm"
              data-testid="input-reverse-reason"
            />
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowReverseId(null)}>Cancel</Button>
              <Button variant="destructive" className="flex-1" disabled={!reason.trim()} onClick={handleReverse} data-testid="button-confirm-reverse-admin">
                Confirm Reverse
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function formatTime(iso: string) {
  try { return format(new Date(iso), "MMM d, h:mm a"); } catch { return iso; }
}
