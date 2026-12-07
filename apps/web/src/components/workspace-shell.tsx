"use client";

import { useEffect, useId, useLayoutEffect, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { WorkspaceLayoutProvider } from "./workspace-layout";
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

/** Keep the task mounted when changing its presentation language. */
export function useWorkspacePresentationLocale(routeLocale: string) {
  const [choice, setChoice] = useState<{ routeLocale: string; locale: string }>();
  const locale = choice?.routeLocale === routeLocale ? choice.locale : routeLocale;

  function switchLanguage(event: MouseEvent<HTMLAnchorElement>) {
    const language = event.currentTarget.hreflang;
    if ((language !== 'en' && language !== 'ar') || event.button !== 0 ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false;
    event.preventDefault();
    setChoice({ routeLocale, locale: language });
    return true;
  }

  return { locale, switchLanguage };
}

function PersistentShellRouteBridge(props: WorkspaceShellProps) {
  const bridge = useWorkspaceShellBridge()!;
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
    bridge.syncRoute(routeId, meta, onNavigate);
  }, [
    bridge,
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
      bridge.clearRoute(routeId);
    };
  }, [bridge, routeId]);

  return (
    <>
      {tools && bridge.toolsSlot ? createPortal(tools, bridge.toolsSlot) : null}
      {children}
    </>
  );
}

export default function WorkspaceShell(props: WorkspaceShellProps) {
  const insidePersistent = useIsInsidePersistentShell();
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
