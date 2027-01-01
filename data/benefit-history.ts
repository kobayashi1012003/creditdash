/**
 * What changed in CreditDash's record of each credit, newest last, keyed by
 * credit id. Data, no logic.
 *
 * This is the history of our entry, not a claim about when an issuer changed
 * its terms: an entry can be a real change at the issuer or a correction we
 * made on checking. Written from the git history of data/cards.seed.ts; the
 * start of the log is 28 October 2026, when every card was first checked
 * against its issuer (owner, 6 November 2026).
 *
 * Add an entry whenever a credit's amount, period, name, conditions or end
 * date changes. A credit whose period or amount changes meaningfully gets a
 * new id (CLAUDE.md, "Card data"), so its entry here starts with what it
 * replaced.
 */

export type BenefitChange = {
  /** ISO date the record changed. */
  date: string;
  /** Plain words, no dashes. */
  change: string;
  /**
   * On entries made by applying a proposal (lib/proposal-actions.ts): the
   * values before and after, when the issuer's change took effect, and where
   * it was reported. A record for us; screens show `change`.
   */
  from?: string | number | null;
  to?: string | number | null;
  effectiveDate?: string;
  sources?: { outlet: string; url: string }[];
};

const AMEX_ADDED = "Added from American Express's benefit terms.";
const CHECKED_ADDED = "Added when the card was checked against its issuer.";

/** The same change on both cards that carry the ChatGPT Business credit. */
const CHATGPT_TWO_SEATS: BenefitChange = {
  date: "2027-01-01",
  change: "Now needs two or more ChatGPT Business seats in one transaction. A single seat no longer counts for new enrollments.",
  from: "ChatGPT Business bought direct from OpenAI in the US",
  to: "ChatGPT Business bought direct from OpenAI in the US, two seats or more in one transaction. In force for new enrollments since December 22, 2026; some reports give existing enrollees until February 2027",
  effectiveDate: "2026-12-22",
  sources: [
    { outlet: "Upgraded Points", url: "https://upgradedpoints.com/news/amex-updates-chatgpt-business-credit/" },
    { outlet: "InsideFlyer", url: "https://www.insideflyer.com/posts/amex-restores-a-two-seat-requirement-for-chatgpt-credit/" },
    { outlet: "Danny the Deal Guru", url: "https://dannydealguru.com/amex-chatgpt-credit-two-seat-requirement/" },
  ],
};

