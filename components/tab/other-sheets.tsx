"use client";

import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowRight,
  Check,
  Copy,
  HandCoins,
  ImagePlus,
  PiggyBank,
  UserPlus,
  Wallet,
  X,
  ZoomIn,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getErrorMessage } from "@/lib/errors";
import type { Settlement } from "@/lib/algorithm";
import { formatPeso, parseAmount } from "@/lib/money";
import {
  FUND_MIGRATION_HINT,
  isContribution,
  isMissingColumn,
  recordPayment,
  type FundSummary,
  type TabMember,
  type TabPayment,
} from "@/lib/tab-data";
import { compressQrImage, deleteQrFromStorage, makeQrFileName } from "@/lib/storage-utils";
import { cn } from "@/lib/cn";
import { AmountInput, Avatar, Button, Field, MemberPicker, Segmented, TextInput } from "@/components/ui/controls";
import { Sheet } from "@/components/ui/sheet";
import { useFeedback } from "@/components/ui/feedback";

type NameOf = (id: string) => string;

/* ------------------------------------------------------------------ QR zoom */

function QrImage({ url, name }: { url: string; name: string }) {
  const [zoomed, setZoomed] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setZoomed(true)}
        className="group relative mx-auto block size-44 overflow-hidden rounded-2xl bg-white p-2 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.35)] ring-1 ring-black/5"
        aria-label={`Enlarge ${name}'s QR code`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- user-uploaded QR image from storage */}
        <img src={url} alt={`${name}'s payment QR code`} className="size-full object-contain" />
        <span className="absolute bottom-2 right-2 flex size-7 items-center justify-center rounded-full bg-black/60 text-white opacity-80 transition group-hover:opacity-100">
          <ZoomIn className="size-3.5" />
        </span>
      </button>
      {zoomed && (
        <div
          role="dialog"
          aria-label={`${name}'s QR code`}
          onClick={() => setZoomed(false)}
          className="fixed inset-0 z-[60] flex cursor-zoom-out items-center justify-center bg-black/85 p-6 backdrop-blur-md animate-fade-in"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- user-uploaded QR image from storage */}
          <img src={url} alt="" className="max-h-full w-full max-w-sm rounded-3xl bg-white object-contain p-4" />
          <span className="absolute top-[max(1.25rem,env(safe-area-inset-top))] right-5 flex size-10 items-center justify-center rounded-full bg-white/15 text-white">
            <X className="size-5" />
          </span>
        </div>
      )}
    </>
  );
}

/* --------------------------------------------------------------- Settle up */

