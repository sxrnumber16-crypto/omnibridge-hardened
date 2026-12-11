import {
  For,
  Match,
  Show,
  Switch,
  createEffect,
  createSignal,
  onCleanup,
  onMount,
  type JSX,
} from "solid-js";
import { createStore } from "solid-js/store";
import { api, mockStep, type Account } from "./api";
import { STRINGS, type Lang, type StringKey } from "./i18n";

/* OmniBridge desktop UI — SolidJS + Tailwind, OpenCode design language:
   neutral ink palette, hairline borders, grouped cards, quiet rows,
   slim integrated title bar, sidebar with server status pinned below. */

interface UiState {
  lang: Lang;
  view: "loading" | "wizard" | "main";
  wizardStep: number;
  navSection: string;
  port: number;
  running: boolean;
  busy: boolean;
  busyLabel: string;
  error: string;
  errorRetry: (() => Promise<void>) | null;
  wizardKey: string;
  mainKey: string;
  accounts: Account[] | null;
  fields: Record<string, string>;
}

const [state, setState] = createStore<UiState>({
  lang: "bn",
  view: "loading",
  wizardStep: 0,
  navSection: "sec-dashboard",
  port: 8000,
  running: false,
  busy: false,
  busyLabel: "",
  error: "",
  errorRetry: null,
  wizardKey: "",
  mainKey: "",
  accounts: null,
  fields: {},
});

const [toast, setToast] = createSignal("");
let toastTimer: number | undefined;
let pollTimer: number | undefined;

function t<K extends StringKey>(key: K): (typeof STRINGS)["bn"][K] {
  return STRINGS[state.lang][key] as (typeof STRINGS)["bn"][K];
}
function ts(key: StringKey): string {
  return t(key) as string;
}
function baseUrl(): string {
  return `http://127.0.0.1:${state.port}/v1`;
}
function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
function showToast(msg: string) {
  setToast(msg);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => setToast(""), 2000);
}
function setField(name: string, value: string) {
  setState("fields", name, value);
}
function field(name: string): string {
  return state.fields[name] ?? "";
}

/* ── Primitives ────────────────────────────────────────────────────────── */

function Btn(props: {
  children: JSX.Element;
  primary?: boolean;
  danger?: boolean;
  ghost?: boolean;
  busy?: boolean;
  busyLabel?: string;
  disabled?: boolean;
  onClick?: () => void;
  class?: string;
}) {
  return (
    <button
      type="button"
      disabled={props.disabled || props.busy}
      onClick={() => props.onClick?.()}
      class={`inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md px-3.5 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${props.class ?? ""} ${
        props.primary
          ? "bg-ember-500 text-white hover:bg-ember-600"
          : props.danger
            ? "bg-ink-800 text-rose-400 shadow-[inset_0_0_0_0.5px_var(--color-line)] hover:bg-ink-750"
            : props.ghost
              ? "text-ink-400 hover:bg-ink-850 hover:text-ink-100"
              : "bg-ink-800 text-ink-100 shadow-[inset_0_0_0_0.5px_var(--color-line)] hover:bg-ink-750"
      }`}
    >
      <Show when={props.busy} fallback={props.children}>
        <span class="spinner" /> {props.busyLabel}
      </Show>
    </button>
  );
}

function Card(props: { children: JSX.Element; id?: string; class?: string }) {
  return (
    <div
      id={props.id}
      class={`rounded-lg bg-ink-850 shadow-[inset_0_0_0_0.5px_var(--color-line-soft)] ${props.class ?? ""}`}
    >
      {props.children}
    </div>
  );
}

function PageHead(props: { title: string; sub?: string }) {
  return (
    <div class="mb-5">
      <h1 class="text-[20px] leading-7 font-semibold tracking-[-0.01em] text-ink-100">
        {props.title}
      </h1>
      <Show when={props.sub}>
        <p class="mt-1 text-[13px] leading-5 text-ink-400">{props.sub}</p>
      </Show>
    </div>
  );
}

function GroupLabel(props: { id?: string; children: JSX.Element }) {
  return (
    <div
      id={props.id}
      class="mt-7 mb-2.5 scroll-mt-4 text-[11px] font-semibold tracking-[0.08em] text-ink-600 uppercase"
    >
      {props.children}
    </div>
  );
}

function Field(props: {
  label: JSX.Element;
  name: string;
  type?: string;
  mono?: boolean;
  placeholder?: string;
  hint?: JSX.Element;
  onInput?: (v: string) => void;
}) {
  return (
    <label class="mb-4 block">
      <span class="mb-1.5 block text-[13px] font-medium text-ink-200">
        {props.label}
      </span>
      <input
        type={props.type ?? "text"}
        value={field(props.name)}
        placeholder={props.placeholder}
        autocomplete="off"
        spellcheck={false}
        onInput={(e) => {
          setField(props.name, e.currentTarget.value);
          props.onInput?.(e.currentTarget.value);
        }}
        class={`h-9 w-full rounded-md bg-ink-900 px-3 text-[13px] text-ink-100 shadow-[inset_0_0_0_0.5px_var(--color-line)] transition-shadow outline-none placeholder:text-ink-600 focus:shadow-[inset_0_0_0_1px_var(--color-ember-500)] ${props.mono ? "font-mono text-[12px]" : ""}`}
      />
      <Show when={props.hint}>
        <span class="mt-1.5 block text-[12px] leading-4 text-ink-600">
          {props.hint}
        </span>
      </Show>
    </label>
  );
}

