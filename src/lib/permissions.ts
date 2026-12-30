import {
  CurrentActor,
  LibraryAccessRole,
  StaffMember,
  StaffPermissionKey,
  StaffPermissions,
} from "./types";

export const STAFF_PERMISSION_KEYS: StaffPermissionKey[] = [
  "admission",
  "fees",
  "attendance",
  "reports",
];

export const OWNER_PERMISSIONS: StaffPermissions = {
  admission: true,
  fees: true,
  attendance: true,
  reports: true,
};

export const DEFAULT_STAFF_PERMISSIONS: StaffPermissions = {
  admission: true,
  fees: true,
  attendance: true,
  reports: false,
};

export function normalizePermissions(raw: unknown): StaffPermissions {
  if (!raw || typeof raw !== "object") {
    return {
      admission: false,
      fees: false,
      attendance: false,
      reports: false,
    };
  }
  const obj = raw as Record<string, unknown>;
  return {
    admission: Boolean(obj.admission),
    fees: Boolean(obj.fees),
    attendance: Boolean(obj.attendance),
    reports: Boolean(obj.reports),
  };
}

export function buildActorFromRole(
  role: LibraryAccessRole,
  opts: {
    userId?: string;
    name?: string;
    email?: string;
    staff?: StaffMember;
  }
): CurrentActor {
  if (role === "owner") {
    return {
      role: "owner",
      userId: opts.userId,
      name: opts.name || "Owner",
      email: opts.email,
      permissions: OWNER_PERMISSIONS,
    };
  }
  return {
    role: "staff",
    userId: opts.userId ?? opts.staff?.userId,
    name: opts.staff?.name || opts.name || "Staff",
    email: opts.staff?.email ?? opts.email,
    staffId: opts.staff?.id,
    permissions: normalizePermissions(opts.staff?.permissions),
  };
}

export function hasPermission(
  actor: CurrentActor | undefined,
  perm: StaffPermissionKey
): boolean {
  if (!actor) return true; // default full access when omitted (e.g. demo owner)
  if (actor.role === "owner") return true;
  return Boolean(actor.permissions[perm]);
}

export function isOwnerActor(actor: CurrentActor | undefined): boolean {
  if (!actor) return true;
  return actor.role === "owner";
}

export function countEnabledPermissions(perms: StaffPermissions): number {
  return STAFF_PERMISSION_KEYS.filter((k) => perms[k]).length;
}
