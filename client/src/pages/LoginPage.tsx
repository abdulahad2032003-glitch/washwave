import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Delete } from "lucide-react";

export default function LoginPage() {
  const { login } = useAuth();
  const { toast } = useToast();
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);

  const appendDigit = (d: string) => {
    if (pin.length < 4) setPin(p => p + d);
  };
  const deleteDigit = () => setPin(p => p.slice(0, -1));

  const handleLogin = async () => {
    if (pin.length !== 4) return;
    setLoading(true);
    try {
      const res = await apiRequest("POST", "/api/auth/login", { pin });
      if (!res.ok) throw new Error("Invalid PIN");
      const data = await res.json();
      login(data.staff);
    } catch {
      toast({ title: "Invalid PIN", description: "Please try again.", variant: "destructive" });
      setPin("");
    } finally {
      setLoading(false);
    }
  };

  // Auto-submit when 4 digits entered
  const handleDigit = async (d: string) => {
    if (pin.length === 3) {
      const newPin = pin + d;
      setPin(newPin);
      setLoading(true);
      try {
        const res = await apiRequest("POST", "/api/auth/login", { pin: newPin });
        if (!res.ok) throw new Error("Invalid PIN");
        const data = await res.json();
        login(data.staff);
      } catch {
        toast({ title: "Invalid PIN", description: "Please try again.", variant: "destructive" });
        setPin("");
      } finally {
        setLoading(false);
      }
    } else {
      appendDigit(d);
    }
  };

  const digits = ["1","2","3","4","5","6","7","8","9","","0","⌫"];

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center bg-gradient-to-br from-blue-950 via-sky-900 to-cyan-800 p-4">
      {/* Logo */}
      <div className="mb-8 text-center">
        <div className="w-20 h-20 rounded-2xl bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center mx-auto mb-4">
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none">
            <path d="M2 14c1.5-2 3-2 4.5 0s3 2 4.5 0 3-2 4.5 0 3 2 4.5 0" stroke="white" strokeWidth="2.2" strokeLinecap="round"/>
            <path d="M2 18c1.5-2 3-2 4.5 0s3 2 4.5 0 3-2 4.5 0 3 2 4.5 0" stroke="white" strokeWidth="1.4" strokeLinecap="round" opacity="0.6"/>
            <circle cx="12" cy="7" r="2.5" fill="white"/>
          </svg>
        </div>
        <h1 className="text-3xl font-bold text-white" style={{ fontFamily: "Cabinet Grotesk, sans-serif" }}>WaveWash</h1>
        <p className="text-sky-200 text-sm mt-1">Staff Portal</p>
      </div>

      {/* PIN Card */}
      <div className="bg-white/10 backdrop-blur border border-white/20 rounded-2xl p-6 w-full max-w-xs">
        <p className="text-center text-white/80 text-sm mb-4 font-medium">Enter your staff PIN</p>

        {/* PIN dots */}
        <div className="flex justify-center gap-4 mb-6" data-testid="pin-dots">
          {[0,1,2,3].map(i => (
            <div key={i} className={`w-4 h-4 rounded-full border-2 transition-all ${i < pin.length ? "bg-white border-white scale-110" : "border-white/50"}`} />
          ))}
        </div>

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-3">
          {digits.map((d, i) => (
            d === "" ? (
              <div key={i} />
            ) : d === "⌫" ? (
              <button
                key={i}
                onClick={deleteDigit}
                data-testid="pin-delete"
                className="h-14 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 transition-all text-white flex items-center justify-center"
              >
                <Delete size={20} />
              </button>
            ) : (
              <button
                key={i}
                onClick={() => handleDigit(d)}
                data-testid={`pin-${d}`}
                disabled={loading}
                className="h-14 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 transition-all text-white text-xl font-semibold"
              >
                {d}
              </button>
            )
          ))}
        </div>

        <p className="text-center text-sky-200/60 text-xs mt-4">
          Demo: Admin PIN <span className="font-mono text-white/70">1234</span> · Staff <span className="font-mono text-white/70">2222</span>
        </p>
      </div>
    </div>
  );
}
