import type { MessageKey } from "@/lib/action-result";

// Kod ralat dari fungsi database (RAC_*) ke mesej BM / EN. Kod tidak dikenali -> input tidak sah.
const RPC_ERROR_KEYS: Record<string, MessageKey> = {
  RAC_CONFLICT: "booking.conflictTitle",
  RAC_NOT_ACTIVE: "booking.errors.resourceNotActive",
  RAC_PAST: "booking.errors.startPast",
  RAC_DURATION: "booking.errors.durationTooLong",
  RAC_OUTSIDE_HOURS: "booking.errors.outsideHours",
  RAC_NOT_STAFF: "errors.noAccess",
  RAC_NOT_ADMIN: "errors.noAccess",
  RAC_NO_ACCESS: "errors.noAccess",
  RAC_ALREADY_DECIDED: "approvals.errors.alreadyDecided",
  RAC_EXPIRED: "approvals.errors.expired",
  RAC_NOT_CANCELLABLE: "bookingDetail.errors.notCancellable",
  RAC_MUST_REQUEST: "bookingDetail.errors.mustRequest",
  RAC_ALREADY_RETURNED: "approvals.errors.alreadyReturned",
  RAC_NOT_CLAIMABLE: "waiting.errors.notClaimable",
  RAC_NOT_IN_QUEUE: "waiting.errors.notInQueue",
  RAC_INACTIVE_USER: "errors.accountInactive",
  RAC_SELF: "users.errors.self",
  RAC_NOT_EDITABLE: "bookingEdit.errors.notEditable",
  RAC_NOT_FOUND: "errors.noAccess",
  RAC_MAINTENANCE_OVERLAP: "maintenance.errors.overlap",
  RAC_PHONE_REQUIRED: "booking.errors.phoneRequired",
};

export function rpcErrorKey(message: string, reasonRequiredKey: MessageKey = "errors.invalidInput"): MessageKey {
  if (message.includes("RAC_REASON_REQUIRED")) return reasonRequiredKey;
  const code = Object.keys(RPC_ERROR_KEYS).find((candidate) => message.includes(candidate));
  return code ? RPC_ERROR_KEYS[code] : "errors.invalidInput";
}
