"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { FileText, Folder as FolderIcon, FolderOpen } from "lucide-react";

import { SidebarItem } from "@/components/sidebar-item";
import { Skeleton } from "@/components/ui/skeleton";
import { usePinned } from "@/hooks/use-pinned";
import {
  getChildFolders,
  getChildPages,
  getRootFolders,
  getRootPages,
} from "@/lib/database/documents";
import { Folder, Page } from "@/lib/database/types";
import { cn } from "@/lib/utils";

type DocumentItem = (Page & { type: "page" }) | (Folder & { type: "folder" });

// Loads the expanded state of folders from localStorage, returning an empty object on error.
const loadExpandedState = (): Record<string, boolean> => {
  try {
    if (typeof window === "undefined") return {};
    return JSON.parse(localStorage.getItem("sidebar-expanded-folders") || "{}");
  } catch (error) {
    console.error("Failed to load sidebar state:", error);
    return {};
  }
};

// Saves the expanded state of a specific folder to localStorage.
const saveExpandedState = (id: string, isExpanded: boolean): void => {
  try {
    const currentState = JSON.parse(
      localStorage.getItem("sidebar-expanded-folders") || "{}",
    );
    if (isExpanded) {
      currentState[id] = true;
    } else {
      delete currentState[id];
    }
    localStorage.setItem(
      "sidebar-expanded-folders",
      JSON.stringify(currentState),
    );
  } catch (error) {
    console.error("Failed to save sidebar state:", error);
  }
};

interface DocumentsListProps {
  parentDocumentId?: string;
  expandLevel?: number;
}

