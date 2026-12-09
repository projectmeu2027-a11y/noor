import { createContext, useContext } from "react";
import type { User } from "@supabase/supabase-js";

export interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
}

export const AuthContext = createContext<AuthContextValue>({ user: null, isLoading: true });

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
