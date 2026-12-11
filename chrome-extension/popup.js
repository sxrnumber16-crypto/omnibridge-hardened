// OmniBridge extension popup — one-click pairing + send.
// Talks only to the local OmniBridge server (127.0.0.1:8000) via the
// background service worker. Bangla by default, English toggle.

const STRINGS = {
  bn: {
    brandSub: "এক ক্লিকে অ্যাকাউন্ট যোগ করুন",
    serverTitle: "OmniBridge সার্ভার",
    serverUp: "চলছে (127.0.0.1:8000)",
    serverDown: "চলছে না — আগে OmniBridge app চালু করুন",
    loggedIn: "লগইন আছে ✓",
    notLoggedIn: "লগইন নেই — ব্রাউজারে লগইন করুন",
    pairTitle: "App-এর সঙ্গে Connect করুন",
    pairSub:
      "OmniBridge app-এ দেখানো ৬ সংখ্যার pairing code-টা এখানে বসান। Code-টা ৫ মিনিটের জন্য কাজ করবে।",
    connect: "Connect করুন",
    connecting: "Connect হচ্ছে…",
    pairBadCode: "Code-টা ঠিক নয় বা মেয়াদ শেষ। App থেকে নতুন code নিন।",
    pairUnreachable:
      "সার্ভারে পৌঁছানো যাচ্ছে না। OmniBridge app চালু আছে কিনা দেখুন।",
    pairNeedCode: "৬ সংখ্যার code-টা বসান।",
    paired: "Connect হয়েছে! এখন নিচের বাটনে পাঠান।",
    send: "OmniBridge-এ পাঠাও",
    sending: "পাঠানো হচ্ছে…",
    sentOk: "পাঠানো হয়েছে ✓ App-এ অ্যাকাউন্ট দেখা যাবে।",
    sentPartial: "একটি অ্যাকাউন্ট পাঠানো হয়েছে। অন্যটিতে লগইন আছে কিনা দেখুন।",
    sentFail:
      "পাঠানো যায়নি। সার্ভার চলছে কিনা আর Gemini-তে লগইন আছে কিনা দেখুন।",
    autoTitle: "স্বয়ংক্রিয়ভাবে পাঠাও",
    autoDesc: "Cookie বদলালেই নিজে থেকে পাঠিয়ে দেবে",
    autoOffer: "ভালো! এখন থেকে স্বয়ংক্রিয়ভাবে পাঠাতে চাইলে উপরের switch-টা চালু করুন।",
    lastTitle: "শেষ পাঠানো",
    never: "এখনো পাঠানো হয়নি",
    disconnect: "Disconnect",
    foot: "শুধু আপনার নিজের কম্পিউটারের সার্ভারেই পাঠানো হয়। Throwaway অ্যাকাউন্ট ব্যবহার করুন।",
  },
  en: {
    brandSub: "Add your account in one click",
    serverTitle: "OmniBridge server",
    serverUp: "Running (127.0.0.1:8000)",
    serverDown: "Not running — start the OmniBridge app first",
    loggedIn: "Logged in ✓",
    notLoggedIn: "Not logged in — log in in your browser",
    pairTitle: "Connect to the app",
    pairSub:
      "Type the 6-digit pairing code shown in the OmniBridge app. The code works for 5 minutes.",
    connect: "Connect",
    connecting: "Connecting…",
    pairBadCode: "That code is wrong or expired. Get a new code from the app.",
    pairUnreachable:
      "Could not reach the server. Make sure the OmniBridge app is running.",
    pairNeedCode: "Enter the 6-digit code.",
    paired: "Connected! Now press the button below to send.",
    send: "Send to OmniBridge",
    sending: "Sending…",
    sentOk: "Sent ✓ The account will appear in the app.",
    sentPartial: "One account was sent. Check the other login.",
    sentFail:
      "Could not send. Check the server is running and you are logged in to Gemini.",
    autoTitle: "Send automatically",
    autoDesc: "Sends by itself whenever cookies change",
    autoOffer: "Nice! Turn on the switch above to send automatically from now on.",
    lastTitle: "Last sent",
    never: "Not sent yet",
    disconnect: "Disconnect",
    foot: "Sent only to the server on your own computer. Use a throwaway account.",
  },
};

let lang = "bn";
let status = null;
let justSent = false;

const $ = (id) => document.getElementById(id);
const t = (key) => STRINGS[lang][key] || key;

function sendMessage(msg) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, (res) => {
      void chrome.runtime.lastError;
      resolve(res || {});
    });
  });
}

function setMsg(id, text, kind) {
  const el = $(id);
  el.textContent = text || "";
  el.className = "msg" + (text ? " " + kind : "");
}

