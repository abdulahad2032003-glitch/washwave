import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  Camera, Search, CheckCircle2, XCircle, AlertCircle,
  Car, User, Droplets, RotateCcw, History, Edit3, CreditCard
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Link } from "wouter";

type LookupResult = {
  vehicle: any;
  customer: any;
  pass: any | null;
  vehicles: any[];
  passRule: any | null;
  pkgMap: Record<string, any>;
};

export default function ScanPage() {
  const { staff } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [plate, setPlate] = useState("");
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<LookupResult | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [redeeming, setRedeeming] = useState(false);
  const [showReverse, setShowReverse] = useState(false);
  const [reversalReason, setReversalReason] = useState("");
  const [lastRedemptionId, setLastRedemptionId] = useState<number | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSearch = useCallback(async (searchPlate?: string) => {
    const p = (searchPlate ?? plate).trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!p) return;
    setSearching(true);
    setNotFound(false);
    setResult(null);
    setShowSuccess(false);
    setLastRedemptionId(null);
    try {
      const res = await apiRequest("GET", `/api/lookup/${p}`);
      if (!res.ok) {
        setNotFound(true);
        return;
      }
      const data = await res.json();
      setResult(data);
    } catch {
      setNotFound(true);
    } finally {
      setSearching(false);
    }
  }, [plate]);

  const handleRedeem = async () => {
    if (!result || !result.pass) return;
    setRedeeming(true);
    try {
      const packageId = result.pass.servicePackageId ?? result.passRule?.servicePackageId ?? null;
      const res = await apiRequest("POST", "/api/redeem", {
        passId: result.pass.id,
        vehicleId: result.vehicle.id,
        customerId: result.customer.id,
        staffId: staff!.id,
        staffName: staff!.name,
        packageId,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to redeem");
      }
      const data = await res.json();
      setLastRedemptionId(data.redemption.id);
      // Refresh lookup to update balances, then show success
      await handleSearch();
      setShowSuccess(true);
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      toast({ title: "Wash redeemed!", description: `${result.customer.name} — ${result.vehicle.plate}` });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setRedeeming(false);
    }
  };

  const handleReverse = async () => {
    if (!lastRedemptionId || !reversalReason.trim()) return;
    try {
      const res = await apiRequest("POST", `/api/redeem/${lastRedemptionId}/reverse`, {
        staffId: staff!.id,
        staffName: staff!.name,
        reason: reversalReason,
      });
      if (!res.ok) throw new Error("Failed to reverse");
      setShowReverse(false);
      setReversalReason("");
      setLastRedemptionId(null);
      setShowSuccess(false);
      toast({ title: "Reversed", description: "Wash redemption has been reversed." });
      await handleSearch();
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
    } catch {
      toast({ title: "Error reversing", variant: "destructive" });
    }
  };

  const getStatusInfo = () => {
    if (!result) return null;
    const pass = result.pass;
    if (!pass) return { color: "status-invalid", icon: XCircle, label: "NO ACTIVE PASS", sub: "Customer has no valid pass" };
    if (pass.status !== "active") return { color: "status-invalid", icon: XCircle, label: "PASS INACTIVE", sub: `Status: ${pass.status}` };
    if (result.passRule?.billingType === "prepaid" && pass.washesRemaining !== null && pass.washesRemaining <= 0) {
      return { color: "status-invalid", icon: XCircle, label: "NO WASHES LEFT", sub: "Prepaid balance is 0" };
    }
    return { color: "status-valid", icon: CheckCircle2, label: "VALID — READY TO WASH", sub: "" };
  };

  const status = getStatusInfo();
  const pkg = result?.pass?.servicePackageId ? result.pkgMap[result.pass.servicePackageId] : null;
  const isRecurring = result?.passRule?.billingType === "recurring";
  const canRedeem = status?.label === "VALID — READY TO WASH";

  return (
    <div className="p-4 max-w-lg mx-auto space-y-4 pb-24">
      {/* Header */}
      <div className="pt-2">
        <h1 className="text-xl font-bold">Scan & Redeem</h1>
        <p className="text-muted-foreground text-sm">Search or scan a licence plate</p>
      </div>

      {/* Search bar */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={inputRef}
            value={plate}
            onChange={e => setPlate(e.target.value.toUpperCase().replace(/[^A-Z0-9 ]/g, ""))}
            onKeyDown={e => e.key === "Enter" && handleSearch()}
            placeholder="Enter plate (e.g. ABCD123)"
            className="pl-9 plate-display text-base h-12 tracking-widest"
            data-testid="input-plate"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
        </div>
        <Button onClick={() => handleSearch()} disabled={searching || !plate.trim()} className="h-12 px-5" data-testid="button-search">
          {searching ? "..." : "Search"}
        </Button>
        <Button variant="outline" onClick={() => setShowCamera(true)} className="h-12 px-3" data-testid="button-camera" title="Camera scan">
          <Camera size={20} />
        </Button>
      </div>

      {/* Quick demo plates */}
      <div className="flex gap-2 flex-wrap">
        <span className="text-xs text-muted-foreground self-center">Demo plates:</span>
        {["ABCD123","XY22CWO","SMITH01","SMITH02","RAJ2026","EM5NGYN"].map(p => (
          <button key={p} onClick={() => { setPlate(p); handleSearch(p); }}
            className="text-xs px-2 py-1 rounded-md bg-secondary hover:bg-primary/10 font-mono transition-colors">
            {p}
          </button>
        ))}
      </div>

      {/* Not found */}
      {notFound && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="p-4 flex items-center gap-3">
            <XCircle className="text-destructive shrink-0" size={24} />
            <div>
              <p className="font-semibold text-destructive">Plate not found</p>
              <p className="text-sm text-muted-foreground">No customer linked to this plate. Try manual search or add a new customer.</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Result */}
      {result && (
        <div className="space-y-3">
          {/* Status banner */}
          <div className={cn("rounded-2xl p-5 flex items-center gap-4", status?.color)} data-testid="status-banner">
            {status && <status.icon size={36} className="shrink-0" />}
            <div>
              <p className="text-xl font-bold tracking-wide">{status?.label}</p>
              {status?.sub && <p className="text-sm opacity-90">{status.sub}</p>}
            </div>
          </div>

          {/* Customer card */}
          <Card>
            <CardContent className="p-4 space-y-3">
              {/* Customer info */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <User size={18} className="text-primary" />
                  </div>
                  <div>
                    <p className="font-bold text-lg" data-testid="text-customer-name">{result.customer.name}</p>
                    <p className="text-sm text-muted-foreground">{result.customer.phone}</p>
                  </div>
                </div>
                <Link href={`/customer/${result.customer.id}`}>
                  <Button variant="ghost" size="sm" className="text-xs">
                    <Edit3 size={14} className="mr-1" /> Profile
                  </Button>
                </Link>
              </div>

              {/* Scanned vehicle */}
              <div className="rounded-xl bg-secondary/50 p-3 flex items-center gap-3">
                <Car size={18} className="text-muted-foreground shrink-0" />
                <div>
                  <p className="plate-display font-bold text-base" data-testid="text-plate">{result.vehicle.plate}</p>
                  <p className="text-xs text-muted-foreground">{[result.vehicle.color, result.vehicle.make, result.vehicle.model].filter(Boolean).join(" ")}</p>
                </div>
                <Badge className="ml-auto text-xs" variant="outline">Scanned</Badge>
              </div>

              {/* Other linked vehicles */}
              {result.vehicles.filter(v => v.id !== result.vehicle.id).map(v => (
                <div key={v.id} className="rounded-xl bg-muted/50 p-3 flex items-center gap-3 opacity-70">
                  <Car size={16} className="text-muted-foreground shrink-0" />
                  <p className="plate-display text-sm">{v.plate}</p>
                  <p className="text-xs text-muted-foreground ml-1">{[v.color, v.make, v.model].filter(Boolean).join(" ")}</p>
                  <Badge className="ml-auto text-xs" variant="secondary">Linked</Badge>
                </div>
              ))}

              {/* Pass details */}
              {result.pass && (
                <div className="border border-border rounded-xl p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <CreditCard size={16} className="text-primary" />
                    <span className="font-semibold text-sm">{result.passRule?.name ?? "Pass"}</span>
                    <Badge variant={isRecurring ? "default" : "secondary"} className="ml-auto text-xs">
                      {isRecurring ? "Monthly" : "Prepaid"}
                    </Badge>
                  </div>

                  {pkg && (
                    <div className="flex items-center gap-2 text-sm">
                      <Droplets size={14} className="text-sky-500" />
                      <span className="text-muted-foreground">Service:</span>
                      <span className="font-medium">{pkg.name}</span>
                    </div>
                  )}

                  {isRecurring ? (
                    <div className="bg-blue-50 dark:bg-blue-950/30 rounded-lg p-2 text-sm">
                      <span className="text-muted-foreground">Subscription active</span>
                      {result.pass.renewalDate && (
                        <span className="ml-2 text-xs text-muted-foreground">· renews {new Date(result.pass.renewalDate).toLocaleDateString()}</span>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between bg-secondary/50 rounded-lg p-2">
                      <span className="text-sm text-muted-foreground">Washes remaining</span>
                      <span className="text-2xl font-bold text-primary plate-display" data-testid="text-washes-remaining">
                        {result.pass.washesRemaining ?? "∞"}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Total used: <strong>{result.pass.washesUsed}</strong></span>
                    <span>Max vehicles: <strong>{result.passRule?.maxVehicles ?? 1}</strong></span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Success state */}
          {showSuccess && (
            <Card className="border-green-400/40 bg-green-50 dark:bg-green-950/20">
              <CardContent className="p-3 flex items-center gap-3">
                <CheckCircle2 className="text-green-600 shrink-0" size={22} />
                <div className="flex-1">
                  <p className="font-semibold text-green-800 dark:text-green-300 text-sm">Wash redeemed successfully</p>
                  <p className="text-xs text-muted-foreground">Tap Reverse if this was a mistake</p>
                </div>
                <Button variant="outline" size="sm" className="text-xs" onClick={() => setShowReverse(true)} data-testid="button-reverse-open">
                  <RotateCcw size={13} className="mr-1" /> Reverse
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Action buttons */}
          <div className="space-y-2 pt-1">
            {canRedeem && (
              <Button
                className="action-btn bg-green-600 hover:bg-green-700 text-white"
                onClick={handleRedeem}
                disabled={redeeming}
                data-testid="button-redeem"
              >
                <Droplets size={20} className="mr-2" />
                {redeeming ? "Processing..." : "Redeem Wash"}
              </Button>
            )}

            {!result.pass && (
              <Link href={`/customer/${result.customer.id}`}>
                <Button className="action-btn" variant="outline" data-testid="button-assign-pass">
                  <CreditCard size={18} className="mr-2" /> Assign Pass
                </Button>
              </Link>
            )}

            <Link href={`/customer/${result.customer.id}`}>
              <Button className="action-btn" variant="outline" data-testid="button-view-history">
                <History size={18} className="mr-2" /> View Full History
              </Button>
            </Link>
          </div>
        </div>
      )}

      {/* Camera dialog */}
      <Dialog open={showCamera} onOpenChange={setShowCamera}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Camera — Plate Scan</DialogTitle>
          </DialogHeader>
          <CameraScanner onResult={(p) => { setPlate(p); setShowCamera(false); handleSearch(p); }} onClose={() => setShowCamera(false)} />
        </DialogContent>
      </Dialog>

      {/* Reverse dialog */}
      <Dialog open={showReverse} onOpenChange={setShowReverse}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Reverse Redemption</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <p className="text-sm text-muted-foreground">Please provide a reason for the reversal. This will be logged.</p>
            <Textarea
              value={reversalReason}
              onChange={e => setReversalReason(e.target.value)}
              placeholder="e.g. Customer was charged twice by mistake"
              className="text-sm"
              rows={3}
              data-testid="input-reversal-reason"
            />
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowReverse(false)}>Cancel</Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={handleReverse}
                disabled={!reversalReason.trim()}
                data-testid="button-confirm-reverse"
              >
                Confirm Reverse
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Camera Scanner component ──────────────────────────────────────────────
function CameraScanner({ onResult, onClose }: { onResult: (plate: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [manualPlate, setManualPlate] = useState("");
  const [error, setError] = useState("");
  const [started, setStarted] = useState(false);

  const startCamera = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (videoRef.current) videoRef.current.srcObject = s;
      setStream(s);
      setStarted(true);
      setError("");
    } catch {
      setError("Camera not available. Please enter the plate manually.");
    }
  };

  useEffect(() => {
    return () => { stream?.getTracks().forEach(t => t.stop()); };
  }, [stream]);

  return (
    <div className="space-y-4">
      {!started && !error && (
        <div className="text-center space-y-3">
          <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
            <Camera size={36} className="text-primary scan-pulse" />
          </div>
          <p className="text-sm text-muted-foreground">Point the camera at the licence plate</p>
          <Button onClick={startCamera} className="w-full">Start Camera</Button>
        </div>
      )}

      {started && (
        <div className="space-y-3">
          <div className="relative rounded-xl overflow-hidden bg-black aspect-video">
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            {/* Scan overlay */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="border-2 border-yellow-400 rounded-lg w-4/5 h-16 opacity-80" />
            </div>
          </div>
          <p className="text-xs text-center text-muted-foreground">
            Note: Automatic plate recognition requires an OCR integration (e.g. OpenALPR, Google Vision API).
            Enter the plate manually below.
          </p>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
      )}

      {/* Manual entry fallback – always shown */}
      <div className="space-y-2">
        <p className="text-sm font-medium">Manual entry</p>
        <div className="flex gap-2">
          <Input
            value={manualPlate}
            onChange={e => setManualPlate(e.target.value.toUpperCase())}
            placeholder="e.g. ABCD123"
            className="plate-display tracking-widest"
            onKeyDown={e => e.key === "Enter" && manualPlate && onResult(manualPlate)}
            data-testid="input-manual-plate"
          />
          <Button disabled={!manualPlate.trim()} onClick={() => onResult(manualPlate)} data-testid="button-manual-submit">Go</Button>
        </div>
      </div>
      <Button variant="outline" className="w-full" onClick={onClose}>Cancel</Button>
    </div>
  );
}
