"use client";

import type { ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SubmitButton({ pending, children, pendingText = "Salvando..." }: { pending: boolean; children: ReactNode; pendingText?: string }) {
  return (
    <Button type="submit" size="xl" className="md:w-auto md:min-w-56" disabled={pending}>
      {pending && <LoaderCircle className="animate-spin" aria-hidden />}
      {pending ? pendingText : children}
    </Button>
  );
}
