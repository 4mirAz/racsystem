"use client";

import { LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useTransition } from "react";

import { signOut } from "@/actions/auth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useInstantMenu } from "@/components/layout/use-instant-menu";
import type { Role } from "@/lib/constants";

type UserMenuProps = {
  fullName: string;
  role: Role;
};

export function UserMenu({ fullName, role }: UserMenuProps) {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();
  const menu = useInstantMenu();

  return (
    <DropdownMenu {...menu.rootProps}>
      <DropdownMenuTrigger
        {...menu.triggerProps}
        render={<Button variant="ghost" size="icon" aria-label={t("header.userMenu")} />}
      >
        <Avatar>
          <AvatarFallback className="bg-primary-soft text-xs font-semibold text-primary dark:text-foreground">
            {initialsOf(fullName)}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
            <span className="truncate text-sm font-semibold text-foreground">{fullName}</span>
            <span className="text-xs text-muted-foreground">{t(`roles.${role}`)}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/profile" prefetch={false} />}>
          <UserRound aria-hidden />
          {t("nav.profile")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={isPending}
          onClick={() => startTransition(() => signOut())}
        >
          <LogOut aria-hidden />
          {t("common.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function initialsOf(fullName: string): string {
  // Abaikan Bin / Binti supaya inisial ikut nama sebenar
  const words = fullName
    .split(/\s+/)
    .filter((word) => word && !/^(bin|binti|bt|b\.)$/i.test(word));
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}
