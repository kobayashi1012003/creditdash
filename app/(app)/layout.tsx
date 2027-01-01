import { Sidebar } from "@/components/shell/sidebar";
import { TabBar } from "@/components/shell/tab-bar";
import { SkipLink } from "@/components/shell/skip-link";
import { StorageNotice } from "@/components/shell/storage-notice";
import { DemoBanner } from "@/components/shell/demo-banner";
import { AutoFillRunner } from "@/components/shell/autofill-runner";
import { UpgradeRunner } from "@/components/shell/upgrade-runner";
import { SearchHost } from "@/components/search/search-host";
import { UndoHost } from "@/components/shell/undo-host";
import { CarryOverRunner } from "@/components/shell/carryover-runner";
import { NewYearNote } from "@/components/shell/new-year-note";

/*
 * No robots rule here: signed out, these pages are the public demo, which
 * search should find (SEO, 12 November 2026). Settings and /admin set
 * noindex themselves.
 */

/**
 * The signed-in shell. Sidebar on desktop, tab bar on mobile, with the
 * content column capped at 1200px as the plan specifies.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-full flex-col lg:pl-[232px]">
      <SkipLink />
      <Sidebar />
      <DemoBanner />
      {/* Phones have no sidebar: the New Year line sits in the padding above
          the page title. No height of its own, so nothing moves. */}
      <div className="relative mx-auto h-0 w-full max-w-[1200px] lg:hidden">
        <NewYearNote className="top-1 left-4 sm:left-6" />
      </div>
      {/* Bottom padding clears the mobile tab bar. tabIndex lets the skip
          link move focus here, not just scroll. */}
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1200px] flex-1 px-4 pt-6 pb-24 outline-none sm:px-6 lg:px-10 lg:pt-10 lg:pb-16"
      >
        <StorageNotice />
        {children}
      </main>
      <TabBar />
      <CarryOverRunner />
      <AutoFillRunner />
      <UpgradeRunner />
      <SearchHost />
      <UndoHost />
    </div>
  );
}
