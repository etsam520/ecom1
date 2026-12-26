export type ActionState = {
  ok: boolean;
  message?: string;
  error?: string;
  inquiryId?: string;
  authRequired?: boolean;
  stamp?: number;
};

export const IDLE_ACTION_STATE: ActionState = { ok: false };

export function formString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export function formBool(formData: FormData, key: string): boolean {
  const value = formData.get(key);
  return value === "on" || value === "true" || value === "1";
}