export function SettleSheet({
  tabId,
  settlement,
  members,
  meId,
  onClose,
  onSaved,
}: {
  tabId: string;
  settlement: Settlement;
  members: TabMember[];
  meId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useFeedback();
  const debtor = members.find((m) => m.id === settlement.debtorId);
  const creditor = members.find((m) => m.id === settlement.creditorId);
  const [amountText, setAmountText] = useState(settlement.amount.toFixed(2));
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const amount = parseAmount(amountText);
  const valid = Number.isFinite(amount) && amount > 0;
  const over = valid && amount > settlement.amount + 0.009;
  const partial = valid && !over && amount < settlement.amount - 0.009;
  const youPay = settlement.debtorId === meId;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("Couldn't copy. Long-press the number to copy it.", "error");
    }
  };

  const save = async () => {
    if (!valid || over || saving) return;
    setSaving(true);
    try {
      await recordPayment({
        tab_id: tabId,
        payer_id: settlement.debtorId,
        receiver_id: settlement.creditorId,
        amount,
        kind: "settlement",
      });
      toast(partial ? `${formatPeso(amount)} recorded` : "Marked as paid");
      onSaved();
      onClose();
    } catch (err) {
      toast(getErrorMessage(err, "Couldn't record the payment"), "error");
      setSaving(false);
    }
  };

  if (!debtor || !creditor) return null;

  return (
    <Sheet
      open
      onClose={onClose}
      title={youPay ? `Pay ${creditor.name}` : `${debtor.name} pays ${creditor.name}`}
      footer={
        <Button size="lg" block onClick={save} loading={saving} disabled={!valid || over}>
          Mark {valid && !over ? formatPeso(amount) : ""} as paid
        </Button>
      }
    >
      <div className="flex items-center justify-center gap-3 py-2">
        <div className="flex flex-col items-center gap-1.5">
          <Avatar name={debtor.name} seed={debtor.id} size="lg" className="ring-0" />
          <span className="max-w-[6rem] truncate text-[12px] text-ink-muted">{debtor.name}</span>
        </div>
        <ArrowRight className="mb-5 size-5 text-ink-faint" />
        <div className="flex flex-col items-center gap-1.5">
          <Avatar name={creditor.name} seed={creditor.id} size="lg" className="ring-0" />
          <span className="max-w-[6rem] truncate text-[12px] text-ink-muted">{creditor.name}</span>
        </div>
      </div>

      <div className="mt-3">
        <Field
          label="Amount paid"
          error={over ? `That's more than the ${formatPeso(settlement.amount)} owed.` : null}
          hint={
            partial
              ? `Partial payment. ${formatPeso(settlement.amount - amount)} will still be owed.`
              : `Full amount owed: ${formatPeso(settlement.amount)}`
          }
        >
          {(id) => (
            <AmountInput
              id={id}
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              className="h-14 text-center text-[22px] font-semibold"
            />
          )}
        </Field>
      </div>

      <div className="mt-5 space-y-3">
        <p className="text-[13px] font-medium text-ink-muted">Send to {creditor.name}</p>
        {creditor.account_number ? (
          <div className="field flex items-center gap-3 rounded-2xl p-3.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-500/12 text-brand-600 dark:text-brand-200">
              <Wallet className="size-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] text-ink-muted">{creditor.payment_method || "Account"}</span>
              <span className="block select-all truncate text-[16px] font-semibold tabular-nums tracking-wide text-ink">
                {creditor.account_number}
              </span>
            </span>
            <Button variant="secondary" size="sm" onClick={() => copy(creditor.account_number!)}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        ) : null}
        {creditor.qr_image_url ? <QrImage url={creditor.qr_image_url} name={creditor.name} /> : null}
        {!creditor.account_number && !creditor.qr_image_url && (
          <p className="rounded-2xl bg-amber-500/10 px-4 py-3 text-[13px] leading-relaxed text-amber-800 dark:text-amber-200">
            {creditor.name} hasn&apos;t added payment details yet. Ask for their GCash or Maya number, or have them add it
            under Payment details.
          </p>
        )}
      </div>
    </Sheet>
  );
}

/* --------------------------------------------------------- Payment details */

