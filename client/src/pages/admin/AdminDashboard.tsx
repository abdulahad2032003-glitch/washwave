import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, CreditCard, Droplets, RotateCcw, TrendingUp, Star } from "lucide-react";
import { format } from "date-fns";

export default function AdminDashboard() {
  const { data: stats, isLoading } = useQuery({ queryKey: ["/api/dashboard"] });
  const { data: customers } = useQuery({ queryKey: ["/api/customers"] });
  const { data: redemptionsData } = useQuery({ queryKey: ["/api/redemptions"] });

  if (isLoading) return <div className="p-6 text-muted-foreground">Loading...</div>;

  const s = stats ?? {};
  const customerMap = redemptionsData?.customerMap ?? {};
  const vehicleMap = redemptionsData?.vehicleMap ?? {};
  const pkgMap = redemptionsData?.pkgMap ?? {};
  const staffMap = redemptionsData?.staffMap ?? {};

  const statCards = [
    { label: "Active Customers", value: s.totalActiveCustomers ?? 0, icon: Users, color: "text-blue-600 dark:text-blue-400", bg: "bg-blue-50 dark:bg-blue-950/30" },
    { label: "Active Subscriptions", value: s.totalActiveSubscriptions ?? 0, icon: Star, color: "text-purple-600 dark:text-purple-400", bg: "bg-purple-50 dark:bg-purple-950/30" },
    { label: "Prepaid Passes", value: s.totalPrepaidPasses ?? 0, icon: CreditCard, color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-950/30" },
    { label: "Total Washes Redeemed", value: s.totalWashesRedeemed ?? 0, icon: Droplets, color: "text-sky-600 dark:text-sky-400", bg: "bg-sky-50 dark:bg-sky-950/30" },
    { label: "Prepaid Washes Remaining", value: s.totalWashesRemaining ?? 0, icon: TrendingUp, color: "text-orange-600 dark:text-orange-400", bg: "bg-orange-50 dark:bg-orange-950/30" },
    { label: "Reversals", value: s.totalReversals ?? 0, icon: RotateCcw, color: "text-red-600 dark:text-red-400", bg: "bg-red-50 dark:bg-red-950/30" },
  ];

  return (
    <div className="p-4 max-w-3xl mx-auto pb-24 space-y-6">
      <div className="pt-2">
        <h1 className="text-xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground text-sm">Overview of your wash business</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {statCards.map(card => (
          <Card key={card.label}>
            <CardContent className="p-4">
              <div className={`w-9 h-9 rounded-lg ${card.bg} flex items-center justify-center mb-3`}>
                <card.icon size={18} className={card.color} />
              </div>
              <p className="stat-num text-foreground" data-testid={`stat-${card.label.toLowerCase().replace(/\s/g,"-")}`}>
                {card.value}
              </p>
              <p className="text-xs text-muted-foreground mt-1">{card.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent activity */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">Recent Redemptions</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {(redemptionsData?.redemptions ?? []).slice(0, 8).map((r: any) => (
            <div key={r.id} className={`flex items-center gap-3 px-4 py-3 border-b border-border last:border-0 ${r.isReversed ? "opacity-50" : ""}`}>
              <div className="w-8 h-8 rounded-full bg-sky-100 dark:bg-sky-950/40 flex items-center justify-center shrink-0">
                <Droplets size={14} className="text-sky-600 dark:text-sky-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{customerMap[r.customerId]?.name ?? "—"}</p>
                <p className="text-xs text-muted-foreground">
                  <span className="plate-display">{vehicleMap[r.vehicleId]?.plate ?? "?"}</span>
                  {" · "}{pkgMap[r.servicePackageId]?.name ?? "—"}
                  {" · "}{staffMap[r.staffId]?.name ?? "—"}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs text-muted-foreground">{formatTime(r.redeemedAt)}</p>
                {r.isReversed && <Badge variant="destructive" className="text-xs">Reversed</Badge>}
              </div>
            </div>
          ))}
          {!redemptionsData?.redemptions?.length && (
            <p className="text-sm text-muted-foreground text-center py-6">No redemptions yet</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function formatTime(iso: string) {
  try { return format(new Date(iso), "MMM d, h:mm a"); } catch { return iso; }
}
