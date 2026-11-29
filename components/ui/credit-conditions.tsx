import { CurrencyDollarIcon, HourglassMediumIcon, UserCirclePlusIcon } from "@phosphor-icons/react";
import { Tip } from "@/components/ui/tooltip";
import type { CardCredit } from "@/data/types";
import { usd } from "@/lib/format";
import { cn } from "@/lib/cn";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2027-09-30" reads "Sep 2027". */
function monthYear(iso: string): string {
  const [y, m] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/**
 * The conditions that most often cost someone a credit, as small tags
 * beside its name: a limited-time credit that will not renew, enrolling
 * before the purchase, and spend that unlocks it. Renders nothing for a
 * credit with none.
 *
 * The limited tag is drawn in ink, not muted, because mistaking a promotion
 * for a permanent benefit changes what the card is worth.
 */
export function CreditConditions({
  credit,
  className,
  compact = false,
}: {
  credit: Pick<CardCredit, "enroll" | "spendToUnlock" | "endsOn">;
  className?: string;
  /**
   * Icons with a tooltip instead of worded tags (the Tracker's rows, owner,
   * 28 November 2026). The limited tag keeps its words: a promotion taken
   * for a lasting benefit changes what the card is worth.
   */
  compact?: boolean;
}) {
  if (!credit.enroll && !credit.spendToUnlock && !credit.endsOn) return null;
  if (compact) {
    return (
      <span className={cn("inline-flex items-center gap-1 align-middle", className)}>
        {credit.endsOn && (
          <span className="inline-flex items-center gap-1 rounded-control border border-ink px-1.5 py-px text-[11.5px] leading-snug font-medium text-ink">
            <HourglassMediumIcon size={11} weight="bold" aria-hidden />
            Ends {monthYear(credit.endsOn)}
          </span>
        )}
        {credit.enroll && (
          <IconTag label="Enroll first. The credit only applies after you enroll with the issuer.">
            <UserCirclePlusIcon size={15} />
          </IconTag>
        )}
        {credit.spendToUnlock ? (
          <IconTag label={`Unlocked after ${usd(credit.spendToUnlock)} of spend in a year.`}>
            <CurrencyDollarIcon size={15} />
          </IconTag>
        ) : null}
      </span>
    );
  }
  return (
    <span className={cn("inline-flex flex-wrap gap-1 align-middle", className)}>
      {credit.endsOn && (
        <span
          title="A limited-time credit. It ends on this date and does not renew."
          className="inline-flex items-center gap-1 rounded-control border border-ink px-1.5 py-px text-[11.5px] leading-snug font-medium text-ink"
        >
          <HourglassMediumIcon size={11} weight="bold" aria-hidden />
          Limited, ends {monthYear(credit.endsOn)}
        </span>
      )}
      {credit.enroll && <Tag>Enroll first</Tag>}
      {credit.spendToUnlock ? (
        <Tag>After {usd(credit.spendToUnlock)} spend in a year</Tag>
      ) : null}
    </span>
  );
}

function IconTag({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Tip label={label}>
      <button
        type="button"
        aria-label={label}
        className="grid size-6 place-items-center rounded-control text-muted transition-colors duration-[var(--cd-dur-hover)] ease-out hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
      >
        {children}
      </button>
    </Tip>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-control border border-line px-1.5 py-px text-[11.5px] leading-snug text-muted">
      {children}
    </span>
  );
}