function render() {
  document.documentElement.lang = lang;
  $("lang-bn").classList.toggle("active", lang === "bn");
  $("lang-en").classList.toggle("active", lang === "en");
  $("brand-sub").textContent = t("brandSub");
  $("st-server-title").textContent = t("serverTitle");
  $("pair-title").textContent = t("pairTitle");
  $("pair-sub").textContent = t("pairSub");
  $("btn-connect").textContent = t("connect");
  $("btn-send").innerHTML = justSent
    ? '<span class="check-pop">✓</span> ' + t("send")
    : t("send");
  $("auto-title").textContent = t("autoTitle");
  $("auto-desc").textContent = t("autoDesc");
  $("last-title").textContent = t("lastTitle");
  $("btn-disconnect").textContent = t("disconnect");
  $("foot").textContent = t("foot");

  if (!status) return;
  $("dot-server").className = "dot" + (status.serverUp ? " on" : " warn");
  $("st-server-desc").textContent = status.serverUp
    ? t("serverUp")
    : t("serverDown");
  $("dot-gemini").className =
    "dot" + (status.gemini.loggedIn ? " on" : " warn");
  $("st-gemini-desc").textContent = status.gemini.loggedIn
    ? t("loggedIn")
    : t("notLoggedIn");
  $("dot-chatgpt").className =
    "dot" + (status.chatgpt.loggedIn ? " on" : "");
  $("st-chatgpt-desc").textContent = status.chatgpt.loggedIn
    ? t("loggedIn")
    : t("notLoggedIn");

  $("pair-section").hidden = status.paired;
  $("send-section").hidden = !status.paired;
  $("auto-switch").setAttribute(
    "aria-checked",
    status.autoSyncEnabled ? "true" : "false",
  );
  $("last-desc").textContent = status.lastSyncTime
    ? new Date(status.lastSyncTime).toLocaleString(
        lang === "bn" ? "bn-BD" : "en-GB",
      )
    : t("never");
}

async function refresh() {
  status = await sendMessage({ action: "check_status" });
  render();
}

document.addEventListener("DOMContentLoaded", async () => {
  const stored = await chrome.storage.local.get({ lang: "bn" });
  if (stored.lang === "bn" || stored.lang === "en") lang = stored.lang;

  $("lang-bn").addEventListener("click", () => setLang("bn"));
  $("lang-en").addEventListener("click", () => setLang("en"));
  function setLang(next) {
    lang = next;
    chrome.storage.local.set({ lang: next });
    render();
  }

  const codeInput = $("pair-code");
  codeInput.addEventListener("input", () => {
    codeInput.value = codeInput.value.replace(/\D/g, "").slice(0, 6);
  });
  codeInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("btn-connect").click();
  });

  $("btn-connect").addEventListener("click", async () => {
    const code = codeInput.value.trim();
    if (code.length !== 6) {
      setMsg("pair-msg", t("pairNeedCode"), "err");
      return;
    }
    const btn = $("btn-connect");
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> ' + t("connecting");
    setMsg("pair-msg", "", "");
    const res = await sendMessage({ action: "pair", code });
    btn.disabled = false;
    btn.textContent = t("connect");
    if (res.success) {
      codeInput.value = "";
      await refresh();
      setMsg("send-msg", t("paired"), "ok");
    } else if (res.error === "unreachable" || res.status === 0) {
      setMsg("pair-msg", t("pairUnreachable"), "err");
    } else {
      setMsg("pair-msg", t("pairBadCode"), "err");
    }
  });

  $("btn-send").addEventListener("click", async () => {
    const btn = $("btn-send");
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> ' + t("sending");
    setMsg("send-msg", "", "");
    const res = await sendMessage({ action: "manual_sync" });
    btn.disabled = false;
    if (res.success) {
      justSent = true;
      const both = res.results && res.results.gemini && res.results.chatgpt;
      const one =
        res.results && (res.results.gemini || res.results.chatgpt);
      setMsg(
        "send-msg",
        both || one ? t("sentOk") : t("sentPartial"),
        "ok",
      );
      if (status && !status.autoSyncEnabled) {
        setMsg("send-msg", t("sentOk") + " " + t("autoOffer"), "ok");
      }
    } else {
      justSent = false;
      setMsg("send-msg", t("sentFail"), "err");
    }
    await refresh();
    window.setTimeout(() => {
      justSent = false;
      render();
    }, 2500);
  });

  $("auto-switch").addEventListener("click", async () => {
    const next = !(status && status.autoSyncEnabled);
    await chrome.storage.local.set({ autoSyncEnabled: next });
    if (status) status.autoSyncEnabled = next;
    render();
  });

  $("btn-disconnect").addEventListener("click", async () => {
    await chrome.storage.local.set({
      apiKey: "",
      autoSyncEnabled: false,
      lastSyncTime: null,
      syncStatus: null,
    });
    chrome.action.setBadgeText({ text: "" });
    setMsg("send-msg", "", "");
    await refresh();
  });

  render();
  await refresh();
});
