/**
 * Proves Row Level Security against the real Supabase project: two
 * throwaway users, every way one could reach the other's data, and the free
 * card limit. Exits non-zero on any failure, and deletes both users (and by
 * cascade every row they made) whether it passes or not.
 *
 *   npm run test:rls
 *
 * Needs SUPABASE_SECRET_KEY in .env.local, only to create and delete the two
 * test users. Every check itself runs as a signed-in user with the
 * publishable key, exactly as the browser does, so nothing here is proven
 * by the secret key's ability to bypass RLS.
 *
 * Not part of `npm test`: it talks to the network and needs a secret.
 */

import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !publishable || !secret) {
  console.error(
    "Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY in .env.local.",
  );
  process.exit(2);
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, secret, noSession);

let failures = 0;
function expect(ok, label, detail) {
  console.log(`${ok ? "pass" : "FAIL"}  ${label}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

// Signs in through a link the server generates (no email is sent), not a
// password: with CAPTCHA protection on (Turnstile, 28 November 2026),
// Supabase refuses a password sign-in that carries no CAPTCHA token.
async function makeUser(tag) {
  const email = `rls-${tag}-${randomBytes(4).toString("hex")}@creditdash.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw new Error(`create ${tag}: ${error.message}`);
  const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) throw new Error(`link ${tag}: ${link.error.message}`);
  const client = createClient(url, publishable, noSession);
  const signIn = await client.auth.verifyOtp({ type: "email", token_hash: link.data.properties.hashed_token });
  if (signIn.error) throw new Error(`sign in ${tag}: ${signIn.error.message}`);
  return { id: data.user.id, db: client };
}

