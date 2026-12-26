import type { Metadata } from "next";
import Link from "next/link";
import StatusPill from "@/components/StatusPill";
import SyncButton from "@/components/admin/SyncButton";
import { formatDate, formatDateTime, formatRelative } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Dealer sync",
};

function durationMs(startedAt: Date, finishedAt: Date | null): string {
  if (!finishedAt) return "—";
  const ms = finishedAt.getTime() - startedAt.getTime();
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

export default async function AdminSyncPage() {
  const [latestSync, syncLogs, emailLogs, syncCount, emailCount, sourceCounts, activeDealers] =
    await Promise.all([
      prisma.syncLog.findFirst({ orderBy: { startedAt: "desc" } }),
      prisma.syncLog.findMany({ orderBy: { startedAt: "desc" }, take: 12 }),
      prisma.emailLog.findMany({ orderBy: { createdAt: "desc" }, take: 12 }),
      prisma.syncLog.count(),
      prisma.emailLog.count(),
      prisma.dealer.groupBy({
        by: ["source"],
        _count: { _all: true },
      }),
      prisma.dealer.count({ where: { isActive: true } }),
    ]);

  const sourceConfigured = Boolean(process.env.SOURCE_DATABASE_URL);
  const autoMinutes = Number(process.env.AUTO_SYNC_MINUTES ?? 15);
  const syncSecretConfigured = Boolean(process.env.SYNC_SECRET);
  const sourceCountsMap = new Map(sourceCounts.map((row) => [row.source, row._count._all]));
  const firmexpoCount = sourceCountsMap.get("FIRMEXPO") ?? 0;
  const localCount = (sourceCountsMap.get("DEMO") ?? 0) + (sourceCountsMap.get("MANUAL") ?? 0);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="kicker">Admin console</span>
          <h1 className="display mt-3 text-[clamp(26px,3vw,36px)]">Dealer sync</h1>
          <p className="lead mt-2">
            Mirror the dealer directory from firmexpo.com into the marketplace and watch the sync and
            notification history.
          </p>
        </div>
        <Link href="/admin/dealers" className="btn btn-outline btn-sm">
          Manage dealers →
        </Link>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
            FirmExpo-sourced dealers
          </p>
          <p className="mt-1.5 font-laila text-3xl font-bold text-ink">{firmexpoCount}</p>
          <p className="mt-1 text-xs text-ink-soft">{activeDealers} dealers active in total</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
            Demo &amp; manual dealers
          </p>
          <p className="mt-1.5 font-laila text-3xl font-bold text-ink">{localCount}</p>
          <p className="mt-1 text-xs text-ink-soft">Never modified or deactivated by sync</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
            Sync runs
          </p>
          <p className="mt-1.5 font-laila text-3xl font-bold text-ink">{syncCount}</p>
          <p className="mt-1 text-xs text-ink-soft">
            {latestSync
              ? `Last success or failure ${formatRelative(latestSync.startedAt)}`
              : "No sync has run yet"}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
            Emails logged
          </p>
          <p className="mt-1.5 font-laila text-3xl font-bold text-ink">{emailCount}</p>
          <p className="mt-1 text-xs text-ink-soft">Logged when SMTP is not configured</p>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="flex flex-col gap-8">
          <div className="card card-pad">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-ink">Run a sync now</h2>
              {latestSync && <StatusPill status={latestSync.status} />}
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Sync reads the dealer table from the firmexpo.com database (read-only) and applies it to
              this marketplace. It is safe to run at any time; a run usually takes a few seconds.
            </p>
            <div className="mt-4">
              <SyncButton />
            </div>
            {latestSync && (
              <p className="mt-3 text-xs text-ink-soft">
                Last run {formatDateTime(latestSync.startedAt)} · triggered by {latestSync.triggeredBy} ·
                total {latestSync.total} · created {latestSync.created} · updated {latestSync.updated} ·
                deactivated {latestSync.deactivated} · skipped {latestSync.skipped}
              </p>
            )}
          </div>

          <div>
            <h2 className="text-xl font-semibold text-ink">Sync history</h2>
            {syncLogs.length === 0 ? (
              <div className="card mt-4 px-6 py-10 text-center text-sm text-ink-soft">
                No sync runs recorded yet. Use &ldquo;Run dealer sync now&rdquo; above to start the first one.
              </div>
            ) : (
              <div className="card mt-4 overflow-hidden">
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Started</th>
                        <th>Status</th>
                        <th>Trigger</th>
                        <th className="text-right">Total</th>
                        <th className="text-right">Created</th>
                        <th className="text-right">Updated</th>
                        <th className="text-right">Deactivated</th>
                        <th className="text-right">Skipped</th>
                        <th>Took</th>
                        <th>Message</th>
                      </tr>
                    </thead>
                    <tbody>
                      {syncLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="whitespace-nowrap text-xs">
                            {formatDate(log.startedAt)}
                            <span className="block text-ink-soft">{formatRelative(log.startedAt)}</span>
                          </td>
                          <td>
                            <StatusPill status={log.status} />
                          </td>
                          <td className="text-xs">
                            <span className="badge badge-slate normal-case tracking-normal">
                              {log.triggeredBy}
                            </span>
                          </td>
                          <td className="text-right text-xs">{log.total}</td>
                          <td className="text-right text-xs font-semibold text-ink">{log.created}</td>
                          <td className="text-right text-xs font-semibold text-ink">{log.updated}</td>
                          <td className="text-right text-xs">{log.deactivated}</td>
                          <td className="text-right text-xs">{log.skipped}</td>
                          <td className="whitespace-nowrap text-xs text-ink-soft">
                            {durationMs(log.startedAt, log.finishedAt)}
                          </td>
                          <td className="max-w-[280px] text-xs text-ink-soft">{log.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold text-ink">Notification email log</h2>
              <span className="text-xs text-ink-soft">Latest {emailLogs.length} of {emailCount}</span>
            </div>
            {emailLogs.length === 0 ? (
              <div className="card mt-4 px-6 py-10 text-center text-sm text-ink-soft">
                No notification emails have been recorded yet.
              </div>
            ) : (
              <div className="card mt-4 overflow-hidden">
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>When</th>
                        <th>To</th>
                        <th>Subject</th>
                        <th>Kind</th>
                        <th>Status</th>
                        <th>Detail</th>
                      </tr>
                    </thead>
                    <tbody>
                      {emailLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="whitespace-nowrap text-xs">
                            {formatDateTime(log.createdAt)}
                          </td>
                          <td className="text-xs">
                            {log.toName || "—"}
                            <span className="block break-all text-ink-soft">{log.toEmail}</span>
                          </td>
                          <td className="max-w-[260px] text-xs text-ink">{log.subject}</td>
                          <td className="text-xs">
                            <span className="badge badge-slate normal-case tracking-normal text-[10.5px]">
                              {log.kind}
                            </span>
                          </td>
                          <td>
                            <StatusPill status={log.status} />
                          </td>
                          <td className="max-w-[220px] text-xs text-ink-soft">
                            {log.status === "SENT"
                              ? log.sentAt
                                ? `Sent ${formatRelative(log.sentAt)}`
                                : "Sent"
                              : log.error || "Stored only — SMTP not configured"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </section>

        <aside className="flex flex-col gap-5">
          <div className="card card-pad">
            <h2 className="text-lg font-semibold text-ink">How syncing works</h2>
            <ul className="mt-3 flex list-disc flex-col gap-2 pl-4 text-[13px] leading-relaxed text-ink-soft">
              <li>
                New dealers in firmexpo.com are created here as <strong className="text-ink">FirmExpo sync</strong>{" "}
                dealers.
              </li>
              <li>
                Existing FirmExpo dealers have their name, company, contact details, categories, brands,
                service regions and visibility refreshed.
              </li>
              <li>
                Dealers removed from firmexpo.com are marked <strong className="text-ink">inactive</strong>{" "}
                here — they stay linked to historical quotes but are hidden from buyers and excluded from
                matching.
              </li>
              <li>
                Demo and manual dealers are never changed by sync, and dealer tier (Prime) is managed here
                in the admin console.
              </li>
              <li>
                Dealers synced from firmexpo.com cannot edit their own listing in the dealer portal; they
                update their details on firmexpo.com and the changes arrive with the next sync.
              </li>
            </ul>
          </div>

          <div className="card card-pad">
            <h2 className="text-lg font-semibold text-ink">Automation</h2>
            <dl className="mt-3 flex flex-col gap-2.5 text-[13px]">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Source database</dt>
                <dd className="font-medium text-ink">
                  {sourceConfigured ? "Configured (read-only firmexpo)" : "Not configured"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Auto-refresh</dt>
                <dd className="font-medium text-ink">
                  {Number.isFinite(autoMinutes) && autoMinutes > 0
                    ? `Every ${autoMinutes} min on public dealer pages`
                    : "Disabled"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Sync endpoint secret</dt>
                <dd className="font-medium text-ink">
                  {syncSecretConfigured ? "SYNC_SECRET set" : "Not set (admin session only)"}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-ink-soft">
              For an external cron job, send <span className="font-mono">POST /api/sync/dealers</span> with
              the header <span className="font-mono">x-sync-secret</span> (or{" "}
              <span className="font-mono">Authorization: Bearer …</span>) matching{" "}
              <span className="font-mono">SYNC_SECRET</span> in <span className="font-mono">.env</span>.
            </p>
          </div>

          <div className="card card-pad bg-[#fff8f0]">
            <h3 className="text-sm font-semibold text-ink">Notification emails</h3>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
              Every notification (new inquiry, new quote, award, message, review) writes an entry to the
              email log. When SMTP settings are present the email is delivered and marked{" "}
              <span className="badge badge-green">Sent</span>; otherwise it is kept as{" "}
              <span className="badge badge-slate">Logged</span> so the history is still auditable.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