export function PaymentDetailSheet({
  payment,
  holderId,
  nameOf,
  onClose,
  onDeleted,
}: {
  payment: TabPayment;
  holderId: string | null;
  nameOf: NameOf;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { confirm, toast } = useFeedback();
  const [deleting, setDeleting] = useState(false);
  const contribution = isContribution(payment, holderId);
  const when = new Date(payment.created_at).toLocaleString("en-PH", {
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  const undo = async () => {
    const ok = await confirm({
      title: contribution ? "Remove this contribution?" : "Undo this payment?",
      message: contribution
        ? "It will no longer count toward the fund."
        : `${nameOf(payment.payer_id)} will owe ${formatPeso(payment.amount)} again.`,
      confirmLabel: contribution ? "Remove" : "Undo payment",
      destructive: true,
    });
    if (!ok) return;
    setDeleting(true);
    const { error } = await supabase.from("payments").delete().eq("id", payment.id);
    if (error) {
      toast(getErrorMessage(error, "Couldn't undo it"), "error");
      setDeleting(false);
      return;
    }
    toast(contribution ? "Contribution removed" : "Payment undone");
    onDeleted();
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      title={contribution ? "Fund contribution" : "Payment"}
      description={when}
      footer={
        <Button variant="secondary" block onClick={undo} loading={deleting} className="text-debit dark:text-debit-soft">
          {contribution ? "Remove contribution" : "Undo payment"}
        </Button>
      }
    >
      <div className="flex items-center justify-center gap-3 py-3">
        <Avatar name={nameOf(payment.payer_id)} seed={payment.payer_id} size="lg" className="ring-0" />
        <ArrowRight className="size-5 text-ink-faint" />
        <Avatar name={nameOf(payment.receiver_id)} seed={payment.receiver_id} size="lg" className="ring-0" />
      </div>
      <p className="text-center text-[14px] text-ink-muted">
        {contribution
          ? payment.payer_id === payment.receiver_id
            ? `${nameOf(payment.payer_id)} added their own money to the fund`
            : `${nameOf(payment.payer_id)} gave ${nameOf(payment.receiver_id)} money for the fund`
          : `${nameOf(payment.payer_id)} paid ${nameOf(payment.receiver_id)}`}
      </p>
      <p className="mt-1 text-center text-[30px] font-semibold tracking-[-0.035em] tabular-nums text-ink">
        {formatPeso(payment.amount)}
      </p>
    </Sheet>
  );
}

/* --------------------------------------------------------------- Group fund */

export function FundSheet({
  tabId,
  members,
  holder,
  fund,
  view,
  meId,
  onClose,
  onSaved,
}: {
  tabId: string;
  members: TabMember[];
  holder: TabMember | null;
  fund: FundSummary;
  view: "setup" | "contribute" | "manage";
  meId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast, confirm } = useFeedback();
  const [mode, setMode] = useState(view);
  const [holderId, setHolderId] = useState(holder?.id ?? meId ?? members[0]?.id ?? "");
  const [contributorId, setContributorId] = useState(meId ?? members.find((m) => m.id !== holder?.id)?.id ?? "");
  const [amountText, setAmountText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const setHolder = async (id: string | null) => {
    setSaving(true);
    setError(null);
    const { error: updateError } = await supabase.from("tabs").update({ fund_holder_id: id }).eq("id", tabId);
    setSaving(false);
    if (updateError) {
      setError(isMissingColumn(updateError) ? FUND_MIGRATION_HINT : getErrorMessage(updateError, "Couldn't save."));
      return false;
    }
    onSaved();
    return true;
  };

  const saveHolder = async () => {
    if (!holderId) return;
    if (await setHolder(holderId)) {
      toast(holder ? "Fund holder changed" : "Group fund set up");
      if (holder) onClose();
      else setMode("contribute");
    }
  };

  const stopFund = async () => {
    const ok = await confirm({
      title: "Turn off the group fund?",
      message:
        "Contributions and spending stay in Activity and in everyone's balances. Only the fund summary goes away.",
      confirmLabel: "Turn off",
      destructive: true,
    });
    if (ok && (await setHolder(null))) {
      toast("Group fund turned off");
      onClose();
    }
  };

  const contribute = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseAmount(amountText);
    const receiver = holder?.id ?? holderId;
    if (!(amount > 0)) return setError("Enter an amount above zero.");
    if (!contributorId || !receiver) return;
    setSaving(true);
    setError(null);
    try {
      await recordPayment({ tab_id: tabId, payer_id: contributorId, receiver_id: receiver, amount, kind: "contribution" });
      toast(`${formatPeso(amount)} added to the fund`);
      onSaved();
      setAmountText("");
      onClose();
    } catch (err) {
      setError(isMissingColumn(err) ? FUND_MIGRATION_HINT : getErrorMessage(err, "Couldn't save the contribution."));
      setSaving(false);
    }
  };

  if (mode === "contribute" && (holder || holderId)) {
    const holderName = holder?.name ?? members.find((m) => m.id === holderId)?.name ?? "";
    return (
      <Sheet
        open
        onClose={onClose}
        title="Add ambag"
        description={`Money handed to ${holderName} for the group to spend.`}
        footer={
          <Button type="submit" form="fund-form" size="lg" block loading={saving}>
            Add to fund
          </Button>
        }
      >
        <form id="fund-form" onSubmit={contribute} className="space-y-5" noValidate>
          <Field label="Amount">
            {(id) => (
              <AmountInput
                id={id}
                data-autofocus
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                className="h-14 text-[22px] font-semibold"
              />
            )}
          </Field>
          <div className="space-y-2">
            <p className="text-[13px] font-medium text-ink-muted">From</p>
            <MemberPicker members={members} selected={[contributorId]} onToggle={setContributorId} />
            {contributorId === (holder?.id ?? holderId) && (
              <p className="text-[12px] text-ink-faint">{holderName} is the holder, so this counts as their own share.</p>
            )}
          </div>
          {error && (
            <p role="alert" className="text-[14px] text-debit dark:text-debit-soft">
              {error}
            </p>
          )}
        </form>
      </Sheet>
    );
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={holder ? "Manage group fund" : "Set up a group fund"}
      description={
        holder
          ? `${formatPeso(fund.balance)} is left in the fund.`
          : "Everyone chips in upfront to one person, who pays for things from that pot. Leftover money comes back through Settle up."
      }
      footer={
        <div className="space-y-2">
          <Button size="lg" block onClick={saveHolder} loading={saving} disabled={holder?.id === holderId}>
            {holder ? "Change holder" : "Continue"}
          </Button>
          {holder && (
            <Button variant="ghost" block onClick={stopFund} className="text-debit dark:text-debit-soft">
              Turn off group fund
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-2">
        <p className="text-[13px] font-medium text-ink-muted">Who holds the money?</p>
        <MemberPicker members={members} selected={[holderId]} onToggle={setHolderId} />
      </div>
      {error && (
        <p role="alert" className="mt-4 text-[14px] text-debit dark:text-debit-soft">
          {error}
        </p>
      )}
    </Sheet>
  );
}

/* ----------------------------------------------------------------- Members */

export function MembersSheet({
  tabId,
  members,
  balances,
  meId,
  isInvolved,
  onClose,
  onSaved,
}: {
  tabId: string;
  members: TabMember[];
  balances: Record<string, number>;
  meId: string | null;
  isInvolved: (id: string) => boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast, confirm } = useFeedback();
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean || adding) return;
    if (members.some((m) => m.name.toLowerCase() === clean.toLowerCase())) {
      return setError(`${clean} is already in this tab.`);
    }
    setAdding(true);
    setError(null);
    const { error: insertError } = await supabase.from("tab_members").insert([{ tab_id: tabId, name: clean }]);
    setAdding(false);
    if (insertError) return setError(getErrorMessage(insertError, "Couldn't add them."));
    setName("");
    toast(`${clean} added`);
    onSaved();
  };

  const remove = async (member: TabMember) => {
    const ok = await confirm({
      title: `Remove ${member.name}?`,
      confirmLabel: "Remove",
      destructive: true,
    });
    if (!ok) return;
    if (member.qr_image_url) await deleteQrFromStorage(member.qr_image_url);
    const { error: deleteError } = await supabase.from("tab_members").delete().eq("id", member.id);
    if (deleteError) return toast(getErrorMessage(deleteError, "Couldn't remove them"), "error");
    toast(`${member.name} removed`);
    onSaved();
  };

  return (
    <Sheet open onClose={onClose} title="People" description="Anyone with the link can open this tab.">
      <form onSubmit={add} className="flex gap-2" noValidate>
        <TextInput
          aria-label="Name"
          placeholder="Add a person"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          className="flex-1"
        />
        <Button type="submit" loading={adding} disabled={!name.trim()} className="h-12">
          <UserPlus className="size-4" /> Add
        </Button>
      </form>
      {error && <p className="mt-2 text-[13px] text-debit dark:text-debit-soft">{error}</p>}

      <ul className="mt-4 divide-y divide-[var(--hairline)]">
        {members.map((m) => {
          const balance = balances[m.id] ?? 0;
          const involved = isInvolved(m.id);
          return (
            <li key={m.id} className="flex items-center gap-3 py-3">
              <Avatar name={m.name} seed={m.id} size="md" className="ring-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium text-ink">
                  {m.name}
                  {m.id === meId && <span className="font-normal text-ink-faint"> (you)</span>}
                </span>
                <span
                  className={cn(
                    "block text-[13px] tabular-nums",
                    Math.abs(balance) < 0.01
                      ? "text-ink-faint"
                      : balance > 0
                        ? "text-credit dark:text-credit-soft"
                        : "text-debit dark:text-debit-soft"
                  )}
                >
                  {Math.abs(balance) < 0.01
                    ? "Settled"
                    : balance > 0
                      ? `Is owed ${formatPeso(balance)}`
                      : `Owes ${formatPeso(-balance)}`}
                </span>
              </span>
              {involved ? (
                <span className="text-[12px] text-ink-faint">Has activity</span>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => remove(m)}
                  disabled={members.length <= 2}
                  className="text-debit dark:text-debit-soft"
                >
                  Remove
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[12px] leading-relaxed text-ink-faint">
        People who appear in an expense, income or payment can&apos;t be removed, because everyone else&apos;s balances
        depend on those records. A tab needs at least two people.
      </p>
    </Sheet>
  );
}

/* ---------------------------------------------------- Your payment details */

const METHODS = ["GCash", "Maya", "Bank", "QR Ph"] as const;

export function ProfileSheet({
  member,
  onClose,
  onSaved,
}: {
  member: TabMember;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useFeedback();
  const known = METHODS.find((m) => m === member.payment_method || (m === "Bank" && member.payment_method === "Bank Transfer"));
  const [method, setMethod] = useState<(typeof METHODS)[number]>(known ?? "GCash");
  const [account, setAccount] = useState(member.account_number ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(member.qr_image_url);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!account.trim() && !preview) return setError("Add a number or a QR code so people can pay you.");
    setSaving(true);
    setError(null);
    try {
      let qrUrl = preview;
      if (file) {
        const blob = await compressQrImage(file);
        const path = makeQrFileName(member.id);
        const { error: uploadError } = await supabase.storage
          .from("qr-codes")
          .upload(path, blob, { contentType: "image/webp", upsert: true });
        if (uploadError) throw uploadError;
        qrUrl = supabase.storage.from("qr-codes").getPublicUrl(path).data.publicUrl;
      }
      const { error: updateError } = await supabase
        .from("tab_members")
        .update({ payment_method: method, account_number: account.trim() || null, qr_image_url: qrUrl })
        .eq("id", member.id);
      if (updateError) throw updateError;
      // Only drop the old image once the new details are saved.
      if (member.qr_image_url && member.qr_image_url !== qrUrl) await deleteQrFromStorage(member.qr_image_url);

      toast("Payment details saved");
      onSaved();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't save your details."));
      setSaving(false);
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="Your payment details"
      description="Shown to people who owe you, so they can pay you directly."
      footer={
        <Button type="submit" form="profile-form" size="lg" block loading={saving}>
          Save
        </Button>
      }
    >
      <form id="profile-form" onSubmit={save} className="space-y-5" noValidate>
        <Segmented
          label="Payment method"
          value={method}
          onChange={setMethod}
          options={METHODS.map((m) => ({ value: m, label: m }))}
        />
        <Field label={method === "Bank" ? "Account number" : "Mobile or account number"} hint="Optional if you add a QR code.">
          {(id) => (
            <TextInput
              id={id}
              inputMode={method === "Bank" ? "numeric" : "tel"}
              placeholder={method === "Bank" ? "0123 4567 8901" : "0917 123 4567"}
              value={account}
              maxLength={40}
              onChange={(e) => setAccount(e.target.value)}
              className="tabular-nums"
            />
          )}
        </Field>

        <div className="space-y-2">
          <p className="text-[13px] font-medium text-ink-muted">QR code</p>
          <div className="flex items-center gap-3">
            {preview ? (
              <span className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-white p-1 ring-1 ring-black/5">
                {/* eslint-disable-next-line @next/next/no-img-element -- local preview or uploaded QR image */}
                <img src={preview} alt="Your QR code" className="size-full object-contain" />
              </span>
            ) : null}
            <label className="field flex h-20 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border-dashed text-[14px] font-medium text-ink-muted transition hover:text-ink">
              <ImagePlus className="size-[18px]" />
              {preview ? "Replace image" : "Upload from photos"}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  if (picked) {
                    setFile(picked);
                    setPreview(URL.createObjectURL(picked));
                  }
                }}
              />
            </label>
            {preview && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFile(null);
                  setPreview(null);
                }}
              >
                Remove
              </Button>
            )}
          </div>
          <p className="text-[12px] text-ink-faint">Save the QR from your GCash or Maya app and upload it here.</p>
        </div>

        {error && (
          <p role="alert" className="text-[14px] text-debit dark:text-debit-soft">
            {error}
          </p>
        )}
      </form>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ Rename */

export function RenameSheet({
  tabId,
  title,
  onClose,
  onSaved,
}: {
  tabId: string;
  title: string;
  onClose: () => void;
  onSaved: (title: string) => void;
}) {
  const { toast } = useFeedback();
  const [value, setValue] = useState(title);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = value.trim();
    if (!clean) return setError("The tab needs a name.");
    setSaving(true);
    const { error: updateError } = await supabase.from("tabs").update({ title: clean }).eq("id", tabId);
    if (updateError) {
      setError(getErrorMessage(updateError, "Couldn't rename it."));
      setSaving(false);
      return;
    }
    toast("Tab renamed");
    onSaved(clean);
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      title="Rename tab"
      footer={
        <Button type="submit" form="rename-form" size="lg" block loading={saving}>
          Save
        </Button>
      }
    >
      <form id="rename-form" onSubmit={save} noValidate>
        <Field label="Tab name" error={error}>
          {(id) => (
            <TextInput id={id} data-autofocus value={value} maxLength={80} onChange={(e) => setValue(e.target.value)} />
          )}
        </Field>
      </form>
    </Sheet>
  );
}

/* ------------------------------------------------------------- More actions */

export function MoreSheet({
  hasFund,
  hasMe,
  onClose,
  onIncome,
  onFund,
  onPaymentDetails,
}: {
  hasFund: boolean;
  hasMe: boolean;
  onClose: () => void;
  onIncome: () => void;
  onFund: () => void;
  onPaymentDetails: () => void;
}) {
  const actions = [
    {
      icon: ArrowDownLeft,
      title: "Record income",
      body: "Money the group received, like reselling something",
      onSelect: onIncome,
    },
    {
      icon: hasFund ? HandCoins : PiggyBank,
      title: hasFund ? "Add ambag" : "Set up a group fund",
      body: hasFund ? "Someone put money into the fund" : "Collect money upfront, then spend from it",
      onSelect: onFund,
    },
    ...(hasMe
      ? [{ icon: Wallet, title: "Your payment details", body: "Your GCash, Maya or bank details and QR", onSelect: onPaymentDetails }]
      : []),
  ];
  return (
    <Sheet open onClose={onClose} title="More" size="sm">
      <ul className="-mx-2 space-y-1">
        {actions.map(({ icon: Icon, title, body, onSelect }) => (
          <li key={title}>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelect();
              }}
              className="flex w-full items-center gap-3.5 rounded-2xl p-2.5 text-left transition hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-500/12 text-brand-600 dark:bg-brand-500/20 dark:text-brand-200">
                <Icon className="size-5" />
              </span>
              <span>
                <span className="block text-[15px] font-medium text-ink">{title}</span>
                <span className="block text-[13px] text-ink-muted">{body}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
