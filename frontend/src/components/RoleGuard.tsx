"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getStoredUsn } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { UserRole } from "@/lib/types";

export function RoleGuard({
  allowedRole,
  children,
}: {
  allowedRole: UserRole;
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      const params = new URLSearchParams(window.location.search);
      const usnParam = params.get("usn");
      router.replace(usnParam ? `/login?usn=${encodeURIComponent(usnParam)}` : "/login");
      return;
    }
    if (user.role !== allowedRole) {
      if (user.role === "STUDENT") {
        const activeUsn = user.usn || getStoredUsn() || "4AL23CS001";
        router.replace(`/student?usn=${encodeURIComponent(activeUsn)}`);
      } else if (user.role === "FACULTY") {
        router.replace("/faculty");
      } else if (user.role === "ADMIN") {
        router.replace("/admin");
      }
    }
  }, [user, loading, allowedRole, router]);

  if (loading || !user || user.role !== allowedRole) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
          <p className="text-sm text-slate-600 font-medium">Verifying role permissions...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
