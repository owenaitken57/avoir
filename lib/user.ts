const STORAGE_KEY = "avoir_user_identifier";

export function getOrCreateUserIdentifier(): string {
  if (typeof window === "undefined") {
    return "";
  }

  const existing = localStorage.getItem(STORAGE_KEY);
  if (existing) {
    return existing;
  }

  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `user_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

  localStorage.setItem(STORAGE_KEY, id);
  return id;
}
