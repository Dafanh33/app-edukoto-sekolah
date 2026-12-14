import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { SEED_SCHOOLS } from "@/constants/seed-data";
import { api, loadApiAuthToken, setApiAuthToken } from "@/lib/api";
import type { School, User, UserRole } from "@/types";

const SESSION_KEY = "edukoto_session_v2";

interface AuthContextValue {
  user: User | null;
  school: School | null;
  schools: School[];
  loading: boolean;
  refreshSchools: () => Promise<void>;
  refreshActiveSchool: () => Promise<void>;
  switchSchoolContext: (schoolId: string) => Promise<void>;
  updateActiveSchoolLocal: (updated: School) => void;
  loginWithCredentials: (params: {
    schoolId: string;
    identifier: string;
    password: string;
  }) => Promise<void>;
  loginDemo: (schoolId: string, role: UserRole) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [schools, setSchools] = useState<School[]>(SEED_SCHOOLS);
  const [loading, setLoading] = useState(true);

  const refreshSchools = async () => {
    try {
      const list = await api.listSchools();
      setSchools(list);
      setSchool((prev) => {
        if (!prev) return prev;
        return list.find((s) => s.id === prev.id) ?? list[0] ?? prev;
      });
    } catch {
      // keep existing
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await loadApiAuthToken();
        const [rawSession, list] = await Promise.all([
          AsyncStorage.getItem(SESSION_KEY),
          api.listSchools().catch(() => SEED_SCHOOLS),
        ]);
        if (!active) return;
        setSchools(list);
        if (rawSession) {
          const parsed = JSON.parse(rawSession) as {
            user: User;
            schoolId: string;
          };
          const matchedSchool =
            list.find((s) => s.id === parsed.schoolId) ?? list[0] ?? null;
          setUser(parsed.user);
          setSchool(matchedSchool);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    // Cross-device real-time sync for school logo, backgrounds, cutoff times, and school list
    const interval = setInterval(() => {
      if (active) {
        refreshSchools();
      }
    }, 10000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const persistSession = async (nextUser: User, nextSchool: School) => {
    setUser(nextUser);
    setSchool(nextSchool);
    await AsyncStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ user: nextUser, schoolId: nextSchool.id })
    );
  };

  const loginWithCredentials = async (params: {
    schoolId: string;
    identifier: string;
    password: string;
  }) => {
    const res = await api.login({
      schoolId: params.schoolId,
      identifier: params.identifier,
      password: params.password,
    });
    await persistSession(res.user, res.school);
    await refreshSchools();
  };

  const loginDemo = async (schoolId: string, role: UserRole) => {
    const res = await api.login({ schoolId, demoRole: role });
    await persistSession(res.user, res.school);
    await refreshSchools();
  };

  const switchSchoolContext = async (schoolId: string) => {
    if (!user) return;
    const found = schools.find((s) => s.id === schoolId);
    if (!found) return;
    await persistSession({ ...user, schoolId: found.id }, found);
  };

  const logout = async () => {
    setUser(null);
    setSchool(null);
    setApiAuthToken(null);
    await AsyncStorage.removeItem(SESSION_KEY);
  };

  const updateActiveSchoolLocal = (updated: School) => {
    setSchool(updated);
    setSchools((prev) =>
      prev.map((s) => (s.id === updated.id ? updated : s))
    );
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        school,
        schools,
        loading,
        refreshSchools,
        refreshActiveSchool: refreshSchools,
        switchSchoolContext,
        updateActiveSchoolLocal,
        loginWithCredentials,
        loginDemo,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
