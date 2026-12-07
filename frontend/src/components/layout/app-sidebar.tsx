"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  User,
  ShieldCheck,
  Key,
  ChevronRight,
  Phone,
  Briefcase,
  Building2,
  Megaphone,
  Tag,
  Newspaper,
  Image as ImageIcon,
  Info,
  Layout,
  MessageSquare,
  Gem,
  Camera,
  Diamond,
  Layers,
  ClipboardList,
  FileText,
  Thermometer,
  Droplets,
  Target,
  Activity,
  Hammer,
  Globe,
  Search,
  Calendar,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  SidebarSeparator,
} from "@/components/ui/sidebar";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

import Image from "next/image";
import { hasDirectPermission } from "@/lib/permissions";
import { useGetUserRolesAndPermissionsQuery } from "@/redux/api/userApi";
import { routePermissions, SIDEBAR_SECTIONS, type RouteConfig } from "@/utils/routes";

/* ---------------- LOCALE STRIPPER ---------------- */
const stripLocale = (pathname: string) => {
  const segments = pathname.split("/");
  if (segments.length > 1 && ["en", "am"].includes(segments[1])) {
    return "/" + segments.slice(2).join("/");
  }
  return pathname;
};

/* ---------------- ICON MAP ---------------- */
const getIconComponent = (iconName?: string, label?: string) => {
  const iconMap: Record<string, any> = {
    LayoutDashboard,
    Image: ImageIcon,
    Info,
    Briefcase,
    Phone,
    Layout,
    Users,
    User,
    ShieldCheck,
    Key,
    Newspaper,
    Tag,
    MessageSquare,
    Gem,
    Camera,
    Diamond,
    Layers,
    ClipboardList,
    FileText,
    Thermometer,
    Droplets,
    Target,
    Activity,
    Hammer,
    Globe,
    Search,
    // Legacy maps based on labels if needed
    Dashboard: LayoutDashboard,
    "Hero Section": ImageIcon,
    About: Info,
    Services: Briefcase,
    Contacts: Phone,
    Footer: Layout,
    Mining: Gem,
    "Artisanal Mining": Hammer,
    "Investigate Ethiopia": Search,
    Geothermal: Thermometer,
    Petroleum: Droplets,
    Calendar,
  };

  if (iconName && iconMap[iconName]) return iconMap[iconName];
  if (label && iconMap[label]) return iconMap[label];
  
  return Tag; // Default fallback
};

/* ---------------- MENU ITEM COMPONENT ---------------- */
interface MenuItemProps {
  item: {
    path: string;
    label: string;
    icon?: string;
    permissions?: any;
  };
  pathname: string;
  isNested?: boolean;
}