export const BENEFIT_HISTORY: Record<string, BenefitChange[]> = {
  // --- The Platinum Card ----------------------------------------------------
  "plat-hotel": [
    { date: "2026-10-28", change: "Now includes The Hotel Collection as well as Fine Hotels and Resorts." },
    { date: "2026-11-02", change: "Renamed the Lodging credit, as Amex's terms now call it." },
    { date: "2026-11-11", change: "Now includes Airbnb Luxe bookings. Hotel Collection and Airbnb Luxe stays need two nights or more." },
    { date: "2026-11-29", change: "Each booking type listed with its own condition." },
  ],
  "plat-digital": [
    { date: "2026-10-28", change: "Raised from $20 to $25 a month." },
    { date: "2026-11-01", change: "Marked as needing enrollment." },
    { date: "2026-11-29", change: "Now lists every service it covers, with Peacock, The New York Times and The Wall Street Journal's own conditions. YouTube TV, Premium and Music added." },
  ],
  "plat-resy": [
    { date: "2026-11-01", change: "Marked as needing enrollment." },
    { date: "2026-11-29", change: "Tock prepaid reservations and deposits added, from September 15, 2026." },
  ],
  "plat-airline": [{ date: "2026-11-01", change: "Marked as needing enrollment." }],
  "plat-uber": [{ date: "2026-11-01", change: "December's extra $20 moved to its own credit." }],
  "plat-uber-december": [{ date: "2026-11-01", change: AMEX_ADDED }],
  "plat-uber-one": [{ date: "2026-10-28", change: CHECKED_ADDED }],
  "plat-clear": [{ date: "2026-10-28", change: CHECKED_ADDED }],
  "plat-lululemon": [
    { date: "2026-10-28", change: CHECKED_ADDED },
    { date: "2026-11-01", change: "Marked as needing enrollment." },
  ],
  "plat-walmart": [{ date: "2026-10-28", change: CHECKED_ADDED }],
  "plat-equinox": [
    { date: "2026-10-28", change: CHECKED_ADDED },
    { date: "2026-11-01", change: "Marked as needing enrollment." },
  ],
  "plat-oura": [
    { date: "2026-10-28", change: CHECKED_ADDED },
    { date: "2026-11-01", change: "Marked as needing enrollment. Ring hardware from ouraring.com only." },
  ],
  "plat-airbnb": [{ date: "2026-11-01", change: AMEX_ADDED }],

  // --- Amex Gold ------------------------------------------------------------
  "gold-dining": [
    { date: "2026-11-01", change: "Marked as needing enrollment." },
    { date: "2026-11-29", change: "Now says US locations only and not gift cards." },
  ],
  "gold-resy-50": [
    { date: "2026-10-28", change: "Replaced the earlier Resy entry: $50 twice a year, enrollment needed." },
    { date: "2026-11-07", change: "Only restaurants marked eligible on Resy count, since August 1, 2026." },
  ],
  "gold-dunkin": [{ date: "2026-10-28", change: CHECKED_ADDED }],

  // --- Sapphire Reserve -----------------------------------------------------
  "csr-edit-500": [
    { date: "2026-10-28", change: "Added as $500 a year for stays booked through The Edit." },
    { date: "2026-11-02", change: "Changed to $250 twice a year, January to June and July to December." },
    {
      date: "2026-11-07",
      change: "Corrected to one $500 pool a calendar year, up to $250 a stay, as Chase's page states.",
    },
  ],
  "csr-edit-stay-1": [
    {
      date: "2026-11-30",
      change: "The $500 Edit credit is now two $250 stays, since Chase pays at most $250 a stay. What you ticked on it moves across: the first $250 to the first stay, the rest to the second.",
    },
  ],
  "csr-edit-stay-2": [
    {
      date: "2026-11-30",
      change: "The $500 Edit credit is now two $250 stays, since Chase pays at most $250 a stay. What you ticked on it moves across: the first $250 to the first stay, the rest to the second.",
    },
  ],
  "csrb-edit-stay-1": [
    {
      date: "2026-11-30",
      change: "The $500 Edit credit is now two $250 stays, since Chase pays at most $250 a stay. What you ticked on it moves across: the first $250 to the first stay, the rest to the second.",
    },
  ],
  "csrb-edit-stay-2": [
    {
      date: "2026-11-30",
      change: "The $500 Edit credit is now two $250 stays, since Chase pays at most $250 a stay. What you ticked on it moves across: the first $250 to the first stay, the rest to the second.",
    },
  ],
  "csr-select-hotels": [
    { date: "2026-11-02", change: CHECKED_ADDED },
    { date: "2026-11-29", change: "Names the seven participating brands." },
  ],
  "csr-stubhub": [
    { date: "2026-10-28", change: CHECKED_ADDED },
    { date: "2026-11-02", change: "Marked limited: ends December 31, 2027. Needs activating." },
    { date: "2026-11-29", change: "UK events on stubhub.co.uk do not count." },
  ],
  "csr-doordash": [
    { date: "2026-10-28", change: CHECKED_ADDED },
    { date: "2026-11-02", change: "Marked limited: ends December 31, 2029. Needs DashPass, free with the card." },
  ],
  "csr-lyft": [
    { date: "2026-10-28", change: CHECKED_ADDED },
    { date: "2026-11-02", change: "Marked limited: ends September 30, 2027." },
  ],
  "csr-peloton": [
    { date: "2026-10-28", change: CHECKED_ADDED },
    { date: "2026-11-02", change: "Marked limited: ends December 31, 2027. Needs activating." },
    { date: "2026-11-29", change: "Names the eligible memberships; bought through Peloton's Chase page." },
  ],

  // --- Sapphire Preferred ---------------------------------------------------
  "csp-hotel": [{ date: "2026-10-28", change: "Raised from $50 to $100 a year, Chase Travel hotels only." }],
  "csp-doordash": [{ date: "2026-10-28", change: CHECKED_ADDED }],

  // --- Bilt -----------------------------------------------------------------
  "bilt-obsidian-hotel": [{ date: "2026-10-28", change: CHECKED_ADDED }],
  "bilt-palladium-hotel": [{ date: "2026-10-28", change: CHECKED_ADDED }],
  "bilt-palladium-cash": [
    { date: "2026-10-28", change: CHECKED_ADDED },
    { date: "2026-11-07", change: "Noted that Bilt Cash expires 12 months after it is earned." },
  ],

  // --- Hilton and United ----------------------------------------------------
  "hilton-resort": [
    { date: "2026-10-28", change: "Renamed the Hilton credit: purchases made directly with a Hilton property." },
  ],
  "aspire-resort": [{ date: "2026-11-01", change: AMEX_ADDED }],
  "aspire-flight": [{ date: "2026-11-01", change: AMEX_ADDED }],
  "aspire-clear": [{ date: "2026-11-01", change: AMEX_ADDED }],
  "brilliant-dining": [{ date: "2026-11-01", change: AMEX_ADDED }],
  "united-tb-10k": [
    { date: "2026-10-28", change: "Replaced the earlier travel credit: $100 a year, paid once $10,000 is spent." },
  ],
  "united-hotels": [{ date: "2026-10-28", change: CHECKED_ADDED }],
  "united-rideshare": [{ date: "2026-10-28", change: CHECKED_ADDED }],
  "united-instacart": [
    { date: "2026-10-28", change: CHECKED_ADDED },
    { date: "2026-11-05", change: "One order of $10 or more a month, while Instacart+ is active. Marked limited: ends December 31, 2027." },
  ],
  "united-avis": [{ date: "2026-10-28", change: CHECKED_ADDED }],
  "united-jsx": [{ date: "2026-10-28", change: CHECKED_ADDED }],

  // --- Delta ----------------------------------------------------------------
  "reserve-resy": [
    { date: "2026-11-01", change: AMEX_ADDED },
    { date: "2026-11-29", change: "Tock prepaid reservations and deposits added, from September 15, 2026." },
  ],
  "reserve-rideshare": [
    { date: "2026-11-01", change: AMEX_ADDED },
    { date: "2026-11-29", change: "Names Uber, Lyft, Curb and Alto." },
  ],
  "reserve-stays": [{ date: "2026-11-01", change: AMEX_ADDED }],
  "dplat-resy": [
    { date: "2026-11-01", change: AMEX_ADDED },
    { date: "2026-11-29", change: "Tock prepaid reservations and deposits added, from September 15, 2026." },
  ],
  "dplat-rideshare": [
    { date: "2026-11-01", change: AMEX_ADDED },
    { date: "2026-11-29", change: "Names Uber, Lyft, Curb and Alto." },
  ],
  "dplat-stays": [{ date: "2026-11-01", change: AMEX_ADDED }],
  "dgold-rideshare": [
    { date: "2026-11-01", change: AMEX_ADDED },
    { date: "2026-11-29", change: "Names Uber, Lyft, Curb and Alto. Can be enrolled only once the card is 12 months old." },
  ],
  "dgold-stays": [{ date: "2026-11-01", change: AMEX_ADDED }],
  "dgold-flight": [{ date: "2026-11-01", change: AMEX_ADDED }],

  // --- Blue Cash Preferred ---------------------------------------------------
  "bcp-disney": [{ date: "2026-11-11", change: AMEX_ADDED }],

  // --- Amex Business Gold and Business Platinum ------------------------------
  "bizgold-chatgpt": [CHATGPT_TWO_SEATS],
  "bizplat-chatgpt": [CHATGPT_TWO_SEATS],

  // --- Premium Rewards --------------------------------------------------------
  "bpr-airline": [{ date: "2026-11-28", change: CHECKED_ADDED }],
};