function CopyRow(props: { label: string; value: string }) {
  const [copied, setCopied] = createSignal(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(props.value);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = props.value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    showToast(ts("copied"));
    window.setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div class="mb-4">
      <span class="mb-1.5 block text-[13px] font-medium text-ink-200">
        {props.label}
      </span>
      <div class="flex gap-2">
        <div class="flex h-9 min-w-0 flex-1 items-center overflow-x-auto rounded-md bg-ink-900 px-3 font-mono text-[12px] whitespace-nowrap text-ink-200 shadow-[inset_0_0_0_0.5px_var(--color-line)]">
          {props.value}
        </div>
        <Btn onClick={copy} class={copied() ? "text-mint-400" : ""}>
          {copied() ? `✓ ${ts("copied")}` : ts("copy")}
        </Btn>
      </div>
    </div>
  );
}

function ErrorBanner() {
  const parts = () => state.error.split("\n--- server log ---\n");
  return (
    <Show when={state.error}>
      <div class="mb-5 flex items-start gap-4 rounded-lg bg-danger-bg px-4 py-3.5 shadow-[inset_0_0_0_0.5px_rgb(241_116_113/0.35)]">
        <div class="min-w-0 flex-1">
          <div class="text-[13px] font-semibold text-rose-400">
            {ts("errorTitle")}
          </div>
          <div class="mt-0.5 text-[13px] leading-5 break-words text-ink-200">
            {parts()[0]}
          </div>
          <Show when={parts()[1]}>
            <pre class="mt-2 max-h-40 overflow-auto rounded-md bg-ink-950/60 p-2.5 font-mono text-[11px] leading-4 whitespace-pre-wrap text-ink-400">
              {parts()[1]}
            </pre>
          </Show>
        </div>
        <Show when={state.errorRetry}>
          <Btn
            primary
            busy={state.busy}
            busyLabel={state.busyLabel || ts("waitingServer")}
            onClick={() => state.errorRetry?.()}
          >
            {ts("startAndRetry")}
          </Btn>
        </Show>
      </div>
    </Show>
  );
}

function GeminiFields(props: { prefix: string }) {
  return (
    <>
      <Field
        label={<code class="font-mono text-[12px]">__Secure-1PSID</code>}
        name={`${props.prefix}Psid`}
        mono
        placeholder="g.a000…"
      />
      <Field
        label={<code class="font-mono text-[12px]">__Secure-1PSIDTS</code>}
        name={`${props.prefix}Psidts`}
        mono
        placeholder="sidts-…"
      />
      <Field
        label={ts("accountLabelLabel")}
        name={`${props.prefix}Label`}
        placeholder={ts("accountLabelPlaceholder")}
      />
    </>
  );
}

/* ── Server start / retry machinery ────────────────────────────────────── */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function startAndWait(): Promise<boolean> {
  setState({ busy: true, busyLabel: ts("waitingServer") });
  try {
    await api.startServer();
  } catch {
    /* may already be starting; health poll decides */
  }
  const deadline = Date.now() + 60000;
  for (;;) {
    try {
      if (await api.serverHealth()) {
        setState("running", true);
        return true;
      }
    } catch {
      /* keep polling */
    }
    if (Date.now() >= deadline) return false;
    await sleep(1000);
  }
}

async function runServerAction(action: () => Promise<void>): Promise<void> {
  setState({ error: "", errorRetry: null });
  try {
    await action();
  } catch (err) {
    setState({
      busy: false,
      busyLabel: "",
      error: errMsg(err),
      errorRetry: async () => {
        const ok = await startAndWait();
        setState({ busy: false, busyLabel: "" });
        if (!ok) {
          setState({
            error: ts("serverTimeout"),
            errorRetry: () => runServerAction(action),
          });
          return;
        }
        await runServerAction(action);
      },
    });
  }
}

function fail(err: unknown) {
  setState({ busy: false, busyLabel: "", error: errMsg(err), errorRetry: null });
}

async function refreshAccounts() {
  if (!state.running) {
    setState("accounts", null);
    return;
  }
  try {
    const accounts = await api.listAccounts();
    setState("accounts", Array.isArray(accounts) ? accounts : []);
  } catch {
    setState("accounts", null);
  }
}

async function pollHealth(refreshAfter = false) {
  try {
    const ok = await api.serverHealth();
    const was = state.running;
    setState("running", !!ok);
    if (state.view === "main" && (was !== state.running || refreshAfter)) {
      if (state.running) void refreshAccounts();
      else setState("accounts", null);
    }
  } catch {
    /* keep last known state */
  }
}

