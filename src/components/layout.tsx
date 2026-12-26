"use client";

import { ReactNode } from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarProvider,
  SidebarFooter,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Wrench,
  Receipt,
  BarChart3,
  PieChart,
  Calculator,
  Users,
  Truck,
  Settings,
  CreditCard,
  CircleDollarSign,
  BookOpenCheck,
  WalletCards,
  Factory,
  Database,
  NotebookPen,
  ReceiptText,
} from "lucide-react";
import { useAuth } from "@barakah/auth-web";
import { useGetBusinessProfile } from "@barakah/api-client-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { usePathname } from "next/navigation";
import { AppLink } from "@/components/route-transition";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAppLocale } from "@/lib/i18n";
import { ProductTour } from "@/components/product-tour";

function SidebarNavigationItem({ item, isActive }: { item: { name: string; href: string; icon: typeof LayoutDashboard }; isActive: boolean }) {
  const { isMobile, setOpenMobile } = useSidebar();
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={isActive}>
        <AppLink
          href={item.href}
          className="flex items-center gap-3"
          data-tour={`nav-${item.href.slice(1)}`}
          onClick={() => { if (isMobile) setOpenMobile(false); }}
        >
          <item.icon className="h-5 w-5" />
          <span>{item.name}</span>
        </AppLink>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { t, isUrdu } = useAppLocale();
  const { data: profile } = useGetBusinessProfile({
    query: {
      queryKey: ["businessProfile"],
      retry: false,
    },
  });

  // Ordered by day-to-day usage: core shop operations first, reference/admin tools last.
  const navigation = [
    { name: t("nav.dashboard"), href: "/dashboard", icon: LayoutDashboard },
    { name: t("nav.inventory"), href: "/inventory", icon: Package },
    { name: t("nav.sales"), href: "/sales", icon: ShoppingCart },
    { name: t("nav.dailyRegister"), href: "/daily-register", icon: BookOpenCheck },
    { name: t("nav.expenses"), href: "/expenses", icon: WalletCards },
    { name: t("nav.bills"), href: "/purchases", icon: Receipt },
    { name: t("nav.customers"), href: "/customers", icon: Users },
    { name: t("nav.suppliers"), href: "/suppliers", icon: Truck },
    { name: t("nav.reports"), href: "/reports", icon: BarChart3 },
    { name: t("nav.paymentReport"), href: "/payment-report", icon: PieChart },
    { name: t("nav.mechanicBills"), href: "/mechanic-bills", icon: Wrench },
    { name: t("nav.mechanics"), href: "/mechanics", icon: Users },
    { name: t("nav.salesmen"), href: "/salesmen", icon: Users },
    { name: t("nav.priceHistory"), href: "/prices", icon: CircleDollarSign },
    { name: t("nav.companies"), href: "/companies", icon: Factory },
    { name: t("nav.tax"), href: "/tax", icon: ReceiptText },
    { name: t("nav.zakat"), href: "/zakat", icon: Calculator },
    { name: t("nav.notes"), href: "/notes", icon: NotebookPen },
    { name: t("nav.dataViewer"), href: "/data-viewer", icon: Database },
    { name: t("nav.subscription"), href: "/subscription", icon: CreditCard },
    { name: t("nav.settings"), href: "/settings", icon: Settings },
  ];

  const getDisplayName = () => {
    if (!user) return "User";
    if (user.firstName && user.lastName)
      return `${user.firstName} ${user.lastName}`;
    if (user.firstName) return user.firstName;
    return user.email ?? "User";
  };

  const getInitials = () => {
    if (!user) return "U";
    if (user.firstName)
      return (user.firstName[0] + (user.lastName?.[0] ?? "")).toUpperCase();
    if (user.email) return user.email.substring(0, 2).toUpperCase();
    return "U";
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full min-w-0">
        <Sidebar side={isUrdu ? "right" : "left"}>
          <SidebarHeader className="border-b border-sidebar-border px-4 py-4">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-primary text-xl font-bold text-primary-foreground">B</div>
              <div className="min-w-0">
                <span className="block truncate text-xl font-bold tracking-tight text-sidebar-foreground">Barakah ERP</span>
                <span className="block truncate text-xs text-sidebar-foreground/70">{profile?.businessName || "Business not set"}</span>
              </div>
            </div>
          </SidebarHeader>
          <SidebarContent className="px-2 py-4">
            <SidebarMenu>
              {navigation.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <SidebarNavigationItem key={item.href} item={item} isActive={isActive} />
                );
              })}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter className="p-4 border-t border-sidebar-border">
            <div className="flex items-center gap-2 px-2 mb-3">
              <ThemeToggle />
              <LanguageToggle />
            </div>
            <div className="flex items-center gap-3 mb-4 px-2">
              <Avatar className="h-10 w-10 border border-sidebar-border">
                <AvatarImage src={user?.profileImageUrl || undefined} />
                <AvatarFallback className="bg-primary/20 text-primary">
                  {getInitials()}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col overflow-hidden">
                <span className="text-sm font-medium truncate">
                  {getDisplayName()}
                </span>
                <span className="text-xs text-muted-foreground truncate">
                  {profile?.businessName || "No Business"}
                </span>
              </div>
            </div>
          </SidebarFooter>
        </Sidebar>
        <main className="min-w-0 flex-1 overflow-auto bg-background text-foreground">
          <div className="sticky top-0 z-40 flex items-center bg-background/80 px-3 py-2 backdrop-blur sm:px-4 md:px-8">
            <SidebarTrigger />
          </div>
          <div className="min-w-0 p-3 pt-2 sm:p-5 sm:pt-3 lg:p-8 lg:pt-4">{children}</div>
        </main>
      </div>
      <ProductTour />
    </SidebarProvider>
  );
}
