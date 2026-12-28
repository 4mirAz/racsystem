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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useInstantMenu } from "@/components/layout/use-instant-menu";
import type { Role } from "@/lib/constants";

type UserMenuProps = {
  fullName: string;
  role: Role;
} & (
  | { variant?: "icon" }
  // Sidebar desktop (DESIGN_SYSTEM Seksyen 18): avatar, nama dan emel; tooltip nama bila collapsed
  | { variant: "sidebar"; email: string; isCollapsed: boolean; menuSide?: "right" | "top" }
);

export function UserMenu(props: UserMenuProps) {
  const { fullName, role } = props;
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();
  const menu = useInstantMenu();
  const initials = initialsOf(fullName);

  const trigger =
    props.variant === "sidebar" ? (
      <Tooltip disabled={!props.isCollapsed}>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              {...menu.triggerProps}
              aria-label={t("sidebar.profileMenu", { name: fullName })}
              className="sb-focus flex h-14 w-full items-center rounded-full text-left outline-none transition-colors hover:bg-white/10"
            />
          }
        >
          <span className="grid size-11 shrink-0 place-items-center">
            <Avatar size="lg" className="after:border-white/20">
              <AvatarFallback className="bg-white/15 text-xs font-semibold text-sidebar-text">
                {initials}
              </AvatarFallback>
            </Avatar>
          </span>
          <span className="sb-reveal flex min-w-0 flex-1 flex-col pr-3 pl-2">
            <span className="truncate text-sm font-semibold text-sidebar-text">{fullName}</span>
            <span className="truncate text-xs text-sidebar-muted">{props.email}</span>
          </span>
        </TooltipTrigger>
        <TooltipContent side="right" sideOffset={16}>
          {fullName}
        </TooltipContent>
      </Tooltip>
    ) : (
      <DropdownMenuTrigger
        {...menu.triggerProps}
        render={<Button variant="ghost" size="icon" aria-label={t("header.userMenu")} />}
      >
        <Avatar>
          <AvatarFallback className="bg-primary-soft text-xs font-semibold text-primary dark:text-foreground">
            {initials}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
    );

  return (
    <DropdownMenu {...menu.rootProps}>
      {trigger}
      <DropdownMenuContent
        align="end"
        side={props.variant === "sidebar" ? (props.menuSide ?? "right") : "bottom"}
        sideOffset={props.variant === "sidebar" ? 16 : 4}
        className="w-64"
      >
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