const MenuItem = ({ item, pathname, isNested = false }: MenuItemProps) => {
  const { data: permissionData } = useGetUserRolesAndPermissionsQuery();

  // Check permissions if they exist
  if (item.permissions) {
    const hasAccess = hasDirectPermission(permissionData?.permissions, item.permissions);
    if (!hasAccess) return null;
  }

  const Icon = getIconComponent(item.icon, item.label);
  const isActive = isNested ? pathname === item.path : pathname.startsWith(item.path);
  const isExactActive = pathname === item.path;

  if (isNested) {
    return (
      <SidebarMenuSubItem key={item.path}>
        <SidebarMenuSubButton
          asChild
          isActive={isExactActive}
          className="h-8 text-sm text-primary hover:bg-golden-dark20
            group-data-[collapsible=icon]:justify-center
            data-[active=true]:bg-golden-dark
            data-[active=true]:font-medium
            data-[active=true]:text-primary-foreground"
        >
          <Link href={item.path}>
            <Icon className="h-4 w-4" />
            <span>{item.label}</span>
          </Link>
        </SidebarMenuSubButton>
      </SidebarMenuSubItem>
    );
  }

  return (
    <SidebarMenuItem
      key={item.path}
      className="group-data-[collapsible=icon]:w-fit"
    >
      <SidebarMenuButton
        asChild
        isActive={isActive}
        tooltip={item.label}
        className="h-9 px-3 text-sm font-normal text-primary hover:bg-golden-dark20
          group-data-[collapsible=icon]:px-2
          group-data-[collapsible=icon]:justify-center
          data-[active=true]:bg-golden-dark
          data-[active=true]:font-medium
          data-[active=true]:text-primary-foreground"
      >
        <Link
          href={item.path}
          className="flex group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:items-center"
        >
          <Icon className="!size-[18px]" />
          <span className="group-data-[collapsible=icon]:hidden">
            {item.label}
          </span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
};

/* ---------------- COLLAPSIBLE MENU SECTION ---------------- */
interface CollapsibleSectionProps {
  route: {
    path: string;
    label: string;
    icon?: string;
    children?: any[];
    permissions?: any;
  };
  pathname: string;
}

const CollapsibleSection = ({ route, pathname }: CollapsibleSectionProps) => {
  const { data: permissionData } = useGetUserRolesAndPermissionsQuery();

  // Check parent permissions
  if (route.permissions) {
    const hasAccess = hasDirectPermission(permissionData?.permissions, route.permissions);
    if (!hasAccess) return null;
  }

  // Filter children based on permissions
  const visibleChildren = route.children?.filter(child => {
    if (child.permissions) {
      return hasDirectPermission(permissionData?.permissions, child.permissions);
    }
    return true;
  }) || [];

  if (visibleChildren.length === 0) return null;

  const Icon = getIconComponent(route.icon, route.label);
  const isActive = pathname.startsWith(route.path);

  return (
    <Collapsible
      asChild
      defaultOpen={isActive}
      className="group/collapsible"
    >
      <SidebarMenuItem className="group-data-[collapsible=icon]:w-fit">
        <CollapsibleTrigger asChild>
          <SidebarMenuButton
            tooltip={route.label}
            className={`h-9 px-3 text-sm font-normal text-primary hover:bg-golden-dark20
              group-data-[collapsible=icon]:px-2
              group-data-[collapsible=icon]:justify-center
              ${isActive
                ? "text-golden-dark font-medium group-data-[collapsible=icon]:bg-golden-dark group-data-[collapsible=icon]:text-primary-foreground"
                : ""}`}
          >
            <Icon className="!size-[18px]" />
            <span className="group-data-[collapsible=icon]:hidden">
              {route.label}
            </span>
            <ChevronRight
              className="ml-auto transition-transform duration-200
                group-data-[state=open]/collapsible:rotate-90
                group-data-[collapsible=icon]:hidden"
            />
          </SidebarMenuButton>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <SidebarMenuSub className="mt-0.5 gap-0.5">
            {visibleChildren.map((child) => (
              <MenuItem
                key={child.path}
                item={child}
                pathname={pathname}
                isNested={true}
              />
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
};

/* ---------------- VISIBILITY ---------------- */
// A route shows if the user may see it and, for a section, at least one of its children.
const isRouteVisible = (route: RouteConfig, permissions: any): boolean => {
  if (route.permissions && !hasDirectPermission(permissions, route.permissions)) return false;
  if (route.children?.length) {
    return route.children.some(
      (child) => !child.permissions || hasDirectPermission(permissions, child.permissions)
    );
  }
  return true;
};

/* ---------------- MAIN SIDEBAR COMPONENT ---------------- */
export function AppSidebar() {
  const rawPathname = usePathname();
  const pathname = stripLocale(rawPathname);
  const { data: permissionData } = useGetUserRolesAndPermissionsQuery();

  // Top-level routes grouped by sidebar category; empty categories are dropped.
  const sections = SIDEBAR_SECTIONS.map((section) => ({
    ...section,
    routes: routePermissions.filter(
      (route) =>
        route.section === section.id &&
        isRouteVisible(route, permissionData?.permissions)
    ),
  })).filter((section) => section.routes.length > 0);

  return (
    <Sidebar collapsible="icon" variant="floating">
      {/* ---------- HEADER ---------- */}
      <SidebarHeader className="py-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <Link href="/admin/dashboard" className="flex flex-col items-center">
              <Image
                src="/logo-only.png"
                alt="Ministry of Mines Logo"
                width={56}
                height={56}
                className="mx-auto mb-1 rounded-xl"
              />
              <div className="grid flex-1 text-center gap-1 text-sm leading-tight group-data-[collapsible=icon]:opacity-0">
                <span className="truncate font-semibold text-golden-dark">
                  Ministry of Mines
                </span>
                <span className="truncate text-golden-dark">
                  Portal Admin
                </span>
              </div>
            </Link>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      {/* ---------- CONTENT ---------- */}
      <SidebarContent className="hide-scrollbar gap-0 pb-3">
        {sections.map((section, index) => (
          <SidebarGroup
            key={section.id}
            className={`px-3 pb-0 ${index === 0 ? "pt-1" : "pt-3"} group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:pt-1`}
          >
            {index > 0 && (
              <SidebarSeparator className="mb-2 hidden group-data-[collapsible=icon]:block" />
            )}
            <SidebarGroupLabel className="mb-0.5 h-6 px-3 text-[11px] font-semibold uppercase tracking-wider text-golden-dark">
              {section.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5 group-data-[collapsible=icon]:items-center">
                {section.routes.map((route) =>
                  route.children?.length ? (
                    <CollapsibleSection
                      key={route.path}
                      route={route}
                      pathname={pathname}
                    />
                  ) : (
                    <MenuItem
                      key={route.path}
                      item={route}
                      pathname={pathname}
                      isNested={false}
                    />
                  )
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
}
