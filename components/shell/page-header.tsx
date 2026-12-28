import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { SearchTrigger } from "@/components/search/search-trigger";
import { PhoneUndo } from "@/components/shell/undo-host";

type PageHeaderProps = {
  title: string;
  /** One line. If it needs two, the page is doing too much. */
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  /** False in the home page's replica of the app (tracker-screen.tsx). */
  search?: boolean;
  /** "p" in that replica, whose page already has its one h1. */
  titleAs?: "h1" | "p";
};

/**
 * Every app page opens the same way: title, one line of context, and at most
 * one action. No eyebrow label above the title; the heading carries itself.
 *
 * Below lg, where there is no sidebar, a search button sits at the top
 * right (the tab bar has no room for one).
 */
export function PageHeader({
  title,
  description,
  action,
  className,
  search = true,
  titleAs: Title = "h1",
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "relative mb-7 flex flex-wrap items-start justify-between gap-x-6 gap-y-4",
        className,
      )}
    >
      <div className={cn(search && "pr-12 lg:pr-0")}>
        <Title className="font-display text-[32px] leading-none sm:text-[40px]">
          {title}
        </Title>
        {description && (
          <p className="mt-2.5 max-w-[56ch] text-[15px] leading-relaxed text-muted">
            {description}
          </p>
        )}
      </div>
      {/* Clear of the phone search button in the corner. */}
      {action && <div className={cn(search && "mr-12 lg:mr-0")}>{action}</div>}
      {search && <SearchTrigger variant="icon" className="absolute top-0 right-0 lg:hidden" />}
      {search && <PhoneUndo className="absolute top-0 right-12 lg:hidden" />}
    </header>
  );
}
