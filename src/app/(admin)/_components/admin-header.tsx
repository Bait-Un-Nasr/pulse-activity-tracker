"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ActivitySquare,
  CalendarClock,
  ClipboardList,
  ClipboardX,
  CalendarDays,
  FileSpreadsheet,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Moon,
  Sun,
  User as UserIcon,
  Users,
} from "lucide-react";

import { cn } from "@/src/lib/utils";
import { signOut } from "@/src/lib/auth-client";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
} from "@/src/components/ui/sidebar";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/src/components/ui/sheet";
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
} from "@/src/components/ui/drawer";
import type { SessionUser } from "@/src/lib/session";
import { Avatar, AvatarFallback } from "@/src/components/ui/avatar";

const navLinks = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Users", href: "/users", icon: Users },
  { label: "Tasks", href: "/tasks", icon: ListTodo },
  { label: "Backlog", href: "/backlog", icon: ClipboardX },
  { label: "Holidays", href: "/holidays", icon: CalendarDays },
  { label: "Schedule", href: "/schedule", icon: CalendarClock },
  { label: "Task Master", href: "/task-master", icon: ClipboardList },
  { label: "Reports", href: "/reports", icon: FileSpreadsheet },
];

function getInitials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export function AdminHeader({ user }: { user: SessionUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();

  const initials = user?.name ? getInitials(user.name) : "?";
  // access.ts is server-only, so the admin-role check is inlined here.
  const isAdminRole = user?.designation === "Admin" || user?.designation === "SuperAdmin";
  const visibleNavLinks = navLinks.filter(
    (link) =>
      !(link.href === "/users" && user?.designation === "General") &&
      !(link.href === "/backlog" && (!user?.designation || user.designation === "General")) &&
      !(link.href === "/holidays" && !isAdminRole) &&
      !(link.href === "/tasks" && isAdminRole) &&
      !(link.href === "/schedule" && !isAdminRole) &&
      !(link.href === "/task-master" && !isAdminRole) &&
      !(link.href === "/reports" && !isAdminRole),
  );

  function handleAvatarClick() {
    if (window.innerWidth < 640) {
      setDrawerOpen(true);
    } else {
      setDropdownOpen((v) => !v);
    }
  }

  async function handleSignOut() {
    await signOut();
    router.push("/login");
  }

  return (
    <nav className="flex items-center justify-between gap-3 rounded-full bg-ink p-2 pl-3 text-ink-foreground shadow-[0_18px_40px_-22px_rgba(11,15,18,0.65)] dark:ring-1 dark:ring-white/10 dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)] sm:grid sm:grid-cols-[1fr_auto_1fr]" aria-label="Main navigation">
      {/* Logo */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex size-9 items-center justify-center rounded-full bg-brand shadow-[0_0_18px_-2px_color-mix(in_oklab,var(--brand)_70%,transparent)]">
          <ActivitySquare aria-hidden className="size-5 text-foreground" />
        </div>
        <span className="text-xl font-bold tracking-tight text-ink-foreground">
          Pulse
        </span>
      </div>

      {/* Desktop nav tabs */}
      <div className="hidden sm:flex justify-center">
        <div className="flex items-center gap-1 rounded-full bg-white/[0.06] border border-white/10 p-1">
          {visibleNavLinks.map(({ label, href }) => {
            const isActive = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "px-3 lg:px-4 py-2 text-xs lg:text-sm rounded-full whitespace-nowrap transition-colors",
                  isActive
                    ? "bg-white/15 text-ink-foreground font-medium"
                    : "text-ink-foreground/65 hover:text-ink-foreground",
                )}
              >
                {label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 shrink-0 sm:justify-end">
        {/* Theme toggle — the icon swaps via the .dark class, so SSR markup always matches */}
        <IconButton
          aria-label="Toggle dark theme"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
          <Moon className="h-4 w-4 dark:hidden" />
          <Sun className="h-4 w-4 hidden dark:block" />
        </IconButton>

        {/* Hamburger — mobile only */}
        <IconButton
          aria-label="Open menu"
          className="sm:hidden"
          onClick={() => setSheetOpen(true)}
        >
          <Menu className="h-4 w-4" />
        </IconButton>

        {/* Avatar + dropdown */}
        <div className="relative">
          <button
            onClick={handleAvatarClick}
            aria-label="User menu"
            aria-expanded={dropdownOpen}
            aria-haspopup="menu"
            className="rounded-full outline-none ring-2 ring-white/15 hover:opacity-90 focus-visible:ring-brand transition-opacity"
          >
            <Avatar className="h-9 w-9">
              <AvatarFallback className="bg-brand text-foreground text-xs font-bold">
                {initials}
              </AvatarFallback>
            </Avatar>
          </button>

          {dropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setDropdownOpen(false)}
                aria-hidden="true"
              />
              <div
                role="menu"
                className="absolute right-0 top-11 z-50 w-56 rounded-3xl border border-border bg-popover text-popover-foreground shadow-[0_24px_48px_-24px_rgba(11,15,18,0.35)] overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-border">
                  <p className="text-sm font-semibold text-foreground truncate">
                    {user?.name ?? "—"}
                  </p>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {user?.employeeCode ? `# ${user.employeeCode}` : "—"}
                  </p>
                </div>

                <SidebarProvider
                  defaultOpen
                  style={{ minHeight: 0, width: "auto" } as React.CSSProperties}
                  className="flex-col"
                >
                  <SidebarMenu className="p-2">
                    <SidebarMenuItem>
                      <SidebarMenuButton onClick={() => { router.push("/profile"); setDropdownOpen(false); }}>
                        <UserIcon />
                        <span>Profile</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>

                  <SidebarSeparator />

                  <SidebarMenu className="p-2">
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={handleSignOut}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      >
                        <LogOut />
                        <span>Sign out</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarProvider>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Mobile profile Drawer */}
      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DrawerContent>
          <div className="px-4 pb-4 pt-5 border-b border-border flex items-center gap-4">
            <Avatar className="h-14 w-14 shrink-0 rounded-2xl">
              <AvatarFallback className="bg-foreground text-background text-base font-bold rounded-2xl">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <DrawerTitle className="text-base font-bold text-foreground truncate">
                {user?.name ?? "—"}
              </DrawerTitle>
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {user?.employeeCode ? `# ${user.employeeCode}` : "—"}
              </p>
            </div>
          </div>
          <SidebarProvider
            defaultOpen
            style={{ minHeight: 0, width: "auto" } as React.CSSProperties}
            className="flex-col"
          >
            <SidebarMenu className="p-2">
              <SidebarMenuItem>
                <SidebarMenuButton onClick={() => { router.push("/profile"); setDrawerOpen(false); }}>
                  <UserIcon />
                  <span>Profile</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
            <SidebarSeparator />
            <SidebarMenu className="p-2">
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={handleSignOut}
                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                >
                  <LogOut />
                  <span>Sign out</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarProvider>
        </DrawerContent>
      </Drawer>

      {/* Mobile Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="top" className="p-0">
          {/* Sheet header — matches nav logo */}
          <SheetHeader className="px-4 py-4 border-b border-border">
            <SheetTitle asChild>
              <div className="flex items-center gap-2">
                <div className="flex size-9 items-center justify-center rounded-full bg-brand">
                  <ActivitySquare className="size-5 text-foreground" />
                </div>
                <span className="text-xl font-bold tracking-tight text-foreground">
                  Pulse
                </span>
              </div>
            </SheetTitle>
          </SheetHeader>

          {/* Nav links */}
          <SidebarProvider
            defaultOpen
            style={{ minHeight: 0, width: "auto" } as React.CSSProperties}
            className="flex-col flex-1"
          >
            <SidebarMenu className="p-3">
              {visibleNavLinks.map(({ label, href, icon: Icon }) => {
                const isActive = pathname === href || pathname.startsWith(href + "/");
                return (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton asChild isActive={isActive} size="lg" className={cn(isActive && "!bg-brand !text-foreground font-semibold")}>
                      <Link href={href} onClick={() => setSheetOpen(false)}>
                        <Icon />
                        <span>{label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>

          </SidebarProvider>
        </SheetContent>
      </Sheet>
    </nav>
  );
}

function IconButton({
  children,
  className,
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      className={cn(
        "h-9 w-9 grid place-items-center rounded-full bg-white/10 border border-white/10 text-ink-foreground/70 outline-none hover:text-ink-foreground hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-brand transition-colors",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
