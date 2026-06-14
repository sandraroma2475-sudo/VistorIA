"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAuth } from "@/lib/storage";
import { Logo } from "@/components/layout/logo";

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    router.replace(getAuth() ? "/dashboard" : "/login");
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <Logo className="animate-pulse" />
    </div>
  );
}
