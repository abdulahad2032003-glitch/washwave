import { useLocation, Link } from "wouter";
import { useAuth } from "@/components/AuthProvider";
import { useTheme } from "@/components/ThemeProvider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ScanLine, Users, Settings, BarChart3, LogOut,
  Sun, Moon, ChevronRight, ShieldCheck, ClipboardList,
  Package, Layers, RotateCcw, UserCog
} from "lucide-react";
import { cn } from "@/lib/utils";

const staffNav = [
  { href: "/", icon: ScanLine, label: "Scan & Redeem" },
];

const adminNav = [
  { href: "/admin", icon: BarChart3, label: "Dashboard" },
  { href: "/admin/customers", icon: Users, label: "Customers" },
  { href: "/admin/pass-builder", icon: Package, label: "Pass Builder" },
  { href: "/admin/service-packages", icon: Layers, label: "Service Packages" },
  { href: "/admin/redemptions", icon: ClipboardList, label: "Redemptions" },
  { href: "/admin/audit", icon: ShieldCheck, label: "Audit Log" },
  { href: "/admin/reports", icon: BarChart3, label: "Reports" },
  { href: "/admin/staff", icon: UserCog, label: "Staff" },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { staff, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [location] = useLocation();

  const isAdmin = staff?.role === "admin";

  return (
    <div className="flex h-dvh bg-background overflow-hidden">
      {/* Sidebar – hidden on mobile, shown on md+ */}
      <aside className="hidden md:flex flex-col w-56 border-r border-border bg-card shrink-0">
        {/* Logo */}
        <div className="flex items-center gap-2 px-4 py-4 border-b border-border">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <WaveLogo />
          </div>
          <span className="font-bold text-sm tracking-wide" style={{ fontFamily: "Cabinet Grotesk, sans-serif" }}>
            WaveWash
          </span>
        </div>

        {/* Staff info */}
        <div className="px-4 py-3 border-b border-border">
          <p className="text-xs text-muted-foreground">Logged in as</p>
          <p className="font-semibold text-sm truncate">{staff?.name}</p>
          <Badge variant="outline" className="text-xs mt-1 capitalize">{staff?.role}</Badge>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-2 pb-1">Staff</p>
          {staffNav.map(item => (
            <NavLink key={item.href} {...item} active={location === item.href} />
          ))}
          {isAdmin && (
            <>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-2 pb-1 pt-3">Admin</p>
              {adminNav.map(item => (
                <NavLink key={item.href} {...item} active={location === item.href} />
              ))}
            </>
          )}
        </nav>

        {/* Bottom actions */}
        <div className="px-2 py-3 border-t border-border space-y-1">
          <button onClick={toggle} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors">
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </button>
          <button onClick={logout} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors">
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile top bar */}
        <header className="md:hidden flex items-center justify-between px-4 py-3 border-b border-border bg-card shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
              <WaveLogo />
            </div>
            <span className="font-bold text-sm" style={{ fontFamily: "Cabinet Grotesk, sans-serif" }}>WaveWash</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{staff?.name}</span>
            <button onClick={toggle} className="p-1.5 rounded-lg hover:bg-secondary transition-colors">
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto mobile-scroll">
          {children}
        </main>

        {/* Mobile bottom navigation */}
        <nav className="md:hidden flex border-t border-border bg-card bottom-nav shrink-0">
          <MobileNavLink href="/" icon={ScanLine} label="Scan" active={location === "/"} />
          {isAdmin && (
            <>
              <MobileNavLink href="/admin" icon={BarChart3} label="Dashboard" active={location.startsWith("/admin") && location === "/admin"} />
              <MobileNavLink href="/admin/customers" icon={Users} label="Customers" active={location === "/admin/customers"} />
              <MobileNavLink href="/admin/pass-builder" icon={Package} label="Passes" active={location === "/admin/pass-builder"} />
              <MobileNavLink href="/admin/audit" icon={ShieldCheck} label="Audit" active={location === "/admin/audit"} />
            </>
          )}
          <button onClick={logout} className="flex-1 flex flex-col items-center gap-0.5 py-2 text-xs text-muted-foreground hover:text-destructive transition-colors">
            <LogOut size={20} />
            <span>Out</span>
          </button>
        </nav>
      </div>
    </div>
  );
}

function NavLink({ href, icon: Icon, label, active }: { href: string; icon: any; label: string; active: boolean }) {
  return (
    <Link href={href}>
      <a className={cn(
        "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors",
        active
          ? "bg-primary text-primary-foreground font-medium"
          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
      )}>
        <Icon size={16} />
        {label}
      </a>
    </Link>
  );
}

function MobileNavLink({ href, icon: Icon, label, active }: { href: string; icon: any; label: string; active: boolean }) {
  return (
    <Link href={href}>
      <a className={cn(
        "flex-1 flex flex-col items-center gap-0.5 py-2 text-xs transition-colors",
        active ? "text-primary" : "text-muted-foreground"
      )}>
        <Icon size={20} />
        <span>{label}</span>
      </a>
    </Link>
  );
}

function WaveLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-label="WaveWash">
      <path d="M2 14c1.5-2 3-2 4.5 0s3 2 4.5 0 3-2 4.5 0 3 2 4.5 0" stroke="white" strokeWidth="2.2" strokeLinecap="round"/>
      <path d="M2 18c1.5-2 3-2 4.5 0s3 2 4.5 0 3-2 4.5 0 3 2 4.5 0" stroke="white" strokeWidth="1.4" strokeLinecap="round" opacity="0.6"/>
      <circle cx="12" cy="7" r="2.5" fill="white" opacity="0.9"/>
    </svg>
  );
}
