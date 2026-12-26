import {
  INQUIRY_STATUS_LABELS,
  QUOTE_STATUS_LABELS,
  RECIPIENT_STATUS_LABELS,
} from "@/lib/catalog";

const STATUS_STYLES: Record<string, string> = {
  OPEN: "badge-blue",
  AWARDED: "badge-green",
  CANCELLED: "badge-slate",
  CLOSED: "badge-slate",
  NOTIFIED: "badge-slate",
  VIEWED: "badge-blue",
  QUOTED: "badge-ember",
  DECLINED: "badge-red",
  NOT_SELECTED: "badge-slate",
  SUBMITTED: "badge-ember",
  ACCEPTED: "badge-green",
  REJECTED: "badge-slate",
  WITHDRAWN: "badge-red",
  PUBLISHED: "badge-green",
  DRAFT: "badge-slate",
  PRIME: "badge-prime",
  STANDARD: "badge-slate",
  SUCCESS: "badge-green",
  FAILED: "badge-red",
  LOGGED: "badge-slate",
  SENT: "badge-green",
  BUYER: "badge-blue",
  DEALER: "badge-ember",
  ADMIN: "badge-dark",
  FIRMEXPO: "badge-blue",
  DEMO: "badge-slate",
  MANUAL: "badge-slate",
};

const STATUS_LABELS: Record<string, string> = {
  ...INQUIRY_STATUS_LABELS,
  ...RECIPIENT_STATUS_LABELS,
  ...QUOTE_STATUS_LABELS,
  PRIME: "Prime Dealer",
  STANDARD: "Listed Dealer",
  SUCCESS: "Success",
  FAILED: "Failed",
  LOGGED: "Logged",
  SENT: "Sent",
  BUYER: "Buyer",
  DEALER: "Dealer",
  ADMIN: "Admin",
  FIRMEXPO: "FirmExpo sync",
  DEMO: "Demo",
  MANUAL: "Manual",
};

export default function StatusPill({
  status,
  label,
  className = "",
}: {
  status: string;
  label?: string;
  className?: string;
}) {
  const style = STATUS_STYLES[status] ?? "badge-slate";
  return <span className={`badge ${style} ${className}`}>{label ?? STATUS_LABELS[status] ?? status}</span>;
}
