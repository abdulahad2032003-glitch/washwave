import { createContext, useContext, useState } from "react";

type StaffUser = { id: number; name: string; role: string; email: string };
type AuthCtx = { staff: StaffUser | null; login: (s: StaffUser) => void; logout: () => void };
const AuthContext = createContext<AuthCtx>({ staff: null, login: () => {}, logout: () => {} });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [staff, setStaff] = useState<StaffUser | null>(null);
  return (
    <AuthContext.Provider value={{ staff, login: setStaff, logout: () => setStaff(null) }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