function startPolling() {
  if (pollTimer) return;
  pollTimer = window.setInterval(() => {
    if (state.view === "main" && !state.busy) void pollHealth();
  }, 3000);
}

async function startFromUi() {
  setState({ error: "", errorRetry: null });
  const ok = await startAndWait();
  setState({ busy: false, busyLabel: "" });
  if (!ok) {
    setState({
      error: ts("serverTimeout"),
      errorRetry: async () => startFromUi(),
    });
  } else {
    void refreshAccounts();
  }
}

async function stopFromUi() {
  setState({ error: "", busy: true });
  try {
    await api.stopServer();
    setState({ busy: false, running: false, accounts: null });
  } catch (err) {
    fail(err);
  }
}

/* ── Chrome: title bar + sidebar ───────────────────────────────────────── */

function TitleBar() {
  const setLang = (lang: Lang) => {
    setState("lang", lang);
    document.documentElement.lang = lang;
    try {
      localStorage.setItem("omnibridge-lang", lang);
    } catch {
      /* ignore */
    }
  };
  return (
    <header class="flex h-11 shrink-0 items-center gap-3 border-b border-line-soft bg-ink-950 px-4 select-none">
      <div class="flex h-[22px] w-[22px] items-center justify-center rounded-[5px] bg-ember-500 shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.25)]">
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" aria-hidden="true">
          <path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2Z" fill="#fff" />
        </svg>
      </div>
      <span class="text-[13px] font-semibold tracking-[-0.01em]">OmniBridge</span>
      <span class="hidden text-[12px] text-ink-600 md:block">{ts("brandSub")}</span>
      <div class="flex-1" />
      <div
        class="flex rounded-md bg-ink-850 p-0.5 shadow-[inset_0_0_0_0.5px_var(--color-line-soft)]"
        role="group"
        aria-label="Language"
      >
        <For each={["bn", "en"] as Lang[]}>
          {(lang) => (
            <button
              type="button"
              onClick={() => setLang(lang)}
              class={`h-6 rounded-[5px] px-2.5 text-[12px] font-medium transition-colors ${
                state.lang === lang
                  ? "bg-ink-750 text-ink-100"
                  : "text-ink-400 hover:text-ink-100"
              }`}
            >
              {lang === "bn" ? "বাংলা" : "English"}
            </button>
          )}
        </For>
      </div>
      <span class="font-mono text-[11px] text-ink-600">v1.0.1</span>
    </header>
  );
}

function ServerPill() {
  return (
    <div class="flex items-center gap-2.5 rounded-lg bg-ink-850 px-3 py-2.5 shadow-[inset_0_0_0_0.5px_var(--color-line-soft)]">
      <span
        class={`h-2 w-2 shrink-0 rounded-full ${state.running ? "pulse-dot bg-mint-400" : "bg-ink-700"}`}
      />
      <div class="min-w-0 flex-1">
        <div class="truncate text-[12px] leading-4 font-medium text-ink-100">
          {state.running ? ts("serverRunning") : ts("serverStopped")}
        </div>
        <div class="font-mono text-[11px] leading-4 text-ink-600">
          127.0.0.1:{state.port}
        </div>
      </div>
      <Show when={state.view === "main"}>
        <Show
          when={state.running}
          fallback={
            <Btn primary onClick={() => void startFromUi()}>
              {ts("start")}
            </Btn>
          }
        >
          <Btn onClick={() => void stopFromUi()}>{ts("stop")}</Btn>
        </Show>
      </Show>
    </div>
  );
}

