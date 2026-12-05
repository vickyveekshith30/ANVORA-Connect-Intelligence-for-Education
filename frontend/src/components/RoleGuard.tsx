"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ProSignInAnimation } from "@/components/ui/pro-sign-in-animation";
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
      <ProSignInAnimation variant="portal" className="flex items-center justify-center">
        <div className="orbital-glass rounded-3xl p-8 flex flex-col items-center gap-3">
          <div className="h-9 w-9 rounded-full border-2 border-[#0891B2] dark:border-[#A3A3A3] border-t-transparent animate-spin" />
          <p className="text-sm text-slate-700 dark:text-[#A3A3A3] font-medium">Verifying role permissions...</p>
        </div>
      </ProSignInAnimation>
    );
  }

  return <>{children}</>;
}
