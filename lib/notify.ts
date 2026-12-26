import type { NotificationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { site } from "@/lib/site";

type Db = Prisma.TransactionClient | typeof prisma;

export type EmailInput = {
  to: string;
  toName?: string;
  subject: string;
  body: string;
  kind: string;
};

export async function recordEmail(input: EmailInput, db: Db = prisma): Promise<void> {
  const to = input.to.trim().toLowerCase();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return;

  const log = await db.emailLog.create({
    data: {
      toEmail: to.slice(0, 191),
      toName: (input.toName ?? "").slice(0, 160),
      subject: input.subject.slice(0, 240),
      body: input.body,
      kind: input.kind.slice(0, 60),
      status: "LOGGED",
    },
  });

  const host = process.env.SMTP_HOST;
  if (!host) return;

  try {
    const nodemailer = await import("nodemailer");
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth:
        process.env.SMTP_USER || process.env.SMTP_PASS
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || `${site.name} <no-reply@firmexpo.com>`,
      to: input.toName ? `${input.toName} <${to}>` : to,
      subject: input.subject,
      text: input.body,
    });
    await prisma.emailLog
      .update({ where: { id: log.id }, data: { status: "SENT", sentAt: new Date() } })
      .catch(() => undefined);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown SMTP error";
    console.error(`Email delivery failed for ${to}:`, message);
    await prisma.emailLog
      .update({ where: { id: log.id }, data: { status: "FAILED", error: message.slice(0, 1000) } })
      .catch(() => undefined);
  }
}

export async function notifyUser(
  userId: string,
  data: {
    type: NotificationType;
    title: string;
    body: string;
    link?: string;
  },
  db: Db = prisma,
): Promise<void> {
  await db.notification.create({
    data: {
      userId,
      type: data.type,
      title: data.title.slice(0, 200),
      body: data.body,
      link: (data.link ?? "").slice(0, 300),
    },
  });
}

export async function notifyDealer(
  dealerId: string,
  data: {
    type: NotificationType;
    title: string;
    body: string;
    link?: string;
  },
  db: Db = prisma,
): Promise<void> {
  await db.notification.create({
    data: {
      dealerId,
      type: data.type,
      title: data.title.slice(0, 200),
      body: data.body,
      link: (data.link ?? "").slice(0, 300),
    },
  });
}

export function emailSignature(): string {
  return [
    "",
    "—",
    `${site.name} · ${site.url}`,
    `An inquiry platform by ${site.parentName} (${site.parentUrl})`,
    "No online checkout: you select products, dealers send quotes, you choose the deal.",
  ].join("\n");
}