function Sidebar() {
  const navItems = () => [
    { id: "sec-dashboard", icon: "▦", label: ts("navDashboard") },
    { id: "sec-api", icon: "⌘", label: ts("navApi") },
    { id: "sec-accounts", icon: "◎", label: ts("navAccounts") },
    { id: "sec-add", icon: "+", label: ts("navAdd") },
  ];
  const go = (id: string) => {
    setState("navSection", id);
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <aside class="flex w-[248px] shrink-0 flex-col border-r border-line-soft bg-ink-900">
      <nav class="flex-1 overflow-y-auto px-3 py-4" aria-label="Navigation">
        <Switch>
          <Match when={state.view === "wizard"}>
            <div class="px-2 pb-2 text-[11px] font-semibold tracking-[0.08em] text-ink-600 uppercase">
              {ts("setupHeading")}
            </div>
            <For each={t("steps") as readonly string[]}>
              {(label, i) => (
                <div
                  class={`flex items-center gap-2.5 rounded-md px-2 py-[7px] text-[13px] ${
                    i() === state.wizardStep
                      ? "bg-ink-850 font-medium text-ink-100"
                      : i() < state.wizardStep
                        ? "text-ink-400"
                        : "text-ink-600"
                  }`}
                >
                  <span
                    class={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${
                      i() < state.wizardStep
                        ? "bg-mint-400 text-ink-950"
                        : i() === state.wizardStep
                          ? "bg-ember-500 text-white"
                          : "bg-ink-800 text-ink-400 shadow-[inset_0_0_0_0.5px_var(--color-line)]"
                    }`}
                  >
                    {i() < state.wizardStep ? "✓" : i() + 1}
                  </span>
                  <span class="truncate">{label}</span>
                </div>
              )}
            </For>
          </Match>
          <Match when={state.view === "main"}>
            <For each={navItems()}>
              {(item) => (
                <button
                  type="button"
                  onClick={() => go(item.id)}
                  class={`flex w-full items-center gap-2.5 rounded-md px-2 py-[7px] text-left text-[13px] transition-colors ${
                    state.navSection === item.id
                      ? "bg-ink-850 font-medium text-ink-100"
                      : "text-ink-400 hover:bg-ink-850/60 hover:text-ink-100"
                  }`}
                >
                  <span class="w-4 shrink-0 text-center text-[12px] text-ink-600">
                    {item.icon}
                  </span>
                  <span class="truncate">{item.label}</span>
                </button>
              )}
            </For>
          </Match>
        </Switch>
      </nav>
      <div class="p-3">
        <ServerPill />
      </div>
    </aside>
  );
}


/* ── Extension pairing (one-click account add) ─────────────────────────── */

const EXTENSION_URL =
  "https://github.com/sxrnumber16-crypto/omnibridge-hardened/releases";

function PairingPanel(props: { onPaired?: () => void }) {
  const [code, setCode] = createSignal("");
  const [secondsLeft, setSecondsLeft] = createSignal(0);
  const [paired, setPaired] = createSignal(false);
  const [loading, setLoading] = createSignal(false);
  let baseline = -1;
  let timer: number | undefined;

  const fetchCode = () => {
    setLoading(true);
    void runServerAction(async () => {
      const next = await api.startPairing();
      setCode(next);
      setSecondsLeft(300);
      setLoading(false);
      setState({ busy: false, busyLabel: "", running: true });
    }).finally(() => setLoading(false));
  };

  onMount(() => {
    fetchCode();
    timer = window.setInterval(async () => {
      setSecondsLeft((s) => Math.max(0, s - 1));
      if (paired()) return;
      try {
        const accounts = await api.listAccounts();
        const gemini = accounts.filter((a) => a.provider === "gemini").length;
        if (baseline < 0) {
          baseline = gemini;
        } else if (gemini > baseline) {
          setPaired(true);
          setState("accounts", accounts);
          showToast(ts("pairSuccess"));
          props.onPaired?.();
        }
      } catch {
        /* server may still be booting */
      }
    }, 3000);
  });
  onCleanup(() => window.clearInterval(timer));

  const mmss = () => {
    const s = secondsLeft();
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  const steps = () => [ts("pairStep1"), ts("pairStep2"), ts("pairStep3")];

  return (
    <div>
      <div class="mb-5 flex flex-col gap-2.5">
        <For each={steps()}>
          {(item, i) => (
            <div class="flex gap-3 text-[13px] leading-5 text-ink-300">
              <span class="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-ink-800 text-[10px] font-semibold text-ink-400 shadow-[inset_0_0_0_0.5px_var(--color-line)]">
                {i() + 1}
              </span>
              <div>{item}</div>
            </div>
          )}
        </For>
      </div>

      <Show
        when={!paired()}
        fallback={
          <div class="flex items-center gap-3 rounded-lg bg-success-bg px-4 py-3.5 shadow-[inset_0_0_0_0.5px_rgb(107_213_134/0.35)]">
            <span class="flex h-8 w-8 items-center justify-center rounded-full bg-mint-400 text-[15px] font-bold text-ink-950">
              ✓
            </span>
            <span class="text-[14px] font-semibold text-ink-100">
              {ts("pairSuccess")}
            </span>
          </div>
        }
      >
        <div class="rounded-lg bg-ink-900 px-5 py-4 text-center shadow-[inset_0_0_0_0.5px_var(--color-line-soft)]">
          <div class="text-[11px] font-semibold tracking-[0.08em] text-ink-600 uppercase">
            {ts("pairCodeLabel")}
          </div>
          <div class="mt-1 font-mono text-[40px] leading-[48px] font-semibold tracking-[0.3em] text-ink-100">
            <Show when={code()} fallback="······">
              {code()}
            </Show>
          </div>
          <div class="mt-1 flex items-center justify-center gap-3 text-[12px] text-ink-400">
            <Show
              when={secondsLeft() > 0}
              fallback={<span class="text-rose-400">{ts("pairExpired")}</span>}
            >
              <span>
                {ts("pairExpires")} <span class="font-mono">{mmss()}</span>
              </span>
            </Show>
            <button
              type="button"
              class="font-medium text-ember-400 hover:text-ember-300"
              onClick={fetchCode}
              disabled={loading()}
            >
              {ts("pairNewCode")}
            </button>
          </div>
        </div>
        <div class="mt-3 flex items-center gap-2 text-[12px] text-ink-400">
          <span class="spinner" /> {ts("pairWaiting")}
        </div>
      </Show>

      <div class="mt-4">
        <a
          href={EXTENSION_URL}
          target="_blank"
          rel="noreferrer"
          class="text-[13px] font-medium text-ember-400 hover:text-ember-300"
        >
          ↓ {ts("pairGetExtension")}
        </a>
      </div>
    </div>
  );
}

/* ── Wizard ────────────────────────────────────────────────────────────── */

function passwordScore(pw: string): number {
  let score = 0;
  if (pw.length >= 12) score++;
  if (pw.length >= 16) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return score;
}

function Wizard() {
  const step = () => state.wizardStep;

  const submitPassword = async () => {
    const pw = field("wizPassword");
    const pw2 = field("wizPassword2");
    if (pw.length < 12) {
      setState({ error: ts("passwordTooShort"), errorRetry: null });
      return;
    }
    if (pw !== pw2) {
      setState({ error: ts("passwordMismatch"), errorRetry: null });
      return;
    }
    setState({ error: "", errorRetry: null, busy: true, busyLabel: ts("settingUp") });
    try {
      await api.setup(pw);
      setState({ busy: false, busyLabel: "", wizardStep: 2 });
      void pollHealth();
    } catch (err) {
      /* Stay on the password step; show error incl. server log + retry. */
      setState({
        busy: false,
        busyLabel: "",
        error: errMsg(err),
        errorRetry: submitPassword,
      });
    }
  };

  const submitGemini = () => {
    const psid = field("wizPsid").trim();
    const psidts = field("wizPsidts").trim();
    const label = field("wizLabel").trim();
    if (!psid || !psidts) {
      setState({ error: ts("cookieRequired"), errorRetry: null });
      return;
    }
    setState({ busy: true, busyLabel: ts("addingAccount") });
    void runServerAction(async () => {
      await api.addGeminiAccount(psid, psidts, label);
      setState({
        busy: false,
        busyLabel: "",
        running: true,
        wizardStep: 3,
      });
      setField("wizPsid", "");
      setField("wizPsidts", "");
    });
  };

  const createWizardKey = () => {
    setState({ busy: true, busyLabel: ts("creatingKey") });
    void runServerAction(async () => {
      const key = await api.createApiKey("Desktop app");
      setState({ busy: false, busyLabel: "", running: true, wizardKey: key });
    });
  };

  const strength = () => passwordScore(field("wizPassword"));
  const strengthColors = ["#f17471", "#f17471", "#f2cf76", "#a2bcff", "#6bd586", "#6bd586"];
  const strengthLabel = () =>
    [
      ts("strengthWeak"),
      ts("strengthWeak"),
      ts("strengthFair"),
      ts("strengthGood"),
      ts("strengthStrong"),
      ts("strengthStrong"),
    ][strength()];

  return (
    <div class="view-enter mx-auto w-full max-w-[760px] px-8 py-10">
      <ErrorBanner />
      <Switch>
        <Match when={step() === 0}>
          <PageHead title={ts("welcomeTitle")} />
          <Card>
            <div class="px-5 py-4">
              <p class="text-[13px] leading-6 text-ink-300">{ts("welcomeBody")}</p>
            </div>
          </Card>
          <div class="mt-4 rounded-lg bg-warning-bg px-5 py-4 shadow-[inset_0_0_0_0.5px_rgb(242_207_118/0.3)]">
            <h3 class="text-[13px] font-semibold text-gold-400">{ts("warnTitle")}</h3>
            <p
              class="rich mt-1.5 text-[13px] leading-6 text-ink-200"
              innerHTML={ts("warnBody")}
            />
          </div>
          <div class="mt-6 flex justify-end">
            <Btn
              primary
              onClick={() => setState({ error: "", wizardStep: 1 })}
            >
              {ts("understand")} →
            </Btn>
          </div>
        </Match>

        <Match when={step() === 1}>
          <PageHead title={ts("passwordTitle")} sub={ts("passwordBody")} />
          <Card>
            <div class="px-5 py-5">
              <Field
                label={ts("passwordLabel")}
                name="wizPassword"
                type="password"
                hint={
                  <Show
                    when={field("wizPassword")}
                    fallback={ts("passwordHint")}
                  >
                    {strengthLabel()} · {field("wizPassword").length}/12+
                  </Show>
                }
              />
              <div class="-mt-2.5 mb-4 h-1 overflow-hidden rounded-full bg-ink-800">
                <div
                  class="h-full rounded-full transition-all duration-200"
                  style={{
                    width: field("wizPassword")
                      ? `${Math.max(12, strength() * 20)}%`
                      : "0%",
                    background: strengthColors[strength()],
                  }}
                />
              </div>
              <Field
                label={ts("passwordConfirmLabel")}
                name="wizPassword2"
                type="password"
              />
              <div class="mt-1 flex items-center">
                <Btn
                  ghost
                  disabled={state.busy}
                  onClick={() => setState({ error: "", wizardStep: 0 })}
                >
                  ← {ts("back")}
                </Btn>
                <div class="flex-1" />
                <Btn
                  primary
                  busy={state.busy}
                  busyLabel={ts("settingUp")}
                  onClick={() => void submitPassword()}
                >
                  {ts("next")} →
                </Btn>
              </div>
            </div>
          </Card>
        </Match>

        <Match when={step() === 2}>
          <PageHead title={ts("pairTitle")} sub={ts("pairBody")} />
          <Card>
            <div class="px-5 py-5">
              <PairingPanel
                onPaired={() => {
                  window.setTimeout(
                    () => setState({ error: "", wizardStep: 3 }),
                    1200,
                  );
                }}
              />
              <div class="mt-5 flex items-center">
                <Btn
                  ghost
                  disabled={state.busy}
                  onClick={() => setState({ error: "", wizardStep: 3 })}
                >
                  {ts("skip")}
                </Btn>
                <div class="flex-1" />
                <Btn
                  primary
                  onClick={() => setState({ error: "", wizardStep: 3 })}
                >
                  {ts("next")} →
                </Btn>
              </div>
            </div>
          </Card>

          <details class="group mt-4">
            <summary class="cursor-pointer list-none px-1 py-2 text-[13px] font-medium text-ink-400 select-none hover:text-ink-100">
              <span class="mr-1.5 inline-block transition-transform group-open:rotate-90">
                ›
              </span>
              {ts("manualCookieToggle")}
            </summary>
            <Card class="mt-2">
              <div class="px-5 py-5">
                <div class="mb-5 flex flex-col gap-2.5">
                  <For each={t("geminiGuide") as readonly string[]}>
                    {(item, i) => (
                      <div class="flex gap-3 text-[13px] leading-5 text-ink-300">
                        <span class="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-ink-800 text-[10px] font-semibold text-ink-400 shadow-[inset_0_0_0_0.5px_var(--color-line)]">
                          {i() + 1}
                        </span>
                        <div class="rich" innerHTML={item} />
                      </div>
                    )}
                  </For>
                </div>
                <GeminiFields prefix="wiz" />
                <div class="flex justify-end">
                  <Btn
                    primary
                    busy={state.busy}
                    busyLabel={ts("addingAccount")}
                    onClick={submitGemini}
                  >
                    {ts("addAccount")}
                  </Btn>
                </div>
              </div>
            </Card>
          </details>
        </Match>

        <Match when={step() === 3}>
          <PageHead title={ts("keyTitle")} sub={ts("keyBody")} />
          <Card>
            <div class="px-5 py-5">
              <CopyRow label={ts("baseUrlLabel")} value={baseUrl()} />
              <Show
                when={state.wizardKey}
                fallback={
                  <Btn
                    primary
                    busy={state.busy}
                    busyLabel={ts("creatingKey")}
                    onClick={createWizardKey}
                  >
                    {ts("createKey")}
                  </Btn>
                }
              >
                <CopyRow label={ts("apiKeyLabel")} value={state.wizardKey} />
                <p
                  class="rich text-[12px] leading-5 text-ink-400"
                  innerHTML={ts("keyHowTo")}
                />
                <p class="mt-2 text-[12px] leading-5 text-ink-600">
                  {ts("keyKeepSafe")}
                </p>
                <div class="mt-5 flex justify-end">
                  <Btn
                    primary
                    onClick={() => setState({ error: "", wizardStep: 4 })}
                  >
                    {ts("next")} →
                  </Btn>
                </div>
              </Show>
            </div>
          </Card>
        </Match>

        <Match when={step() === 4}>
          <Card>
            <div class="flex flex-col items-center px-8 py-12 text-center">
              <div class="flex h-12 w-12 items-center justify-center rounded-full bg-success-bg text-[20px] text-mint-400 shadow-[inset_0_0_0_0.5px_rgb(107_213_134/0.4)]">
                ✓
              </div>
              <h2 class="mt-4 text-[20px] font-semibold">{ts("doneTitle")}</h2>
              <p class="mt-2 max-w-[480px] text-[13px] leading-6 text-ink-400">
                {ts("doneBody")}
              </p>
              <Btn
                primary
                class="mt-6"
                onClick={() => {
                  setState({ view: "main", error: "" });
                  startPolling();
                  void refreshAccounts();
                }}
              >
                {ts("goMain")} →
              </Btn>
            </div>
          </Card>
        </Match>
      </Switch>
    </div>
  );
}

/* ── Dashboard ─────────────────────────────────────────────────────────── */

function avatarVariant(provider: string): string {
  if (provider === "gemini") return "blue";
  if (provider === "deepseek") return "purple";
  if (provider === "chatgpt") return "green";
  return "gray";
}

function Dashboard() {
  const [pairOpen, setPairOpen] = createSignal(false);
  const acctCount = () => (state.accounts ? state.accounts.length : null);
  const providers = () =>
    state.accounts
      ? new Set(state.accounts.map((a) => a.provider)).size
      : null;

  const createMainKey = () => {
    setState({ busy: true, busyLabel: ts("creatingKey") });
    void runServerAction(async () => {
      const key = await api.createApiKey("Desktop app");
      setState({ busy: false, busyLabel: "", running: true, mainKey: key });
    });
  };

  const addMainAccount = () => {
    const psid = field("mainPsid").trim();
    const psidts = field("mainPsidts").trim();
    const label = field("mainLabel").trim();
    if (!psid || !psidts) {
      setState({ error: ts("cookieRequired"), errorRetry: null });
      return;
    }
    setState({ busy: true, busyLabel: ts("addingAccount") });
    void runServerAction(async () => {
      await api.addGeminiAccount(psid, psidts, label);
      setState({ busy: false, busyLabel: "", running: true });
      setField("mainPsid", "");
      setField("mainPsidts", "");
      setField("mainLabel", "");
      void refreshAccounts();
      showToast(`${ts("addAccount")} ✓`);
    });
  };

  return (
    <div class="view-enter mx-auto w-full max-w-[760px] px-8 py-8">
      <PageHead title={ts("dashTitle")} sub={ts("dashSub")} />
      <ErrorBanner />

      {/* Hero status */}
      <Card id="sec-dashboard" class="scroll-mt-4">
        <div class="settings-row !border-b-0 px-5">
          <div class="settings-row-copy">
            <div class="flex items-center gap-2 text-[15px] font-semibold text-ink-100">
              <span
                class={`h-2 w-2 rounded-full ${state.running ? "pulse-dot bg-mint-400" : "bg-ink-700"}`}
              />
              {state.running ? ts("serverRunning") : ts("serverStopped")}
            </div>
            <div class="settings-row-desc">
              {state.running ? ts("serverRunningSub") : ts("serverStoppedSub")}{" "}
              <span class="font-mono text-[12px]">{baseUrl()}</span>
            </div>
          </div>
          <div class="settings-row-control gap-2">
            <Show
              when={state.running}
              fallback={
                <Btn
                  primary
                  busy={state.busy}
                  busyLabel={state.busyLabel || ts("starting")}
                  onClick={() => void startFromUi()}
                >
                  {ts("start")}
                </Btn>
              }
            >
              <Btn onClick={() => void api.openDashboard().catch(fail)}>
                {ts("openDashboard")}
              </Btn>
              <Btn danger disabled={state.busy} onClick={() => void stopFromUi()}>
                {ts("stop")}
              </Btn>
            </Show>
          </div>
        </div>
      </Card>

      {/* Stat tiles */}
      <div class="mt-4 grid grid-cols-3 gap-4">
        <For
          each={[
            { num: acctCount() ?? "—", label: ts("statAccounts"), mono: false },
            { num: providers() ?? "—", label: ts("statProviders"), mono: false },
            { num: state.port, label: ts("statPort"), mono: true },
          ]}
        >
          {(tile) => (
            <Card>
              <div class="px-5 py-4">
                <div
                  class={`text-[22px] leading-7 font-semibold text-ink-100 ${tile.mono ? "font-mono" : ""}`}
                >
                  {tile.num}
                </div>
                <div class="mt-0.5 text-[12px] text-ink-600">{tile.label}</div>
              </div>
            </Card>
          )}
        </For>
      </div>

      {/* API */}
      <GroupLabel id="sec-api">{ts("apiTitle")}</GroupLabel>
      <Card>
        <div class="px-5 py-5">
          <p class="mb-4 text-[13px] leading-5 text-ink-400">{ts("apiBody")}</p>
          <CopyRow label={ts("baseUrlLabel")} value={baseUrl()} />
          <Show when={state.mainKey}>
            <p class="mb-2 text-[12px] text-ink-400">{ts("yourNewKey")}</p>
            <CopyRow label={ts("apiKeyLabel")} value={state.mainKey} />
          </Show>
          <Btn
            busy={state.busy}
            busyLabel={ts("creatingKey")}
            onClick={createMainKey}
          >
            {ts("newKey")}
          </Btn>
        </div>
      </Card>

      {/* Accounts */}
      <GroupLabel id="sec-accounts">{ts("accountsTitle")}</GroupLabel>
      <div class="settings-list">
        <Show
          when={state.accounts && state.accounts.length > 0}
          fallback={
            <div class="flex flex-col items-center gap-2 py-10 text-center">
              <span class="text-[20px] text-ink-700">◎</span>
              <span class="text-[13px] text-ink-400">
                {state.accounts === null
                  ? state.running
                    ? ts("accountsLoadError")
                    : ts("serverStoppedSub")
                  : ts("noAccounts")}
              </span>
            </div>
          }
        >
          <For each={state.accounts ?? []}>
            {(acct) => (
              <div class="settings-row">
                <span
                  class="ob-avatar h-8 w-8 !text-[13px]"
                  data-variant={avatarVariant(acct.provider)}
                >
                  {(acct.provider || "?").charAt(0)}
                </span>
                <div class="settings-row-copy">
                  <div class="settings-row-title">{acct.label || acct.provider}</div>
                  <div class="truncate font-mono text-[11px] leading-4 text-ink-600">
                    {Object.entries(acct.credentials_masked ?? {})
                      .map(([k, v]) => `${k}: ${v}`)
                      .join("  ·  ")}
                  </div>
                </div>
                <span class="settings-row-control">
                  <span class="rounded-full bg-ink-800 px-2 py-0.5 text-[11px] font-medium text-ink-400 capitalize shadow-[inset_0_0_0_0.5px_var(--color-line)]">
                    {acct.provider}
                  </span>
                </span>
              </div>
            )}
          </For>
        </Show>
        <div class="settings-row">
          <div class="settings-row-copy">
            <div class="settings-row-desc">
              {ts("accountsTitle")} · {acctCount() ?? "—"}
            </div>
          </div>
          <div class="settings-row-control">
            <Btn onClick={() => void refreshAccounts()}>{ts("refresh")}</Btn>
          </div>
        </div>
      </div>

      {/* Add account */}
      <GroupLabel id="sec-add">{ts("addGeminiTitle")}</GroupLabel>
      <Card class="mb-4">
        <div class="settings-row !border-b-0 px-5">
          <div class="settings-row-copy">
            <div class="settings-row-title">{ts("pairTitle")}</div>
            <div class="settings-row-desc">{ts("pairBody")}</div>
          </div>
          <div class="settings-row-control">
            <Btn primary onClick={() => setPairOpen(true)}>
              {ts("dashPairBtn")}
            </Btn>
          </div>
        </div>
      </Card>
      <Card>
        <div class="px-5 py-5">
          <p class="mb-4 text-[13px] leading-5 text-ink-400">
            {ts("addGeminiBody")}
          </p>
          <GeminiFields prefix="main" />
          <div class="flex justify-end">
            <Btn
              primary
              busy={state.busy}
              busyLabel={ts("addingAccount")}
              onClick={addMainAccount}
            >
              {ts("addAccount")}
            </Btn>
          </div>
        </div>
      </Card>

      <Show when={pairOpen()}>
        <div
          class="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-6"
          onClick={() => setPairOpen(false)}
        >
          <div
            class="shadow-overlay w-full max-w-[560px] rounded-xl bg-ink-850 p-6 shadow-[inset_0_0_0_0.5px_var(--color-line-soft)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div class="mb-1 flex items-start">
              <h2 class="flex-1 text-[17px] font-semibold">{ts("pairTitle")}</h2>
              <Btn ghost onClick={() => setPairOpen(false)}>
                {ts("pairClose")}
              </Btn>
            </div>
            <p class="mb-4 text-[13px] leading-5 text-ink-400">{ts("pairBody")}</p>
            <PairingPanel onPaired={() => void refreshAccounts()} />
          </div>
        </div>
      </Show>

      <div class="mt-7 mb-2 text-center text-[12px] leading-5 text-ink-600">
        {ts("footerWarn")}
      </div>
    </div>
  );
}

/* ── Root ──────────────────────────────────────────────────────────────── */

export default function App() {
  onMount(() => {
    try {
      const saved = localStorage.getItem("omnibridge-lang");
      if (saved === "bn" || saved === "en") setState("lang", saved);
    } catch {
      /* ignore */
    }
    document.documentElement.lang = state.lang;

    api
      .getState()
      .then((s) => {
        setState({ port: s.port || 8000, running: !!s.running });
        if (s.configured) {
          setState("view", "main");
          startPolling();
          void pollHealth(true);
        } else {
          setState({ view: "wizard", wizardStep: mockStep || 0 });
        }
      })
      .catch((err) => {
        setState({ view: "main", error: errMsg(err) });
      });
  });

  onCleanup(() => {
    if (pollTimer) window.clearInterval(pollTimer);
  });

  createEffect(() => {
    document.title = "OmniBridge";
  });

  return (
    <div class="flex h-full flex-col bg-ink-950">
      <TitleBar />
      <div class="flex min-h-0 flex-1">
        <Sidebar />
        <main class="min-w-0 flex-1 overflow-y-auto bg-ink-900">
          <Switch>
            <Match when={state.view === "loading"}>
              <div class="mx-auto w-full max-w-[760px] px-8 py-10">
                <Card>
                  <div class="flex items-center gap-2.5 px-5 py-4 text-[13px] text-ink-400">
                    <span class="spinner" /> {ts("loading")}
                  </div>
                </Card>
              </div>
            </Match>
            <Match when={state.view === "wizard"}>
              <Wizard />
            </Match>
            <Match when={state.view === "main"}>
              <Dashboard />
            </Match>
          </Switch>
        </main>
      </div>
      <Show when={toast()}>
        <div class="shadow-overlay fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-ink-800 px-4 py-2 text-[13px] font-medium text-ink-100 shadow-[inset_0_0_0_0.5px_var(--color-line)]">
          ✓ {toast()}
        </div>
      </Show>
    </div>
  );
}
