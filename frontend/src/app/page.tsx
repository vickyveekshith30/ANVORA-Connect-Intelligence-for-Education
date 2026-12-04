"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role === "STUDENT") router.replace("/student");
    else if (user.role === "FACULTY") router.replace("/faculty");
    else if (user.role === "ADMIN") router.replace("/admin");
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