export const DocumentsList = ({
  parentDocumentId,
  expandLevel = 0,
}: DocumentsListProps) => {
  const params = useParams();
  const router = useRouter();

  const paddingLeft = expandLevel ? `${expandLevel * 24 + 18}px` : "18px";

  const [documents, setDocuments] = useState<DocumentItem[] | undefined>(
    undefined,
  );
  const [isExpanded, setIsExpanded] =
    useState<Record<string, boolean>>(loadExpandedState);
  const [mountedFolders, setMountedFolders] =
    useState<Record<string, boolean>>(isExpanded);
  const pinned = usePinned((state) => state.pinned);
  const loadPinned = usePinned((state) => state.loadPinned);
  const togglePin = usePinned((state) => state.togglePin);

  useEffect(() => {
    loadPinned();
  }, [loadPinned]);

  // Also releases closing lists when a transition is skipped or interrupted.
  useEffect(() => {
    const closingIds = Object.keys(mountedFolders).filter(
      (id) => mountedFolders[id] && !isExpanded[id],
    );
    if (closingIds.length === 0) return;

    const timeout = window.setTimeout(() => {
      setMountedFolders((prev) => {
        const next = { ...prev };
        for (const id of closingIds) delete next[id];
        return next;
      });
    }, 200);

    return () => window.clearTimeout(timeout);
  }, [isExpanded, mountedFolders]);

  // Toggles the expansion state of a folder in both state and localStorage.
  const onExpand = (id: string) => {
    const children = document.getElementById(`folder-children-${id}`);
    if (children?.contains(document.activeElement)) {
      document.getElementById(`folder-trigger-${id}`)?.focus();
    }

    setMountedFolders((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
    setIsExpanded((prev) => {
      const newValue = !prev[id];
      saveExpandedState(id, newValue);
      return { ...prev, [id]: newValue };
    });
  };

  // Navigates to the selected page.
  const onRedirect = (id: string) => {
    router.push(`/documents/${id}`);
  };

  // Fetches documents and re-fetches whenever workspace items change or are deleted.
  useEffect(() => {
    const fetchPages = async () => {
      try {
        let fetchedPages: Page[] = [];
        let fetchedFolders: Folder[] = [];

        if (parentDocumentId) {
          fetchedPages = await getChildPages(parentDocumentId);
          fetchedFolders = await getChildFolders(parentDocumentId);
        } else {
          fetchedPages = await getRootPages();
          fetchedFolders = await getRootFolders();
        }

        setDocuments([
          ...fetchedFolders.map((f) => ({ ...f, type: "folder" as const })),
          ...fetchedPages.map((p) => ({ ...p, type: "page" as const })),
        ]);
      } catch (error) {
        console.error("Failed to fetch pages:", error);
      }
    };

    fetchPages();

    window.addEventListener("item-changed", fetchPages);
    window.addEventListener("item-deleted", fetchPages);

    return () => {
      window.removeEventListener("item-changed", fetchPages);
      window.removeEventListener("item-deleted", fetchPages);
    };
  }, [parentDocumentId]);

  if (documents === undefined) {
    return (
      <>
        {expandLevel === 0 ? (
          <div>
            <div
              style={{ paddingLeft }}
              className="flex h-8 items-center gap-2 py-1"
            >
              <Skeleton className="h-4 w-10 rounded-sm" />
              <Skeleton className="h-4 w-24 rounded-sm" />
            </div>

            <div
              style={{ paddingLeft }}
              className="flex h-8 items-center gap-2 py-1"
            >
              <Skeleton className="size-4 rounded-sm" />
              <Skeleton className="h-4 w-24 rounded-sm" />
            </div>
          </div>
        ) : (
          <div
            style={{ paddingLeft }}
            className="flex h-8 items-center gap-2 py-1"
          >
            <Skeleton className="size-4 rounded-sm" />
            <Skeleton className="h-4 w-24 rounded-sm" />
          </div>
        )}
      </>
    );
  }

  // Pinned items stay in their current list (root or folder) and float to its top.
  const sortedDocuments = [
    ...documents.filter((doc) => pinned[doc.id]),
    ...documents.filter((doc) => !pinned[doc.id]),
  ];

  return (
    <>
      <p
        style={{ paddingLeft }}
        className={cn(
          "hidden h-6 items-center truncate pr-3 text-sm font-medium text-muted-foreground/50",
          expandLevel === 0 && "hidden",
          expandLevel > 0 && "last:flex",
        )}
      >
        No documents inside
      </p>

      {sortedDocuments.map((doc) => (
        <div key={doc.id}>
          <SidebarItem
            id={doc.id}
            parentId={doc.parentFolder}
            label={doc.title}
            icon={
              doc.type === "folder"
                ? isExpanded[doc.id]
                  ? FolderOpen
                  : FolderIcon
                : FileText
            }
            documentIcon={doc.type === "page" ? doc.icon : undefined}
            color={doc.type === "folder" ? doc.color : undefined}
            isActive={params.documentId === doc.id}
            isExpanded={isExpanded[doc.id]}
            expandLevel={expandLevel}
            isPinned={!!pinned[doc.id]}
            onPin={() => togglePin(doc.id)}
            onClick={
              doc.type === "page"
                ? () => onRedirect(doc.id)
                : () => onExpand(doc.id)
            }
            onExpand={() => onExpand(doc.id)}
            type={doc.type}
          />

          {doc.type === "folder" && (
            <div
              id={`folder-children-${doc.id}`}
              inert={!isExpanded[doc.id]}
              className={cn(
                "overflow-hidden transition-all [interpolate-size:allow-keywords] [transition-behavior:allow-discrete]",
                isExpanded[doc.id] ? "h-auto" : "h-0",
              )}
              onTransitionEnd={(event) => {
                if (
                  event.target !== event.currentTarget ||
                  event.propertyName !== "height" ||
                  isExpanded[doc.id]
                )
                  return;

                setMountedFolders((prev) => {
                  if (!prev[doc.id]) return prev;
                  const next = { ...prev };
                  delete next[doc.id];
                  return next;
                });
              }}
            >
              {(isExpanded[doc.id] || mountedFolders[doc.id]) && (
                <DocumentsList
                  parentDocumentId={doc.id}
                  expandLevel={expandLevel + 1}
                />
              )}
            </div>
          )}
        </div>
      ))}
    </>
  );
};
