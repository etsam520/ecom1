"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  claimDealerAccount,
  destroySession,
  registerBuyerAccount,
  startUserSession,
  validateCredentials,
  type SessionUser,
} from "@/lib/auth";
import { ROLE_HOME, getSafeNextPath } from "@/lib/auth-config";
import { formString, type ActionState } from "@/lib/action-state";

async function requestMetadata(): Promise<{ ipAddress: string | null; userAgent: string | null }> {
  try {
    const h = await headers();
    return {
      ipAddress: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null,
      userAgent: h.get("user-agent"),
    };
  } catch {
    return { ipAddress: null, userAgent: null };
  }
}

async function signInAndRedirect(user: SessionUser, nextRaw: string, fallback: string): Promise<never> {
  await startUserSession(user.id, await requestMetadata());
  redirect(getSafeNextPath(nextRaw, fallback));
}

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = formString(formData, "email");
  const password = formString(formData, "password");
  const nextRaw = formString(formData, "next");

  if (!email.trim() || !password) {
    return { ok: false, error: "Enter your email and password." };
  }

  let user: SessionUser | null = null;
  try {
    user = await validateCredentials(email, password);
  } catch (error) {
    console.error("Login failed:", error);
    return { ok: false, error: "We could not sign you in right now. Please try again." };
  }
  if (!user) {
    return {
      ok: false,
      error:
        "Those credentials did not match an active account. Check your email and password, or register if you are new.",
    };
  }

  return signInAndRedirect(user, nextRaw, ROLE_HOME[user.role] ?? "/account");
}

export async function registerBuyerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const password = formString(formData, "password");
  const confirm = formString(formData, "confirmPassword");
  if (password !== confirm) {
    return { ok: false, error: "The passwords you entered do not match." };
  }
  const nextRaw = formString(formData, "next");

  let user: SessionUser;
  try {
    user = await registerBuyerAccount({
      name: formString(formData, "name"),
      email: formString(formData, "email"),
      password,
      company: formString(formData, "company"),
      phone: formString(formData, "phone"),
      country: formString(formData, "country"),
    });
  } catch (error) {
    if (error instanceof Error) return { ok: false, error: error.message };
    console.error("Buyer registration failed:", error);
    return { ok: false, error: "We could not create your account right now. Please try again." };
  }

  return signInAndRedirect(user, nextRaw, "/account");
}

export async function claimDealerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const password = formString(formData, "password");
  const confirm = formString(formData, "confirmPassword");
  if (password !== confirm) {
    return { ok: false, error: "The passwords you entered do not match." };
  }
  const nextRaw = formString(formData, "next");

  let user: SessionUser;
  try {
    user = await claimDealerAccount({
      email: formString(formData, "email"),
      password,
      name: formString(formData, "name"),
    });
  } catch (error) {
    if (error instanceof Error) return { ok: false, error: error.message };
    console.error("Dealer claim failed:", error);
    return { ok: false, error: "We could not activate your dealer account right now. Please try again." };
  }

  return signInAndRedirect(user, nextRaw, "/dealer");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}
