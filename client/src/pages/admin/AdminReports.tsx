import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BarChart3, Droplets, Users, CreditCard, TrendingUp, DollarSign, Star } from "lucide-react";

export default function AdminReports() {
  const { data: stats } = useQuery({ queryKey: ["/api/dashboard"] });
  const { data: redemptionsData } = useQuery({ queryKey: ["/api/redemptions"] });
  const { data: passRules = [] } = useQuery({ queryKey: ["/api/pass-rules"] });
  const { data: packages = [] } = useQuery({ queryKey: ["/api/service-packages"] });
  const { data: customers = [] } = useQuery({ queryKey: ["/api/customers"] });

  const s = stats ?? {};
  const redemptions = (redemptionsData?.redemptions ?? []) as any[];
  const customerMap = redemptionsData?.customerMap ?? {};
  const vehicleMap = redemptionsData?.vehicleMap ?? {};
  const pkgMap = redemptionsData?.pkgMap ?? {};

  // Compute most active customers
  const custCount: Record<number, number> = {};
  redemptions.filter((r: any) => !r.isReversed).forEach((r: any) => {
    custCount[r.customerId] = (custCount[r.customerId] ?? 0) + 1;
  });
  const topCustomers = Object.entries(custCount)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([id, count]) => ({ customer: customerMap[Number(id)], count }));

  // Package usage
  const pkgCount: Record<number, number> = {};
  redemptions.filter((r: any) => !r.isReversed && r.servicePackageId).forEach((r: any) => {
    pkgCount[r.servicePackageId] = (pkgCount[r.servicePackageId] ?? 0) + 1;
  });

  // Revenue estimate from active passes
  const activeRules = (passRules as any[]).filter((r: any) => r.isActive);
  const totalRevenueEstimate = (customers as any[]).reduce((sum: number, _c: any) => sum, 0);

  return (
    <div className="p-4 max-w-2xl mx-auto pb-24 space-y-6">
      <div className="flex items-center gap-2 pt-2">
        <BarChart3 size={20} className="text-primary" />
        <div>
          <h1 className="text-xl font-bold">Reports & Analytics</h1>
          <p className="text-sm text-muted-foreground">Business performance overview</p>
        </div>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: "Active Customers", value: s.totalActiveCustomers ?? 0, icon: Users, color: "text-blue-600" },
          { label: "Active Subscriptions", value: s.totalActiveSubscriptions ?? 0, icon: Star, color: "text-purple-600" },
          { label: "Total Washes Done", value: s.totalWashesRedeemed ?? 0, icon: Droplets, color: "text-sky-600" },
          { label: "Washes Remaining", value: s.totalWashesRemaining ?? 0, icon: TrendingUp, color: "text-orange-600" },
          { label: "Reversals", value: s.totalReversals ?? 0, icon: CreditCard, color: "text-red-600" },
          { label: "Pass Templates", value: activeRules.length, icon: CreditCard, color: "text-emerald-600" },
        ].map(item => (
          <Card key={item.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <item.icon size={20} className={item.color} />
              <div>
                <p className="text-xl font-bold plate-display">{item.value}</p>
                <p className="text-xs text-muted-foreground">{item.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Top Customers */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold">Top Customers by Washes</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {topCustomers.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No data yet</p>}
          {topCustomers.map(({ customer, count }, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3 border-b border-border last:border-0">
              <span className="text-sm font-bold text-muted-foreground w-5">{i + 1}</span>
              <div className="flex-1">
                <p className="text-sm font-semibold">{customer?.name ?? "—"}</p>
                <p className="text-xs text-muted-foreground">{customer?.phone ?? ""}</p>
              </div>
              <Badge variant="secondary" className="text-xs">{count} washes</Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Package usage */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold">Service Package Usage</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {Object.entries(pkgCount).length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No data yet</p>}
          {Object.entries(pkgCount).sort(([, a], [, b]) => b - a).map(([id, count]) => {
            const pkg = pkgMap[Number(id)];
            const total = Object.values(pkgCount).reduce((a, b) => a + b, 0);
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <div key={id} className="px-4 py-3 border-b border-border last:border-0">
                <div className="flex justify-between mb-1">
                  <span className="text-sm font-medium">{pkg?.name ?? "Unknown"}</span>
                  <span className="text-sm text-muted-foreground">{count} ({pct}%)</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div className="h-full rounded-full bg-sky-500 dark:bg-sky-400" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Pass rules revenue summary */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold">Active Pass Templates</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {activeRules.map((rule: any) => (
            <div key={rule.id} className="flex items-center justify-between px-4 py-3 border-b border-border last:border-0">
              <div>
                <p className="text-sm font-semibold">{rule.name}</p>
                <p className="text-xs text-muted-foreground">
                  {rule.billingType === "recurring" ? "Monthly" : `${rule.washCount ?? "∞"} washes`} · {rule.maxVehicles} vehicle{rule.maxVehicles > 1 ? "s" : ""}
                </p>
              </div>
              <div className="text-right">
                <p className="font-bold text-primary">${rule.price}</p>
                <Badge variant="outline" className="text-xs">{rule.billingType}</Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Future features note */}
      <Card className="border-dashed border-primary/30 bg-primary/5">
        <CardContent className="p-4 space-y-2">
          <p className="text-sm font-semibold text-primary">Future Feature Ideas</p>
          <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
            <li>SMS/WhatsApp wash confirmation after each visit</li>
            <li>Digital receipts via email</li>
            <li>Loyalty points & rewards system</li>
            <li>Gift passes (one-time purchase codes)</li>
            <li>Fleet / commercial accounts with billing</li>
            <li>Coupons and promotional codes</li>
            <li>Customer self-service portal & online signup</li>
            <li>Online membership purchase & renewal</li>
            <li>Revenue reports by date range with CSV export</li>
            <li>Automatic plate recognition (OpenALPR / Google Vision)</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
