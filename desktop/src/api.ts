import { invoke } from "@tauri-apps/api/core";

/* Typed wrappers around the Rust commands (the only backend surface).
   In dev, `?mock=wizard` / `?mock=main` (optionally `&step=N`) swaps in
   fake responses for screenshot previews. The mock is guarded by
   import.meta.env.DEV, so production builds never include it. */

export interface AppStateInfo {
  configured: boolean;
  running: boolean;
  port: number;
}

export interface Account {
  id?: number;
  provider: string;
  label?: string;
  credentials_masked?: Record<string, string>;
}

const mockMode =
  import.meta.env.DEV &&
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("mock");

export const mockStep =
  import.meta.env.DEV && typeof window !== "undefined"
    ? Number(new URLSearchParams(window.location.search).get("step") ?? 0)
    : 0;

async function mockInvoke<T>(cmd: string): Promise<T> {
  const main = mockMode === "main";
  switch (cmd) {
    case "get_state":
      return { configured: main, running: main, port: 8000 } as T;
    case "server_health":
      return true as T;
    case "start_pairing":
      return "483920" as T;
    case "create_api_key":
      return "sk-omni-demo7f3k9xQ2mZ8pL4wR6tY1sN5vB0cX" as T;
    case "list_accounts":
      return [
        {
          id: 1,
          provider: "gemini",
          label: "আমার Gemini",
          credentials_masked: {
            secure_1psid: "g.a0****x9Q2",
            secure_1psidts: "sidt****7Lm3",
          },
        },
        {
          id: 2,
          provider: "deepseek",
          label: "DeepSeek backup",
          credentials_masked: { userToken: "dsk-****4f8a" },
        },
      ] as T;
    default:
      return undefined as T;
  }
}

function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (mockMode) return mockInvoke<T>(cmd);
  return invoke<T>(cmd, args);
}

export const api = {
  getState: () => call<AppStateInfo>("get_state"),
  setup: (password: string) => call<void>("setup", { password }),
  startServer: () => call<void>("start_server"),
  stopServer: () => call<void>("stop_server"),
  serverHealth: () => call<boolean>("server_health"),
  createApiKey: (label: string) => call<string>("create_api_key", { label }),
  addGeminiAccount: (psid: string, psidts: string, label: string) =>
    call<void>("add_gemini_account", { psid, psidts, label }),
  listAccounts: () => call<Account[]>("list_accounts"),
  openDashboard: () => call<void>("open_dashboard"),
  startPairing: () => call<string>("start_pairing"),
};
