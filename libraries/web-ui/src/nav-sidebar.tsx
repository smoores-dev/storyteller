"use client"

import { useHotkey } from "@tanstack/react-hotkeys"
import {
  type ComponentType,
  type MouseEvent,
  type ReactNode,
  useRef,
} from "react"

import { cn } from "./cn.ts"
import { SearchInput } from "./search-input.tsx"
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "./sidebar.tsx"
import { TooltipButton } from "./tooltip-button.tsx"

export const NAV_SIDEBAR_WIDTH = 220

export type NavSidebarTab<T extends string = string> = {
  value: T
  label: string
  icon: React.ComponentType<{ className?: string }>
}

function NavSidebar({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="nav-sidebar"
      className={cn("flex h-full flex-col", className)}
      {...props}
    >
      {children}
    </div>
  )
}

function NavSidebarBody({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <SidebarContent
      data-slot="nav-sidebar-body"
      className={cn("gap-4 px-2 py-3", className)}
      {...props}
    >
      {children}
    </SidebarContent>
  )
}

function NavSidebarGroup({
  label,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { label: string }) {
  return (
    <SidebarGroup
      data-slot="nav-sidebar-group"
      className={cn("p-0", className)}
      {...props}
    >
      <SidebarGroupLabel className="text-muted-foreground mb-1.5 h-auto font-medium">
        {label}
      </SidebarGroupLabel>
      {children}
    </SidebarGroup>
  )
}

function NavSidebarSearch({
  shortcut = ["/"],
  className,
  ...props
}: React.ComponentProps<typeof SearchInput>) {
  const inputRef = useRef<HTMLInputElement>(null)
  useHotkey(
    shortcut[0] ?? "/",
    () => {
      inputRef.current?.focus()
    },
    { ignoreInputs: true },
  )

  return (
    <div className={cn("px-1", className)}>
      <SearchInput ref={inputRef} shortcut={shortcut} {...props} />
    </div>
  )
}

function NavSidebarList<T extends string>({
  tabs,
  activeTab,
  onTabChange,
  pathname,
  linkComponent,
}: {
  tabs: NavSidebarTab<T>[]
  activeTab: T | null
  onTabChange: (tab: T) => void
  pathname: string
  linkComponent: ComponentType<{
    href: string
    onClick?: (e: MouseEvent<HTMLAnchorElement>) => void
    children: ReactNode
  }>
}) {
  return (
    <SidebarGroupContent data-slot="nav-sidebar-list">
      <SidebarMenu className="gap-0.5">
        {tabs.map((tab) => (
          <NavSidebarItem
            key={tab.value}
            tab={tab}
            active={activeTab === tab.value}
            onSelect={onTabChange}
            pathname={pathname}
            linkComponent={linkComponent}
          />
        ))}
      </SidebarMenu>
    </SidebarGroupContent>
  )
}

function NavSidebarItem<T extends string>({
  tab,
  active,
  onSelect,
  pathname,
  linkComponent: Link,
}: {
  tab: NavSidebarTab<T>
  active: boolean
  onSelect: (tab: T) => void
  pathname: string
  linkComponent: ComponentType<{
    href: string
    onClick?: (e: MouseEvent<HTMLAnchorElement>) => void
    children: ReactNode
  }>
}) {
  const href = `${pathname}?tab=${tab.value}`

  return (
    <SidebarMenuItem className="px-0">
      <SidebarMenuButton
        isActive={active}
        className={cn(!active && "text-muted-foreground hover:text-foreground")}
        render={
          <Link
            href={href}
            onClick={(e) => {
              e.preventDefault()
              onSelect(tab.value)
            }}
          >
            <tab.icon className="size-4 shrink-0" />
            <span className="truncate">{tab.label}</span>
          </Link>
        }
      />
    </SidebarMenuItem>
  )
}

function NavSidebarHeader({
  title,
  link,
  linkComponent: Link,
}: {
  title: string
  link?: {
    href: string
    icon: React.ComponentType<{ className?: string }>
    label: string
  }
  linkComponent: ComponentType<{
    href: string
    onClick?: (e: MouseEvent<HTMLAnchorElement>) => void
    children: ReactNode
  }>
}) {
  return (
    <div
      data-slot="nav-sidebar-header"
      className="@container/nav-header flex h-(--header-height) shrink-0 items-center justify-between gap-2 px-4"
    >
      <h2 className="font-heading text-foreground truncate text-lg font-medium">
        {title}
      </h2>
      {link && (
        <TooltipButton
          variant="ghost"
          size="sm"
          tooltip={link.label}
          aria-label={link.label}
          nativeButton={false}
          className="text-muted-foreground hover:text-foreground shrink-0 font-normal"
          render={
            <Link href={link.href}>
              <link.icon className="size-4" />
              <span className="hidden @[16rem]/nav-header:inline">
                {link.label}
              </span>
            </Link>
          }
        />
      )}
    </div>
  )
}

function NavSidebarEmpty({ children }: { children: React.ReactNode }) {
  return <p className="text-muted-foreground px-3 text-sm">{children}</p>
}

export {
  NavSidebar,
  NavSidebarBody,
  NavSidebarEmpty,
  NavSidebarGroup,
  NavSidebarHeader,
  NavSidebarItem,
  NavSidebarList,
  NavSidebarSearch,
}
