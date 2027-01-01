"use client";

import React, { useState } from "react";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
import {
  IconAlert,
  IconBan,
  IconCheck,
  IconEdit,
  IconPlus,
  IconRefresh,
  IconTrash,
  IconUsers,
} from "@/components/Icons";
import {
  DEFAULT_STAFF_PERMISSIONS,
  STAFF_PERMISSION_KEYS,
} from "@/lib/permissions";
import {
  StaffMember,
  StaffPermissionKey,
  StaffPermissions,
} from "@/lib/types";

interface StaffManagementCardProps {
  staff: StaffMember[];
  onAddStaff: (input: {
    name: string;
    email: string;
    permissions: StaffPermissions;
  }) => Promise<{ ok: boolean; emailSent: boolean; staff?: StaffMember; error?: string }>;
  onResendInvite?: (staff: StaffMember) => Promise<{ ok: boolean; error?: string }>;
  onUpdateStaff: (
    staffId: string,
    patch: { permissions?: StaffPermissions; status?: "active" | "disabled" }
  ) => void;
  onRemoveStaff: (staff: StaffMember) => void;
}

export function StaffManagementCard({
  staff,
  onAddStaff,
  onResendInvite,
  onUpdateStaff,
  onRemoveStaff,
}: StaffManagementCardProps) {
  const { t } = useLanguage();

  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [perms, setPerms] = useState<StaffPermissions>({
    ...DEFAULT_STAFF_PERMISSIONS,
  });
  const [submitting, setSubmitting] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [inviteNotice, setInviteNotice] = useState<{
    type: "sent" | "failed";
    name: string;
    email: string;
    staff?: StaffMember;
  } | null>(null);

  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);
  const [editPerms, setEditPerms] = useState<StaffPermissions>({
    ...DEFAULT_STAFF_PERMISSIONS,
  });

  function getPermMeta(key: StaffPermissionKey): { label: string; desc: string } {
    switch (key) {
      case "admission":
        return { label: t.staff.permAdmission, desc: t.staff.permAdmissionDesc };
      case "fees":
        return { label: t.staff.permFees, desc: t.staff.permFeesDesc };
      case "attendance":
        return { label: t.staff.permAttendance, desc: t.staff.permAttendanceDesc };
      case "reports":
        return { label: t.staff.permReports, desc: t.staff.permReportsDesc };
    }
  }

  async function handleSubmitAdd(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setInviteNotice(null);
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setFormError(t.staff.errName);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError(t.staff.errEmail);
      return;
    }
    if (staff.some((s) => s.email.toLowerCase() === cleanEmail)) {
      setFormError(t.staff.errDuplicate);
      return;
    }

    setSubmitting(true);
    try {
      const res = await onAddStaff({
        name: cleanName,
        email: cleanEmail,
        permissions: { ...perms },
      });
      if (res.ok) {
        setInviteNotice({
          type: res.emailSent ? "sent" : "failed",
          name: cleanName,
          email: cleanEmail,
          staff: res.staff,
        });
        setName("");
        setEmail("");
        setPerms({ ...DEFAULT_STAFF_PERMISSIONS });
        setShowAdd(false);
      } else {
        setFormError(res.error || t.staff.errEmail);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend(member: StaffMember) {
    if (!onResendInvite || resendingId) return;
    setResendingId(member.id);
    try {
      const res = await onResendInvite(member);
      setInviteNotice({
        type: res.ok ? "sent" : "failed",
        name: member.name,
        email: member.email,
        staff: member,
      });
    } finally {
      setResendingId(null);
    }
  }

  function openEditModal(member: StaffMember) {
    setEditingMember(member);
    setEditPerms({ ...member.permissions });
  }

  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMember) return;
    onUpdateStaff(editingMember.id, { permissions: { ...editPerms } });
    setEditingMember(null);
  }

  function renderStatusBadge(status: StaffMember["status"]) {
    if (status === "active") {
      return (
        <span className="rounded-full bg-[#EFFAF5] px-2 py-0.5 text-[10px] font-semibold text-[#065F46] ring-1 ring-emerald-200">
          {t.staff.statusActive}
        </span>
      );
    }
    if (status === "disabled") {
      return (
        <span className="rounded-full bg-[#FDF0F2] px-2 py-0.5 text-[10px] font-semibold text-[#881337] ring-1 ring-rose-200">
          {t.staff.statusDisabled}
        </span>
      );
    }
    return (
      <span className="rounded-full bg-[#FEF6E4] px-2 py-0.5 text-[10px] font-semibold text-[#92400E] ring-1 ring-[#F3DFB6]">
        {t.staff.statusInvited}
      </span>
    );
  }

  function renderPermissionCheckboxes(
    values: StaffPermissions,
    onChange: (next: StaffPermissions) => void
  ) {
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        {STAFF_PERMISSION_KEYS.map((key) => {
          const meta = getPermMeta(key);
          const checked = values[key];
          return (
            <label
              key={key}
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                checked
                  ? "border-[#8CB8B2] bg-[#EEF6F4]"
                  : "border-[#E7E2D9] bg-white hover:bg-[#FAF7F2]"
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) =>
                  onChange({ ...values, [key]: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded border-[#D6CFC2] text-teal-700 focus:ring-teal-700"
              />
              <span className="min-w-0 leading-snug">
                <span className="block text-xs font-semibold text-[#1C1917]">
                  {meta.label}
                </span>
                <span className="mt-0.5 block text-[11px] text-[#57534E]">
                  {meta.desc}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <IconUsers className="h-4.5 w-4.5 text-teal-700" />
            <h2 className="text-base font-semibold text-[#1C1917]">
              {t.staff.sectionTitle}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#57534E]">
            {t.staff.sectionSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setShowAdd((v) => !v);
          }}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-800"
        >
          <IconPlus className="h-4 w-4" />
          {t.staff.addStaffBtn}
        </button>
      </div>

      <p className="mt-3 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] px-3 py-2 text-[11px] text-[#57534E]">
        {t.staff.ownerOnlyNote}
      </p>

      {inviteNotice && (
        <div
          className={`mt-3 flex flex-wrap items-start justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${
            inviteNotice.type === "sent"
              ? "border-emerald-200 bg-[#EFFAF5] text-[#065F46]"
              : "border-[#F3DFB6] bg-[#FEF6E4] text-[#92400E]"
          }`}
        >
          <div className="flex items-start gap-2">
            {inviteNotice.type === "sent" ? (
              <IconCheck className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <p className="leading-snug">
              {inviteNotice.type === "sent"
                ? t.staff.inviteSentBanner(inviteNotice.name, inviteNotice.email)
                : t.staff.inviteFailedBanner(inviteNotice.name, inviteNotice.email)}
            </p>
          </div>
          {onResendInvite && inviteNotice.staff && (
            <button
              type="button"
              disabled={resendingId === inviteNotice.staff.id}
              onClick={() => {
                if (inviteNotice.staff) void handleResend(inviteNotice.staff);
              }}
              className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg border border-current/25 bg-white/80 px-2.5 text-[11px] font-semibold transition hover:bg-white disabled:opacity-60"
            >
              <IconRefresh
                className={`h-3 w-3 ${resendingId === inviteNotice.staff.id ? "animate-spin" : ""}`}
              />
              {resendingId === inviteNotice.staff.id
                ? t.staff.resendingBtn
                : t.staff.resendBtn}
            </button>
          )}
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleSubmitAdd}
          className="mt-4 space-y-3 rounded-2xl border-2 border-dashed border-[#8CB8B2] bg-[#EEF6F4]/50 p-4"
        >
          {formError && (
            <p className="rounded-lg bg-[#FDF0F2] px-3 py-2 text-xs font-medium text-[#881337]">
              {formError}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.staff.nameLabel}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.staff.namePlaceholder}
                className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#44403C]">
                {t.staff.emailLabel}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.staff.emailPlaceholder}
                className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3 text-sm outline-none focus:border-teal-700"
              />
            </div>
          </div>
          <p className="text-[11px] text-[#57534E]">{t.staff.emailHint}</p>

          <div>
            <p className="mb-2 text-xs font-semibold text-[#44403C]">
              {t.staff.permissionsLabel}
            </p>
            {renderPermissionCheckboxes(perms, setPerms)}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="min-h-[40px] rounded-xl border border-[#D6CFC2] bg-white px-4 text-xs font-semibold text-[#44403C]"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              <IconCheck className="h-4 w-4" />
              {submitting ? t.staff.resendingBtn : t.staff.inviteBtn}
            </button>
          </div>
        </form>
      )}

      {/* Staff List */}
      <div className="mt-4 space-y-2.5">
        {staff.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#D6CFC2] px-4 py-6 text-center text-xs text-[#57534E]">
            {t.staff.emptyState}
          </p>
        ) : (
          staff.map((member) => {
            const activePerms = STAFF_PERMISSION_KEYS.filter(
              (k) => member.permissions[k]
            );
            return (
              <div
                key={member.id}
                className="flex flex-col gap-3 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2]/60 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[#1C1917]">
                      {member.name}
                    </p>
                    {renderStatusBadge(member.status)}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#57534E]">
                    {member.email}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {activePerms.length === 0 ? (
                      <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-[#78716C] ring-1 ring-[#E7E2D9]">
                        Seat Map only
                      </span>
                    ) : (
                      activePerms.map((key) => (
                        <span
                          key={key}
                          className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-[#115E59] ring-1 ring-[#CCE3DF]"
                        >
                          {getPermMeta(key).label}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {member.status === "invited" && onResendInvite && (
                    <button
                      type="button"
                      disabled={resendingId === member.id}
                      onClick={() => void handleResend(member)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] px-3 text-xs font-semibold text-[#115E59] transition hover:bg-[#dcece9] disabled:opacity-60"
                    >
                      <IconRefresh
                        className={`h-3.5 w-3.5 ${resendingId === member.id ? "animate-spin" : ""}`}
                      />
                      {resendingId === member.id
                        ? t.staff.resendingBtn
                        : t.staff.resendBtn}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditModal(member)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#D6CFC2] bg-white px-3 text-xs font-semibold text-[#1C1917] transition hover:bg-[#FAF7F2]"
                  >
                    <IconEdit className="h-3.5 w-3.5" />
                    {t.staff.editPermissions}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateStaff(member.id, {
                        status:
                          member.status === "disabled" ? "active" : "disabled",
                      })
                    }
                    className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-3 text-xs font-semibold transition ${
                      member.status === "disabled"
                        ? "border-emerald-200 bg-[#EFFAF5] text-[#065F46] hover:bg-emerald-100"
                        : "border-[#F3DFB6] bg-[#FEF6E4] text-[#92400E] hover:bg-amber-100"
                    }`}
                  >
                    <IconBan className="h-3.5 w-3.5" />
                    {member.status === "disabled"
                      ? t.staff.enableBtn
                      : t.staff.disableBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveStaff(member)}
                    title={t.staff.removeBtn}
                    aria-label={t.staff.removeBtn}
                    className="inline-flex min-h-[36px] items-center justify-center rounded-xl border border-rose-200 bg-white px-2.5 text-rose-700 transition hover:bg-[#FDF0F2]"
                  >
                    <IconTrash className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Edit Permissions Modal */}
      <Modal
        open={editingMember !== null}
        onClose={() => setEditingMember(null)}
        title={
          editingMember
            ? `${editingMember.name} · ${t.staff.editPermissions}`
            : t.staff.editPermissions
        }
        subtitle={editingMember?.email}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          {renderPermissionCheckboxes(editPerms, setEditPerms)}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditingMember(null)}
              className="min-h-[40px] rounded-xl border border-[#D6CFC2] bg-white px-4 text-xs font-semibold text-[#44403C]"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800"
            >
              {t.staff.saveChangesBtn}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
