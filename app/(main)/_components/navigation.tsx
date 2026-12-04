"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ChevronRight,
  FilePlus,
  FolderPlus,
  Keyboard,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
} from "lucide-react";
import { toast } from "sonner";
import { useMediaQuery } from "usehooks-ts";

import { Logo } from "@/components/logo";
import { SidebarItem } from "@/components/sidebar-item";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useSearch } from "@/hooks/use-search";
import { useFocusMode } from "@/hooks/use-focus-mode";
import { useSettings } from "@/hooks/use-settings";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { useSidebar } from "@/hooks/use-sidebar";
import { addFolder, addPage, getPage } from "@/lib/database/documents";
import { cn, handleButtonKeyDown } from "@/lib/utils";

import { DocumentsList } from "./documents-list";
import { Navbar } from "./navbar";

const DEFAULT_SIDEBAR_WIDTH = 288;
const MIN_SIDEBAR_WIDTH = 288;
const MAX_SIDEBAR_WIDTH = 448;

const SIDEBAR_TOGGLE_KEY = "\\";
const NEW_PAGE_KEY = "p";
const NEW_FOLDER_KEY = "f";
const FOCUS_MODE_KEY = "f";

const Navigation = () => {
  const pathName = usePathname();
  const params = useParams();
  const documentId = params.documentId as string | undefined;
  const router = useRouter();
  // initializeWithValue: false prevents hydration mismatch.
  const isMobile = useMediaQuery("(max-width: 1024px)", {
    initializeWithValue: false,
  });
  const onSearchOpen = useSearch((state) => state.onOpen);
  const onSettingsOpen = useSettings((state) => state.onOpen);
  const onShortcutsOpen = useShortcuts((state) => state.onOpen);
  const toggleFocusMode = useFocusMode((state) => state.toggleFocusMode);
  const isFocusMode = useFocusMode((state) => state.isFocusMode);
  const isCollapsed = useSidebar((state) => state.isCollapsed);
  const onCollapse = useSidebar((state) => state.onCollapse);
  const onExpand = useSidebar((state) => state.onExpand);

  const isResizing = useRef(false);
  const hasResized = useRef(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const navbarRef = useRef<HTMLDivElement>(null);
  const createMenuRef = useRef<HTMLDetailsElement>(null);
  const isFocusCollapsed = useRef(false);

  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(
    null,
  );
  const [contentElement, setContentElement] = useState<HTMLDivElement | null>(
    null,
  );
  const [isResetting, setIsResetting] = useState(false);
  const [isDocumentFound, setIsDocumentFound] = useState(true);
  const [scrollFade, setScrollFade] = useState({ top: false, bottom: false });

  // Updates top and bottom scroll fade visibility as the list scrolls or resizes.
  useEffect(() => {
    if (!scrollElement || !contentElement) return;

    const updateScrollFade = () => {
      const hasOverflow =
        scrollElement.clientHeight > 0 &&
        scrollElement.clientWidth > 0 &&
        scrollElement.scrollHeight > scrollElement.clientHeight + 1;
      const top = hasOverflow && scrollElement.scrollTop > 1;
      const bottom =
        hasOverflow &&
        scrollElement.scrollTop + scrollElement.clientHeight <
          scrollElement.scrollHeight - 1;

      setScrollFade((prev) =>
        prev.top === top && prev.bottom === bottom ? prev : { top, bottom },
      );
    };

    const resizeObserver = new ResizeObserver(updateScrollFade);
    resizeObserver.observe(scrollElement);
    resizeObserver.observe(contentElement);
    scrollElement.addEventListener("scroll", updateScrollFade, {
      passive: true,
    });

    return () => {
      resizeObserver.disconnect();
      scrollElement.removeEventListener("scroll", updateScrollFade);
    };
  }, [scrollElement, contentElement]);

  // Mobile navigation overlays the workspace; only desktop navigation offsets the navbar.
  const applySidebarStyles = useCallback(
    (sidebarWidth: string) => {
      if (!sidebarRef.current || !navbarRef.current) return;
      sidebarRef.current.style.width = sidebarWidth;
      navbarRef.current.style.left = isMobile ? "0px" : sidebarWidth;
      navbarRef.current.style.width = isMobile
        ? "100%"
        : `calc(100% - ${sidebarWidth})`;
    },
    [isMobile],
  );

  // Hides the sidebar instantly without animation — safe to call inside useEffect bodies.
  const collapseDOM = useCallback(() => {
    onCollapse();
    applySidebarStyles("0px");
  }, [onCollapse, applySidebarStyles]);

  // Hides the sidebar with a slide-out animation — call only from event handlers.
  const collapseSidebar = useCallback(() => {
    setIsResetting(true);
    collapseDOM();
    setTimeout(() => setIsResetting(false), 300);
  }, [collapseDOM]);

  // Expands the sidebar to DEFAULT_SIDEBAR_WIDTH with a slide-in animation.
  const resetSidebarWidth = useCallback(() => {
    onExpand();
    setIsResetting(true);

    if (isMobile) {
      applySidebarStyles("100%");
    } else {
      applySidebarStyles(`${DEFAULT_SIDEBAR_WIDTH}px`);
    }

    setTimeout(() => setIsResetting(false), 300);
  }, [isMobile, onExpand, applySidebarStyles]);

  const toggleSidebar = useCallback(() => {
    if (isCollapsed) {
      resetSidebarWidth();
    } else {
      collapseSidebar();
    }
  }, [isCollapsed, resetSidebarWidth, collapseSidebar]);

  // Starts the resize drag and registers scoped move/up listeners that clean up after themselves.
  const handleSidebarResize = useCallback(
    (e: React.MouseEvent) => {
      if (!sidebarRef.current) return;

      e.preventDefault();
      e.stopPropagation();
      isResizing.current = true;
      hasResized.current = false;
      const startX = e.clientX;
      const startWidth = sidebarRef.current.getBoundingClientRect().width;

      const onMouseMove = (event: MouseEvent) => {
        if (!isResizing.current) return;
        if (event.clientX !== startX) hasResized.current = true;
        const newWidth = Math.min(
          Math.max(startWidth + event.clientX - startX, MIN_SIDEBAR_WIDTH),
          MAX_SIDEBAR_WIDTH,
        );
        applySidebarStyles(`${newWidth}px`);
      };

      // Defined after onMouseMove so both can reference each other without TDZ issues.
      const onMouseUp = () => {
        isResizing.current = false;
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
      };

      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
    },
    [applySidebarStyles],
  );

  const closeCreateMenu = useCallback(() => {
    const menu = createMenuRef.current;
    if (!menu) return;

    const summary = menu.querySelector("summary");
    if (
      menu.contains(document.activeElement) &&
      document.activeElement !== summary
    ) {
      summary?.focus();
    }
    menu.open = false;
  }, []);

  // Creates a new untitled page and navigates to it.
  const onCreatePage = useCallback(() => {
    closeCreateMenu();
    const promise = addPage({ title: "Untitled" }).then((page) => {
      if (page) router.push(`/documents/${page.id}`);
    });

    toast.promise(promise, {
      loading: "Creating a new page...",
      success: "New page created!",
      error: "Failed to create a new page.",
    });
  }, [closeCreateMenu, router]);

  // Creates a new folder in the workspace.
  const onCreateFolder = useCallback(() => {
    closeCreateMenu();
    const promise = addFolder({ title: "New folder" });

    toast.promise(promise, {
      loading: "Creating a new folder...",
      success: "New folder created!",
      error: "Failed to create a new folder.",
    });
  }, [closeCreateMenu]);

  // On mobile: collapses sidebar instantly. On desktop: sets default width.
  useEffect(() => {
    if (isMobile) {
      collapseDOM();
      return;
    }

    onExpand();
    applySidebarStyles(`${DEFAULT_SIDEBAR_WIDTH}px`);
  }, [isMobile, collapseDOM, onExpand, applySidebarStyles]);

  // Closes the sidebar on every route change on mobile.
  useEffect(() => {
    if (isMobile) collapseDOM();
  }, [isMobile, pathName, collapseDOM]);

  // Checks if the current document exists to decide which navbar variant to render.
  useEffect(() => {
    const checkDocument = async () => {
      setIsDocumentFound(true);
      if (documentId) {
        const page = await getPage(documentId);
        setIsDocumentFound(!!page);
      }
    };
    checkDocument();
  }, [documentId]);

  // Collapses sidebar when focus mode is turned on and inside a document page, restores it otherwise.
  useEffect(() => {
    if (isMobile) return;

    const shouldCollapse = isFocusMode && documentId;

    if (shouldCollapse && !isFocusCollapsed.current) {
      collapseSidebar();
      isFocusCollapsed.current = true;
    } else if (!shouldCollapse && isFocusCollapsed.current) {
      resetSidebarWidth();
      isFocusCollapsed.current = false;
    }
  }, [isFocusMode, documentId, isMobile, collapseSidebar, resetSidebarWidth]);

  // Handles keyboard shortcuts for sidebar toggle, new pages and folders, and focus mode.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (e.key === SIDEBAR_TOGGLE_KEY && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        toggleSidebar();
      }
      if (
        (e.key.toLowerCase() === NEW_PAGE_KEY || e.code === "KeyP") &&
        (e.ctrlKey || e.metaKey) &&
        e.altKey &&
        !e.shiftKey
      ) {
        e.preventDefault();
        onCreatePage();
      }
      if (
        (e.key.toLowerCase() === NEW_FOLDER_KEY || e.code === "KeyF") &&
        (e.ctrlKey || e.metaKey) &&
        e.altKey &&
        !e.shiftKey
      ) {
        e.preventDefault();
        onCreateFolder();
      }
      if (
        (e.key.toLowerCase() === FOCUS_MODE_KEY || e.code === "KeyF") &&
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        !e.altKey
      ) {
        e.preventDefault();
        toggleFocusMode();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar, onCreatePage, onCreateFolder, toggleFocusMode]);

  return (
    <>
      <aside
        ref={sidebarRef}
        inert={isCollapsed}
        className={cn(
          "relative z-[55] flex h-full w-72 shrink-0 flex-col bg-secondary text-muted-foreground [@media(width<=1024px)]:fixed [@media(width<=1024px)]:top-0 [@media(width<=1024px)]:left-0",
          isResetting && "transition-all duration-200",
          isMobile && "w-0",
        )}
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex items-center justify-between p-3">
            <Link href="/documents" className="shrink-0 select-none">
              <Logo size="sm" className="text-primary" />
            </Link>
            <div className="flex items-center gap-2">
              <div
                onClick={onSearchOpen}
                role="button"
                tabIndex={0}
                onKeyDown={handleButtonKeyDown}
                aria-label="Search"
                className="flex cursor-pointer items-center justify-center rounded-md p-[7px] transition-all hover:bg-muted-foreground/10"
              >
                <Search className="size-4 shrink-0" />
              </div>
              {isMobile && (
                <div
                  onClick={collapseSidebar}
                  role="button"
                  tabIndex={0}
                  onKeyDown={handleButtonKeyDown}
                  aria-label="Collapse sidebar"
                  className="flex cursor-pointer items-center justify-center rounded-md p-[7px] transition-all hover:bg-muted-foreground/10"
                >
                  <PanelLeftClose className="size-4 shrink-0" />
                </div>
              )}
            </div>
          </div>

          <div className="flex w-full flex-col pt-1 pb-2">
            <details
              ref={createMenuRef}
              className="group [interpolate-size:allow-keywords] [&::details-content]:h-0 [&::details-content]:overflow-hidden [&::details-content]:transition-all [&::details-content]:[transition-behavior:allow-discrete] open:[&::details-content]:h-auto"
            >
              <summary className="mx-1 flex h-8 cursor-pointer list-none items-center rounded-sm py-1 text-sm font-medium transition-all hover:bg-muted-foreground/10 group-open:bg-muted-foreground/10">
                <Plus className="ml-3.5 mr-2 size-4 shrink-0" />
                <span className="mr-2 truncate">Create</span>
                <ChevronRight
                  className="ml-auto mr-[15px] size-4 shrink-0 transition-all group-open:rotate-90"
                  aria-hidden="true"
                />
              </summary>
              <SidebarItem
                onClick={onCreatePage}
                icon={FilePlus}
                label="New page"
              />
              <SidebarItem
                onClick={onCreateFolder}
                icon={FolderPlus}
                label="New folder"
              />
            </details>
          </div>

          <div className="relative min-h-0 flex-1">
            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute top-0 left-0 right-0 z-10 h-6 bg-gradient-to-b from-secondary to-transparent transition-all",
                scrollFade.top ? "opacity-100" : "opacity-0",
              )}
            />

            <ScrollArea
              type="scroll"
              viewportRef={setScrollElement}
              className="h-full"
            >
              <div ref={setContentElement} className="py-2">
                <p className="mb-2 pl-4.5 pr-3 text-sm font-semibold text-muted-foreground/50">
                  Workspace
                </p>
                <DocumentsList />
              </div>
            </ScrollArea>

            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute bottom-0 left-0 right-0 z-10 h-6 bg-gradient-to-t from-secondary to-transparent transition-all",
                scrollFade.bottom ? "opacity-100" : "opacity-0",
              )}
            />
          </div>

          <div className="pt-2 pb-3">
            <SidebarItem
              onClick={onSettingsOpen}
              icon={Settings}
              label="Settings"
            />
            <SidebarItem
              onClick={onShortcutsOpen}
              icon={Keyboard}
              label="Shortcuts"
            />
          </div>
        </div>

        {!isMobile && !isCollapsed && (
          <div
            onClick={() => {
              if (hasResized.current) {
                hasResized.current = false;
                return;
              }
              resetSidebarWidth();
            }}
            onMouseDown={handleSidebarResize}
            className="absolute top-0 right-0 z-30 h-full w-1 cursor-ew-resize border-r border-border transition-all hover:border-r-2 hover:border-muted-foreground/50"
          />
        )}
      </aside>

      <div
        ref={navbarRef}
        inert={isMobile && !isCollapsed}
        className={cn(
          "fixed top-0 left-72 z-50 w-[calc(100%-288px)]",
          isResetting && "transition-all duration-200",
          isMobile && "left-0 w-full",
          !isMobile &&
            isCollapsed &&
            isFocusMode &&
            documentId &&
            "opacity-0 hover:opacity-100 has-data-[state=open]:opacity-100 transition-all duration-200",
        )}
      >
        {documentId && isDocumentFound ? (
          <Navbar
            isCollapsed={isMobile || isCollapsed}
            onToggleSidebar={toggleSidebar}
          />
        ) : (
          <nav className="w-full p-3">
            <div
              onClick={toggleSidebar}
              role="button"
              tabIndex={0}
              onKeyDown={handleButtonKeyDown}
              aria-label={
                isMobile || isCollapsed ? "Expand sidebar" : "Collapse sidebar"
              }
              className="flex h-fit w-fit cursor-pointer items-center justify-center rounded-md p-[7px] text-muted-foreground transition-all hover:bg-muted-foreground/10"
            >
              {isMobile || isCollapsed ? (
                <PanelLeftOpen className="size-4 shrink-0" />
              ) : (
                <PanelLeftClose className="size-4 shrink-0" />
              )}
            </div>
          </nav>
        )}
      </div>
    </>
  );
};

export default Navigation;