/**
 * Changes to a card as a whole, keyed by card id: its fee, earn rates, a
 * credit or perk removed (whose own history no longer shows), or anything
 * else a cardholder would want to hear about. Same shape as the credit
 * history above. Every dated entry here or above, for a card in someone's
 * wallet, puts a dot on that card until they open it (lib/card-changes.ts).
 */
export const CARD_HISTORY: Record<string, BenefitChange[]> = {
  csr: [{ date: "2027-01-01", change: "The $250 select hotel brands credit ended on December 31, 2026." }],
  "csr-business": [
    {
      date: "2027-01-01",
      change: "The Edit credit rose from $500 to $1,000 a year, so a third and fourth $250 stay were added.",
      from: 500,
      to: 1000,
      effectiveDate: "2027-01-01",
    },
  ],
  "discover-it": [
    {
      date: "2027-01-01",
      change: "January to March 2027 earns 5% at grocery stores (not Walmart or Target), home improvement stores and department stores, once activated.",
      from: null,
      to: "January to March 2027, 5%: grocery stores (not Walmart or Target), home improvement stores and department stores",
      effectiveDate: "2027-01-01",
      sources: [
        { outlet: "Doctor of Credit", url: "https://www.doctorofcredit.com/discover-q1-2027-5-categories-grocery-stores-home-improvement-department-stores/" },
        { outlet: "The Points Guy", url: "https://thepointsguy.com/credit-cards/activate-discover-cash-back-quarterly-categories" },
        { outlet: "AwardWallet", url: "https://awardwallet.com/news/cash-back/discover-cashback-calendar/" },
      ],
    },
    {
      date: "2027-01-01",
      change: "Now says to activate before you shop, since earlier purchases do not earn the 5%.",
      from: null,
      to: "Activate before you shop: purchases made before activating do not earn the 5%",
      sources: [
        { outlet: "The Points Guy", url: "https://thepointsguy.com/credit-cards/activate-discover-cash-back-quarterly-categories" },
        { outlet: "AwardWallet", url: "https://awardwallet.com/news/cash-back/discover-cashback-calendar/" },
      ],
    },
  ],
  "chase-freedom-flex": [
    {
      date: "2027-01-01",
      change: "January to March 2027 earns 5x at grocery stores (not Walmart or Target) and on top streaming services, once activated by March 14.",
      from: null,
      to: "January to March 2027, 5x: grocery stores (not Walmart or Target) and top streaming services",
      effectiveDate: "2027-01-01",
      sources: [
        { outlet: "Thrifty Traveler", url: "https://thriftytraveler.com/news/credit-card/chase-freedom-categories/" },
        { outlet: "Upgraded Points", url: "https://upgradedpoints.com/news/chase-freedom-5x-categories/" },
        { outlet: "Yahoo Finance", url: "https://finance.yahoo.com/personal-finance/credit-cards/article/chase-freedom-categories-210916213.html" },
        { outlet: "One Mile at a Time", url: "https://onemileatatime.com/reviews/credit-cards/chase/chase-freedom-flex-bonus-categories/" },
      ],
    },
  ],
};
