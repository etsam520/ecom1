import { createHash, randomBytes } from "crypto";
import type { UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  ROLE_HOME,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  SESSION_TTL_MS,
  type AppRole,
} from "@/lib/auth-config";

const DUMMY_PASSWORD_HASH =
  "$2b$12$ZF1lLBcoAIcaUXWtyxiqqug0AkBlXMmyY/5YZ4FmRMzhXObOaRGmC";

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: AppRole;
  company: string;
  phone: string;
  country: string;
  dealerId: string | null;
  dealer: {
    id: string;
    name: string;
    companyName: string;
    tier: "STANDARD" | "PRIME";
    isActive: boolean;
  } | null;
};

type SessionMetadata = {
  ipAddress?: string | null;
  userAgent?: string | null;
};

function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function createSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

function cookieOptions(expires?: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_INSECURE !== "true",
    path: "/",
    ...(expires ? { expires } : { maxAge: SESSION_MAX_AGE_SECONDS }),
  };
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters long.";
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must include at least one letter and one number.";
  }
  return null;
}

export async function validateCredentials(
  emailInput: string,
  password: string,
): Promise<SessionUser | null> {
  const email = normalizeEmail(emailInput);
  if (!email || !password) return null;

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      dealer: {
        select: { id: true, name: true, companyName: true, tier: true, isActive: true },
      },
    },
  });

  const matches = await bcrypt.compare(password, user?.passwordHash || DUMMY_PASSWORD_HASH);
  if (!user || !user.isActive || !matches) return null;

  if (user.role === "DEALER" && (!user.dealer || !user.dealer.isActive)) {
    return null;
  }

  return toSessionUser(user);
}

type UserWithDealer = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  company: string;
  phone: string;
  country: string;
  dealerId: string | null;
  dealer: {
    id: string;
    name: string;
    companyName: string;
    tier: "STANDARD" | "PRIME";
    isActive: boolean;
  } | null;
};

function toSessionUser(user: UserWithDealer): SessionUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as AppRole,
    company: user.company,
    phone: user.phone,
    country: user.country,
    dealerId: user.dealerId,
    dealer: user.dealer,
  };
}

export async function createSession(
  userId: string,
  metadata: SessionMetadata = {},
): Promise<{ token: string; expiresAt: Date }> {
  const token = createSessionToken();
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  await prisma.$transaction([
    prisma.session.deleteMany({ where: { expiresAt: { lte: now } } }),
    prisma.session.create({
      data: {
        tokenHash,
        userId,
        expiresAt,
        ipAddress: metadata.ipAddress?.slice(0, 45) || null,
        userAgent: metadata.userAgent?.slice(0, 255) || null,
      },
    }),
    prisma.user.update({ where: { id: userId }, data: { lastLoginAt: now } }),
  ]);

  return { token, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, cookieOptions(expiresAt));
}

export async function startUserSession(
  userId: string,
  metadata: SessionMetadata = {},
): Promise<void> {
  const { token, expiresAt } = await createSession(userId, metadata);
  await setSessionCookie(token, expiresAt);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: {
      user: {
        include: {
          dealer: {
            select: { id: true, name: true, companyName: true, tier: true, isActive: true },
          },
        },
      },
    },
  });

  const now = new Date();
  if (!session || !session.user.isActive || session.expiresAt <= now) {
    if (session) {
      await prisma.session.deleteMany({ where: { id: session.id } }).catch(() => undefined);
    }
    return null;
  }

  if (
    session.user.role === "DEALER" &&
    (!session.user.dealer || !session.user.dealer.isActive)
  ) {
    return null;
  }

  return toSessionUser(session.user);
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  cookieStore.set(SESSION_COOKIE, "", cookieOptions(new Date(0)));
  if (!token) return;
  try {
    await prisma.session.deleteMany({ where: { tokenHash: hashSessionToken(token) } });
  } catch (error) {
    console.error("Failed to delete session:", error);
  }
}

export async function requireUser(nextPath?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  }
  return user;
}

export async function requireRole(role: AppRole, nextPath?: string): Promise<SessionUser> {
  const user = await requireUser(nextPath);
  if (user.role !== role) {
    redirect(ROLE_HOME[user.role]);
  }
  return user;
}

export async function registerBuyerAccount(input: {
  name: string;
  email: string;
  password: string;
  company?: string;
  phone?: string;
  country?: string;
}): Promise<SessionUser> {
  const email = normalizeEmail(input.email);
  const name = input.name.trim();
  if (!name) throw new AuthError("Please enter your full name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AuthError("Please enter a valid email address.");
  }
  const passwordIssue = validatePasswordStrength(input.password);
  if (passwordIssue) throw new AuthError(passwordIssue);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AuthError("An account with this email already exists. Please sign in instead.");
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await prisma.user.create({
    data: {
      email,
      name: name.slice(0, 160),
      passwordHash,
      role: "BUYER",
      company: (input.company ?? "").trim().slice(0, 220),
      phone: (input.phone ?? "").trim().slice(0, 80),
      country: (input.country ?? "").trim().slice(0, 120),
    },
    include: { dealer: true },
  });

  return toSessionUser(user);
}

export async function claimDealerAccount(input: {
  email: string;
  password: string;
  name?: string;
}): Promise<SessionUser> {
  const email = normalizeEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AuthError("Please enter the business email listed on your dealership profile.");
  }
  const passwordIssue = validatePasswordStrength(input.password);
  if (passwordIssue) throw new AuthError(passwordIssue);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AuthError("This email already has an account. Please sign in instead.");
  }

  const dealer = await prisma.dealer.findFirst({
    where: { email: { equals: email }, isActive: true, user: null },
  });
  if (!dealer) {
    throw new AuthError(
      "No unclaimed dealer listing was found for that email. Use the email listed on your FirmExpo dealership profile, or contact community@firmexpo.com to be linked.",
    );
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await prisma.user.create({
    data: {
      email,
      name: (input.name || dealer.contactName || dealer.name).trim().slice(0, 160),
      passwordHash,
      role: "DEALER",
      company: (dealer.companyName || dealer.name).slice(0, 220),
      phone: dealer.phone.slice(0, 80),
      dealerId: dealer.id,
    },
    include: { dealer: true },
  });

  return toSessionUser(user);
}

export function roleHome(role: AppRole): string {
  return ROLE_HOME[role] ?? "/account";
}
