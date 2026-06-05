import {
  AsyncLocalStorage,
} from "node:async_hooks"

export type AccessMode =
  | "normal"
  | "full_access"

const accessModeStorage =
  new AsyncLocalStorage<AccessMode>()

export function getCurrentAccessMode() {
  return accessModeStorage.getStore() ??
    "normal"
}

export async function withAccessMode<T>(
  mode: AccessMode,
  callback: () => Promise<T>
) {
  return await accessModeStorage.run(
    mode,
    callback
  )
}

export function formatAccessMode(
  mode: AccessMode
) {
  return mode === "full_access"
    ? "full-access"
    : "normal"
}

export function parseAccessMode(
  value: string
): AccessMode | undefined {
  const normalized =
    value.trim().toLowerCase()

  if (normalized === "normal") {
    return "normal"
  }

  if (
    normalized === "full" ||
    normalized === "full-access" ||
    normalized === "full_access"
  ) {
    return "full_access"
  }

  return undefined
}
