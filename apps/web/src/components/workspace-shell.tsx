"use client";

import { useEffect, useId, useLayoutEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { WorkspaceLayoutProvider } from "./workspace-layout";
import { useIsInsideOwnerApexShell } from "./owner/owner-apex-context";
import {
  WorkspaceShellFrame,
  useIsInsidePersistentShell,
  useWorkspaceShellBridge,
  type Module,
  type NavigationItem,
  type Role,
  type WorkspaceShellProps,
  type WorkspaceShellRouteMeta,
} from "./workspace-shell-context";

export type { Module, NavigationItem, Role, WorkspaceShellProps };
export { WorkspaceShellFrame, useIsInsidePersistentShell };

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function PersistentShellRouteBridge(props: WorkspaceShellProps) {
  const bridge = useWorkspaceShellBridge()!;
  const { syncRoute, clearRoute } = bridge;
  const routeId = useId();
  const {
    locale,
    context,
    title,
    homeHref,
    languageHref,
    navigation,
    onNavigate,
    account,
    tools,
    module = "operations",
    role = "workspace",
    toolbarMinHeight = 0,
    scopeLabel,
    guardianLink,
    navigationPending,
    prefetch,
    children,
  } = props;

  useIsomorphicLayoutEffect(() => {
    const meta: WorkspaceShellRouteMeta = {
      locale,
      context,
      title,
      homeHref,
      languageHref,
      navigation,
      module,
      role,
      toolbarMinHeight,
      scopeLabel,
      guardianLink,
      navigationPending,
      prefetch,
      hasExplicitNullAccount: account === null,
    };
    syncRoute(routeId, meta, onNavigate);
  }, [
    syncRoute,
    routeId,
    locale,
    context,
    title,
    homeHref,
    languageHref,
    navigation,
    onNavigate,
    account,
    module,
    role,
    toolbarMinHeight,
    scopeLabel,
    guardianLink,
    navigationPending,
    prefetch,
  ]);

  useEffect(() => {
    return () => {
      clearRoute(routeId);
    };
  }, [clearRoute, routeId]);

  return (
    <>
      {tools && bridge.toolsSlot ? createPortal(tools, bridge.toolsSlot) : null}
      {children}
    </>
  );
}

export default function WorkspaceShell(props: WorkspaceShellProps) {
  const insideOwnerApex = useIsInsideOwnerApexShell();
  const insidePersistent = useIsInsidePersistentShell();
  if (insideOwnerApex) {
    return <>{props.children}</>;
  }
  if (insidePersistent) {
    return <PersistentShellRouteBridge {...props} />;
  }
  return (
    <WorkspaceLayoutProvider>
      <WorkspaceShellFrame {...props} />
    </WorkspaceLayoutProvider>
  );
}

export function PublicWorkspace({
  locale,
  title,
  children,
}: {
  locale: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <WorkspaceShell
      locale={locale}
      title={title}
      context={locale === "ar" ? "مساحة AcademyOS" : "AcademyOS workspace"}
      homeHref={`/${locale}/workspace`}
      languageHref={`/${locale === "ar" ? "en" : "ar"}/workspace`}
      navigation={[
        {
          href: `/${locale}/workspace`,
          label: locale === "ar" ? "مساحات العمل" : "Your workspaces",
        },
      ]}
    >
      <section className="public-task">{children}</section>
    </WorkspaceShell>
  );
}
