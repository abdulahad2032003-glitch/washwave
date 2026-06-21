import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck, User, CreditCard, Droplets, RotateCcw, Car, LogIn } from "lucide-react";
import { format } from "date-fns";

const actionMeta: Record<string, { icon: any; color: string; label: string }> = {
  redeem: { icon: Droplets, color: "text-sky-600 dark:text-sky-400", label: "Redeem" },
  reverse: { icon: RotateCcw, color: "text-destructive", label: "Reverse" },
  assign_pass: { icon: CreditCard, color: "text-purple-600 dark:text-purple-400", label: "Assign Pass" },
  create_pass_rule: { icon: CreditCard, color: "text-emerald-600", label: "Create Pass" },
  clone_pass_rule: { icon: CreditCard, color: "text-emerald-600", label: "Clone Pass" },
  edit_pass_rule: { icon: CreditCard, color: "text-blue-600", label: "Edit Pass" },
  create_customer: { icon: User, color: "text-blue-600", label: "New Customer" },
  edit_customer: { icon: User, color: "text-orange-600", label: "Edit Customer" },
  add_vehicle: { icon: Car, color: "text-teal-600", label: "Add Vehicle" },
  login: { icon: LogIn, color: "text-muted-foreground", label: "Login" },
};

export default function AdminAuditLog() {
  const { data: logs = [], isLoading } = useQuery({ queryKey: ["/api/audit"] });

  return (
    <div className="p-4 max-w-2xl mx-auto pb-24 space-y-4">
      <div className="flex items-center gap-2 pt-2">
        <ShieldCheck size={20} className="text-primary" />
        <div>
          <h1 className="text-xl font-bold">Audit Log</h1>
          <p className="text-sm text-muted-foreground">{(logs as any[]).length} entries</p>
        </div>
      </div>

      <div className="space-y-2">
        {isLoading && <p className="text-sm text-muted-foreground text-center py-4">Loading...</p>}
        {!isLoading && (logs as any[]).length === 0 && <p className="text-sm text-muted-foreground text-center py-6">No audit entries yet</p>}
        {(logs as any[]).map((log: any) => {
          const meta = actionMeta[log.action] ?? { icon: ShieldCheck, color: "text-muted-foreground", label: log.action };
          const Icon = meta.icon;
          return (
            <Card key={log.id} data-testid={`card-audit-${log.id}`}>
              <CardContent className="p-3 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0 mt-0.5">
                  <Icon size={14} className={meta.color} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="text-xs capitalize">{meta.label}</Badge>
                    <span className="text-xs text-muted-foreground">{log.staffName || "system"}</span>
                  </div>
                  <p className="text-sm mt-0.5">{log.description}</p>
                </div>
                <span className="text-xs text-muted-foreground shrink-0">{formatTime(log.createdAt)}</span>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function formatTime(iso: string) {
  try { return format(new Date(iso), "MMM d, h:mm a"); } catch { return iso; }
}
