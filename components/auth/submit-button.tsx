"use client";

import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";

type SubmitButtonProps = {
  // Elemen ikon (bukan komponen) supaya boleh dihantar dari Server Component
  icon: ReactNode;
  label: string;
  pendingLabel: string;
};

// Butang hantar borang login: tunjuk keadaan sedang diproses supaya pengguna tidak tekan berulang kali
export function SubmitButton({ icon, label, pendingLabel }: SubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending} className="h-12 w-full rounded-[10px] text-[15px]">
      {pending ? <Loader2 aria-hidden className="animate-spin" /> : icon}
      {pending ? pendingLabel : label}
    </Button>
  );
}