const users = [];
try {
  const a = await makeUser("a");
  users.push(a);
  const b = await makeUser("b");
  users.push(b);

  // --- A writes one row in every table ------------------------------------
  const card = await a.db
    .from("user_cards")
    .insert({ user_id: a.id, card_id: "amex-gold", anniversary_month: 3 })
    .select("id")
    .single();
  expect(!card.error, "A can add a card", card.error?.message);
  const cardId = card.data?.id;

  const usage = await a.db.from("credit_usage").insert({
    user_id: a.id,
    user_card_id: cardId,
    credit_id: "gold-dining",
    period_key: "2026-10",
    amount_used: 10,
  });
  expect(!usage.error, "A can record credit usage", usage.error?.message);

  const bal = await a.db.from("point_balances").insert({ user_id: a.id, program: "amex-mr", balance: 1000 });
  expect(!bal.error, "A can save a points balance", bal.error?.message);
  const val = await a.db.from("valuations").insert({ user_id: a.id, program: "amex-mr", cents_per_point: 2 });
  expect(!val.error, "A can save a valuation", val.error?.message);

  const ownProfile = await a.db.from("profiles").select("plan").eq("user_id", a.id).single();
  expect(ownProfile.data?.plan === "free", "A has a profile, created at sign-up, on the free plan", ownProfile.error?.message);

  // --- B cannot read any of it --------------------------------------------
  for (const table of ["user_cards", "credit_usage", "point_balances", "valuations", "profiles"]) {
    const res = await b.db.from(table).select("*").eq("user_id", a.id);
    expect(!res.error && res.data.length === 0, `B reads none of A's ${table}`, res.error?.message ?? `${res.data?.length} rows`);
    // Unfiltered, too: a policy that forgot the user would show up here.
    const all = await b.db.from(table).select("user_id");
    expect(
      !all.error && all.data.every((r) => r.user_id === b.id),
      `B's unfiltered read of ${table} holds only B's rows`,
      all.error?.message ?? `${all.data?.filter((r) => r.user_id !== b.id).length} foreign rows`,
    );
  }

  // --- B cannot change A's other rows, or hand their own to A ------------
  for (const [table, change] of [
    ["point_balances", { balance: 1 }],
    ["valuations", { cents_per_point: 9 }],
    ["credit_usage", { amount_used: 0 }],
  ]) {
    const res = await b.db.from(table).update(change).eq("user_id", a.id).select();
    expect(!res.error && res.data.length === 0, `B cannot change A's ${table}`, res.error?.message ?? `${res.data?.length} rows changed`);
  }
  const bBal = await b.db.from("point_balances").insert({ user_id: b.id, program: "chase-ur", balance: 5 });
  expect(!bBal.error, "B can save their own balance", bBal.error?.message);
  const handOver = await b.db.from("point_balances").update({ user_id: a.id }).eq("user_id", b.id).select();
  expect(Boolean(handOver.error) || handOver.data.length === 0, "B cannot move their own row into A's account");
  const bProfile = await b.db.from("profiles").insert({ user_id: b.id });
  expect(Boolean(bProfile.error), "B cannot insert a profile row");

  // --- B cannot change or delete it ---------------------------------------
  const upd = await b.db.from("user_cards").update({ nickname: "mine now" }).eq("id", cardId).select();
  expect(!upd.error && upd.data.length === 0, "B cannot rename A's card", upd.error?.message ?? `${upd.data?.length} rows changed`);

  // --- Tracker preferences (migration 20261103000000) ---------------------
  const ownPrefs = await a.db
    .from("user_cards")
    .update({ anniversary_day: 21, credit_prefs: { hidden: ["gold-uber"] } })
    .eq("id", cardId)
    .select("anniversary_day, credit_prefs");
  expect(
    !ownPrefs.error && ownPrefs.data?.[0]?.anniversary_day === 21,
    "A can set their card's anniversary day and Tracker preferences",
    ownPrefs.error?.message,
  );
  const peekPrefs = await b.db.from("user_cards").update({ credit_prefs: { hidden: [] } }).eq("id", cardId).select();
  expect(!peekPrefs.error && peekPrefs.data.length === 0, "B cannot change A's Tracker preferences");
  const badDay = await a.db.from("user_cards").update({ anniversary_day: 32 }).eq("id", cardId);
  expect(Boolean(badDay.error), "An anniversary day past 31 is refused");
  const notObject = await a.db.from("user_cards").update({ credit_prefs: [1, 2] }).eq("id", cardId);
  expect(Boolean(notObject.error), "Tracker preferences must be an object");
  const huge = await a.db
    .from("user_cards")
    .update({ credit_prefs: { order: Array.from({ length: 3000 }, (_, i) => `credit-${i}-padding`) } })
    .eq("id", cardId);
  expect(Boolean(huge.error), "Oversized Tracker preferences are refused");

  const del = await b.db.from("user_cards").delete().eq("id", cardId).select();
  expect(!del.error && del.data.length === 0, "B cannot delete A's card", del.error?.message ?? `${del.data?.length} rows deleted`);

  const delUsage = await b.db.from("credit_usage").delete().eq("user_id", a.id).select();
  expect(!delUsage.error && delUsage.data.length === 0, "B cannot delete A's credit usage", delUsage.error?.message);

  // --- B cannot write into A's space --------------------------------------
  const forged = await b.db.from("user_cards").insert({ user_id: a.id, card_id: "csr", anniversary_month: 1 });
  expect(Boolean(forged.error), "B cannot add a card to A's wallet");
  // A is on Free with one card: the limit's message would tell B that.
  expect(forged.error?.hint !== "card_limit", "B's refusal does not reveal A's plan (SEC-10)", forged.error?.hint);

  const attached = await b.db.from("credit_usage").insert({
    user_id: b.id,
    user_card_id: cardId,
    credit_id: "gold-dining",
    period_key: "2026-11",
    amount_used: 5,
  });
  expect(Boolean(attached.error), "B cannot attach usage to A's card");

  // --- nobody can change their own plan -----------------------------------
  const promote = await b.db.from("profiles").update({ plan: "premium" }).eq("user_id", b.id);
  expect(Boolean(promote.error), "B cannot make themselves Premium");
  const admin_ = await b.db.from("profiles").update({ is_admin: true }).eq("user_id", b.id);
  expect(Boolean(admin_.error), "B cannot make themselves an admin");
  const rename = await b.db.from("profiles").update({ display_name: "B" }).eq("user_id", b.id).select();
  expect(!rename.error && rename.data.length === 1, "B can still change their own display name", rename.error?.message);

  const customer = await b.db.from("profiles").update({ stripe_customer_id: "cus_forged" }).eq("user_id", b.id);
  expect(Boolean(customer.error), "B cannot set their own Stripe customer id");

  // --- subscriptions: read own, write none (Phase 7) ----------------------
  // The webhook writes with the secret key; this row stands in for it.
  const subId = `sub_rls_${randomBytes(4).toString("hex")}`;
  const seeded = await admin.from("subscriptions").insert({
    stripe_subscription_id: subId,
    user_id: a.id,
    status: "active",
  });
  expect(!seeded.error, "The server can record A's subscription", seeded.error?.message);
  const ownSub = await a.db.from("subscriptions").select("status").eq("stripe_subscription_id", subId);
  expect(!ownSub.error && ownSub.data.length === 1, "A can read their own subscription", ownSub.error?.message);
  const peekSub = await b.db.from("subscriptions").select("*").eq("user_id", a.id);
  expect(!peekSub.error && peekSub.data.length === 0, "B cannot read A's subscription", peekSub.error?.message);
  const fakeSub = await b.db.from("subscriptions").insert({
    stripe_subscription_id: `sub_forged_${randomBytes(4).toString("hex")}`,
    user_id: b.id,
    status: "active",
  });
  expect(Boolean(fakeSub.error), "B cannot record a subscription for themselves");
  const editSub = await a.db.from("subscriptions").update({ status: "canceled" }).eq("stripe_subscription_id", subId).select();
  expect(Boolean(editSub.error) || editSub.data.length === 0, "A cannot change their own subscription row");

  // --- gifted Premium (migration 20261030000000) --------------------------
  const selfGift = await b.db.from("profiles").update({ premium_gift: true }).eq("user_id", b.id);
  expect(Boolean(selfGift.error), "B cannot gift themselves Premium");

  await admin.from("profiles").update({ premium_gift: true }).eq("user_id", b.id);
  const gifted = await b.db.from("profiles").select("plan").eq("user_id", b.id).single();
  expect(gifted.data?.plan === "premium", "A gift makes B Premium", gifted.data?.plan);

  // What the Stripe webhook does when a customer has no live subscription.
  await admin.from("profiles").update({ plan: "free" }).eq("user_id", b.id);
  const held = await b.db.from("profiles").select("plan").eq("user_id", b.id).single();
  expect(held.data?.plan === "premium", "A gift survives the webhook writing Free", held.data?.plan);

  await admin.from("profiles").update({ premium_gift: false }).eq("user_id", b.id);
  const withdrawn = await b.db.from("profiles").select("plan").eq("user_id", b.id).single();
  expect(withdrawn.data?.plan === "free", "Withdrawing the gift returns B to Free", withdrawn.data?.plan);

  await admin.from("profiles").update({ premium_gift: true }).eq("user_id", a.id);
  await admin.from("profiles").update({ premium_gift: false }).eq("user_id", a.id);
  const stillPaying = await a.db.from("profiles").select("plan").eq("user_id", a.id).single();
  expect(
    stillPaying.data?.plan === "premium",
    "Withdrawing a gift keeps Premium for someone still paying",
    stillPaying.data?.plan,
  );
  // A back on Free for the card limit checks below.
  await admin.from("subscriptions").delete().eq("stripe_subscription_id", subId);
  await admin.from("profiles").update({ plan: "free" }).eq("user_id", a.id);

  // --- signed out sees nothing --------------------------------------------
  const anon = createClient(url, publishable, noSession);
  for (const table of ["user_cards", "credit_usage", "point_balances", "valuations", "profiles", "subscriptions"]) {
    const anonRead = await anon.from(table).select("*");
    expect(Boolean(anonRead.error) || anonRead.data.length === 0, `A signed-out visitor reads no ${table}`);
  }
  const anonWrite = await anon.from("point_balances").insert({ user_id: a.id, program: "amex-mr", balance: 1 });
  expect(Boolean(anonWrite.error), "A signed-out visitor cannot write");

  // --- notes (migration 20261116000000): Premium to write, own rows only ---
  const freeNote = await a.db.from("notes").insert({ user_id: a.id, note_key: "general", body: "Free tries" });
  expect(Boolean(freeNote.error), "A cannot write a note on Free");
  await admin.from("profiles").update({ premium_gift: true }).eq("user_id", a.id);
  const general = await a.db.from("notes").insert({ user_id: a.id, note_key: "general", body: "Use Gold at Resy" });
  expect(!general.error, "A can write a general note on Premium", general.error?.message);
  const creditNote = await a.db
    .from("notes")
    .insert({ user_id: a.id, note_key: "amex-gold:gold-dining", user_card_id: cardId, body: "Grubhub counts" });
  expect(!creditNote.error, "A can write a note on their own card's credit", creditNote.error?.message);
  const cardless = await a.db.from("notes").insert({ user_id: a.id, note_key: "amex-gold:x", body: "no card" });
  expect(Boolean(cardless.error), "A credit note must name a card");
  const tooLong = await a.db.from("notes").insert({ user_id: a.id, note_key: "general2", body: "x".repeat(2001) });
  expect(Boolean(tooLong.error), "A note over 2,000 characters is refused");
  const peekNotes = await b.db.from("notes").select("user_id");
  expect(!peekNotes.error && peekNotes.data.every((r) => r.user_id === b.id), "B reads none of A's notes", peekNotes.error?.message);
  await admin.from("profiles").update({ premium_gift: true }).eq("user_id", b.id);
  const onACard = await b.db
    .from("notes")
    .insert({ user_id: b.id, note_key: "amex-gold:gold-dining", user_card_id: cardId, body: "on A's card" });
  expect(Boolean(onACard.error), "B cannot attach a note to A's card");
  const asA = await b.db.from("notes").insert({ user_id: a.id, note_key: "general", body: "as A" });
  expect(Boolean(asA.error), "B cannot write a note as A");
  const editA = await b.db.from("notes").update({ body: "changed" }).eq("user_id", a.id).select();
  expect(!editA.error && editA.data.length === 0, "B cannot change A's notes", editA.error?.message);
  const delA = await b.db.from("notes").delete().eq("user_id", a.id).select();
  expect(!delA.error && delA.data.length === 0, "B cannot delete A's notes", delA.error?.message);
  await admin.from("profiles").update({ premium_gift: false }).eq("user_id", b.id);
  await admin.from("profiles").update({ premium_gift: false }).eq("user_id", a.id);
  const readOnFree = await a.db.from("notes").select("note_key").eq("user_id", a.id);
  expect(!readOnFree.error && readOnFree.data.length === 2, "Back on Free, A still reads their notes", readOnFree.error?.message);
  const editOnFree = await a.db.from("notes").update({ body: "edit" }).eq("note_key", "general").select();
  expect(Boolean(editOnFree.error) || editOnFree.data.length === 0, "Back on Free, A cannot edit a note");
  const clearOnFree = await a.db.from("notes").delete().eq("note_key", "general").select();
  expect(!clearOnFree.error && clearOnFree.data.length === 1, "Back on Free, A can delete a note", clearOnFree.error?.message);
  const anonNotes = await anon.from("notes").select("*");
  expect(Boolean(anonNotes.error) || anonNotes.data.length === 0, "A signed-out visitor reads no notes");

  // --- shapes and per-user caps (migration 20261128000000) -----------------
  for (const [label, row] of [
    ["a made-up period key", { period_key: "1999-99" }],
    ["a period key with junk", { period_key: "2026-10' or 1=1" }],
    ["a credit id with capitals and spaces", { credit_id: "Gold Dining" }],
    ["an amount over $10,000", { amount_used: 50000 }],
  ]) {
    const bad = await a.db.from("credit_usage").insert({
      user_id: a.id,
      user_card_id: cardId,
      credit_id: "gold-dining",
      period_key: "2026-09",
      amount_used: 5,
      ...row,
    });
    expect(Boolean(bad.error), `Credit usage with ${label} is refused`);
  }
  for (const key of ["2026", "2026-H2", "2026-Q4", "2026-12", "a2025-11", "a2025-11:H2", "a2025-11:Q3", "a2025-11:M12"]) {
    const ok = await a.db.from("credit_usage").insert({
      user_id: a.id,
      user_card_id: cardId,
      credit_id: "gold-shape-check",
      period_key: key,
      amount_used: 1,
    });
    expect(!ok.error, `Period key ${key}, as the app writes it, is accepted`, ok.error?.message);
  }
  const badProgram = await a.db.from("valuations").insert({ user_id: a.id, program: "<script>", cents_per_point: 1 });
  expect(Boolean(badProgram.error), "A program id that is not a catalog id is refused");
  const flood = await a.db
    .from("valuations")
    .insert(Array.from({ length: 101 }, (_, i) => ({ user_id: a.id, program: `p-${i}`, cents_per_point: 1 })));
  expect(flood.error?.hint === "row_limit", "101 valuations in one go are refused by the per-user cap", flood.error?.message ?? "insert succeeded");
  const afterFlood = await a.db.from("valuations").select("program").eq("user_id", a.id);
  expect(!afterFlood.error && afterFlood.data.length === 1, "A refused bulk insert leaves nothing behind", afterFlood.error?.message);

  const noRls = await admin.rpc("tables_without_rls");
  expect(!noRls.error && noRls.data.length === 0, "Every public table has Row Level Security", noRls.error?.message ?? noRls.data?.join(", "));
  const peekRls = await b.db.rpc("tables_without_rls");
  expect(Boolean(peekRls.error), "A signed-in user cannot call the RLS listing");

  // --- the free limit holds in the database -------------------------------
  // Free holds one card (migration 20261102010000); A already has one.
  const second = await a.db.from("user_cards").insert({ user_id: a.id, card_id: "csr", anniversary_month: 1 });
  expect(second.error?.hint === "card_limit", "A cannot add a second card on the free plan", second.error?.message ?? "insert succeeded");

  // --- A still has everything B tried to touch ----------------------------
  const intact = await a.db.from("user_cards").select("nickname").eq("id", cardId).single();
  expect(intact.data && intact.data.nickname === null, "A's card is untouched after B's attempts");
} catch (e) {
  console.error(e);
  failures++;
} finally {
  for (const u of users) {
    const { error } = await admin.auth.admin.deleteUser(u.id);
    if (error) console.error(`cleanup: could not delete test user ${u.id}: ${error.message}`);
  }
  if (users.length) {
    const left = await admin.from("user_cards").select("id").in("user_id", users.map((u) => u.id));
    expect(!left.error && left.data.length === 0, "Deleting a user deletes all of their rows", left.error?.message);
  }
}

console.log(failures === 0 ? "\nAll RLS checks passed." : `\n${failures} check(s) failed.`);
// exitCode, not process.exit(): exiting while fetch sockets are still
// closing trips a libuv assertion on Windows.
process.exitCode = failures === 0 ? 0 : 1;
