"use client";

import type { ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SubmitButton({ pending, children, pendingText = "Salvando..." }: { pending: boolean; children: ReactNode; pendingText?: string }) {
  return (
    <Button type="submit" size="lg" className="h-10 px-4" disabled={pending}>
      {pending && <LoaderCircle className="animate-spin" aria-hidden />}
      {pending ? pendingText : children}
    </Button>
  );
}
