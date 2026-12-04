"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getStoredUsn } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const params = new URLSearchParams(window.location.search);
    const usnParam = params.get("usn");
    if (!user) {
      router.replace(usnParam ? `/login?usn=${encodeURIComponent(usnParam)}` : "/login");
      return;
    }
    if (user.role === "STUDENT") {
      const activeUsn = usnParam || user.usn || getStoredUsn() || "4AL23CS001";
      router.replace(`/student?usn=${encodeURIComponent(activeUsn)}`);
    } else if (user.role === "FACULTY") {
      router.replace("/faculty");
    } else if (user.role === "ADMIN") {
      router.replace("/admin");
    }
  }, [user, loading, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-indigo-600 animate-pulse" />
        <p className="text-sm font-medium text-slate-600">Loading CampusPulse AI Workspace...</p>
      </div>
    </div>
  );
}
