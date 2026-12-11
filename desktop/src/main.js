"use strict";

/* OmniBridge desktop frontend — plain HTML/CSS/JS, no framework.
   Talks to the Rust side through window.__TAURI__.core.invoke. */

const STRINGS = {
  bn: {
    brandSub: "নিজের কম্পিউটারেই চলা AI API সার্ভার",
    loading: "লোড হচ্ছে…",
    noTauri: "এই পেজটি OmniBridge desktop app-এর ভেতরে খুলতে হবে।",
    copied: "কপি হয়েছে",
    copy: "কপি",
    next: "পরবর্তী",
    back: "পেছনে",
    skip: "এড়িয়ে যান",
    finish: "শেষ করুন",
    // Wizard: welcome
    welcomeTitle: "OmniBridge-এ স্বাগতম",
    welcomeBody:
      "OmniBridge আপনার Gemini অ্যাকাউন্টকে একটি API-তে পরিণত করে, যাতে Cursor, ForgeAgent-এর মতো টুলে সেটি ব্যবহার করা যায়। সার্ভারটি শুধু আপনার নিজের কম্পিউটারেই চলবে (127.0.0.1) — বাইরে থেকে কেউ ঢুকতে পারবে না।",
    warnTitle: "⚠ গুরুত্বপূর্ণ সতর্কতা — আগে পড়ুন",
    warnBody:
      "এটি অফিসিয়াল API নয়; এটি আপনার ওয়েব session cookie ব্যবহার করে, যা Google-এর Terms-এর বাইরে। ফলে যে অ্যাকাউন্ট ব্যবহার করবেন সেটি <strong>ban হয়ে যেতে পারে</strong>। তাই অবশ্যই একটি <strong>throwaway (অপ্রয়োজনীয়) Google অ্যাকাউন্ট</strong> ব্যবহার করুন — আপনার মূল অ্যাকাউন্ট কখনোই নয়। Cookie মানে প্রায় পুরো অ্যাকাউন্টের অ্যাক্সেস, তাই এই app ও এর ডেটা কারো সঙ্গে শেয়ার করবেন না।",
    understand: "বুঝেছি, শুরু করুন",
    // Wizard: password
    passwordTitle: "Admin password সেট করুন",
    passwordBody:
      "এই password দিয়ে আপনি dashboard-এ লগইন করবেন। কমপক্ষে ১২ অক্ষরের শক্ত password দিন।",
    passwordLabel: "Password",
    passwordConfirmLabel: "Password আবার লিখুন",
    passwordTooShort: "Password কমপক্ষে ১২ অক্ষরের হতে হবে।",
    passwordMismatch: "দুটি password মিলছে না।",
    settingUp: "সেটআপ হচ্ছে, সার্ভার চালু হচ্ছে…",
    // Wizard: gemini account
    geminiTitle: "Gemini অ্যাকাউন্ট যোগ করুন",
    geminiBody: "আপনার throwaway Google অ্যাকাউন্টের cookie দুটি এখানে বসান:",
    geminiGuide: [
      "ব্রাউজারে throwaway অ্যাকাউন্ট দিয়ে <code>gemini.google.com</code>-এ লগইন করুন।",
      "কীবোর্ডে <code>F12</code> চেপে DevTools খুলুন।",
      "উপরে <code>Application</code> ট্যাবে যান → বামে <code>Cookies</code> → <code>https://gemini.google.com</code> সিলেক্ট করুন।",
      "<code>__Secure-1PSID</code> নামের cookie-র Value কপি করে নিচের প্রথম ঘরে বসান।",
      "একইভাবে <code>__Secure-1PSIDTS</code>-এর Value দ্বিতীয় ঘরে বসান।",
    ],
    psidLabel: "__Secure-1PSID cookie",
    psidtsLabel: "__Secure-1PSIDTS cookie",
    accountLabelLabel: "নাম (ঐচ্ছিক)",
    accountLabelPlaceholder: "যেমন: আমার Gemini",
    addAccount: "অ্যাকাউন্ট যোগ করুন",
    addingAccount: "যোগ করা হচ্ছে…",
    cookieRequired: "দুটি cookie-ই বসাতে হবে।",
    // Wizard: api key
    keyTitle: "আপনার API তৈরি",
    keyBody:
      "নিচের ঠিকানা (Base URL) আর API key আপনার টুলে বসালেই কাজ শুরু হবে।",
    baseUrlLabel: "Base URL",
    apiKeyLabel: "API Key",
    createKey: "API key তৈরি করুন",
    creatingKey: "তৈরি হচ্ছে…",
    keyHowTo:
      "<strong>Cursor-এ:</strong> Settings → Models → OpenAI API Key-তে উপরের key বসান এবং Override OpenAI Base URL-এ Base URL বসান।<br><strong>ForgeAgent / অন্য টুলে:</strong> Custom/OpenAI-compatible provider হিসেবে Base URL ও key বসান। Model হিসেবে যেমন <code>gemini-2.5-flash</code> ব্যবহার করা যায়।",
    keyKeepSafe:
      "এই key টি কোথাও সেভ করে রাখুন। পরে দরকার হলে মূল screen থেকে নতুন key তৈরি করা যাবে।",
    // Wizard: done
    doneTitle: "সব তৈরি! 🎉",
    doneBody:
      "OmniBridge এখন চলছে। Window বন্ধ করলে app system tray-তে চলে যাবে এবং সার্ভার চলতে থাকবে। Tray icon থেকে আবার খোলা বা পুরোপুরি বন্ধ (Quit) করা যাবে।",
    goMain: "মূল screen-এ যান",
    // Main screen
    serverRunning: "সার্ভার চলছে",
    serverStopped: "সার্ভার বন্ধ আছে",
    start: "চালু করুন",
    stop: "বন্ধ করুন",
    openDashboard: "Dashboard খুলুন",
    starting: "চালু হচ্ছে…",
    stopping: "বন্ধ হচ্ছে…",
    accountsTitle: "অ্যাকাউন্টসমূহ",
    noAccounts: "এখনো কোনো অ্যাকাউন্ট যোগ করা হয়নি।",
    accountsLoadError: "অ্যাকাউন্টের তালিকা আনা যায়নি (সার্ভার চালু আছে তো?)।",
    refresh: "রিফ্রেশ",
    addGeminiTitle: "Gemini অ্যাকাউন্ট যোগ করুন",
    addGeminiBody:
      "Cookie পাওয়ার নিয়ম: gemini.google.com-এ throwaway অ্যাকাউন্টে লগইন → F12 → Application → Cookies → __Secure-1PSID ও __Secure-1PSIDTS-এর Value কপি করুন।",
    apiTitle: "API ব্যবহার",
    newKey: "নতুন API key তৈরি করুন",
    yourNewKey: "আপনার নতুন API key:",
    footerWarn:
      "⚠ মনে রাখুন: cookie দিয়ে চালালে অ্যাকাউন্ট ban-এর ঝুঁকি থাকে — সবসময় throwaway অ্যাকাউন্ট ব্যবহার করুন, মূল অ্যাকাউন্ট নয়।",
    errorPrefix: "সমস্যা হয়েছে: ",
  },
  en: {
    brandSub: "Your own local AI API server",
    loading: "Loading…",
    noTauri: "This page must be opened inside the OmniBridge desktop app.",
    copied: "Copied",
    copy: "Copy",
    next: "Next",
    back: "Back",
    skip: "Skip",
    finish: "Finish",
    welcomeTitle: "Welcome to OmniBridge",
    welcomeBody:
      "OmniBridge turns your Gemini account into an API you can use in tools like Cursor and ForgeAgent. The server runs only on your own computer (127.0.0.1) — nobody can reach it from outside.",
    warnTitle: "⚠ Important warning — read this first",
    warnBody:
      "This is not the official API; it uses your web session cookies, which is outside Google's Terms. The account you use <strong>can be banned</strong>. Always use a <strong>throwaway Google account</strong> — never your main account. A session cookie is effectively full account access, so never share this app's data with anyone.",
    understand: "I understand, let's start",
    passwordTitle: "Set an admin password",
    passwordBody:
      "You will use this password to log in to the dashboard. Use a strong password of at least 12 characters.",
    passwordLabel: "Password",
    passwordConfirmLabel: "Type the password again",
    passwordTooShort: "The password must be at least 12 characters.",
    passwordMismatch: "The two passwords do not match.",
    settingUp: "Setting up, starting the server…",
    geminiTitle: "Add your Gemini account",
    geminiBody: "Paste the two cookies from your throwaway Google account:",
    geminiGuide: [
      "Log in to <code>gemini.google.com</code> in your browser with the throwaway account.",
      "Press <code>F12</code> to open DevTools.",
      "Go to the <code>Application</code> tab → <code>Cookies</code> on the left → select <code>https://gemini.google.com</code>.",
      "Copy the Value of the <code>__Secure-1PSID</code> cookie into the first field below.",
      "Do the same with <code>__Secure-1PSIDTS</code> in the second field.",
    ],
    psidLabel: "__Secure-1PSID cookie",
    psidtsLabel: "__Secure-1PSIDTS cookie",
    accountLabelLabel: "Name (optional)",
    accountLabelPlaceholder: "e.g. My Gemini",
    addAccount: "Add account",
    addingAccount: "Adding…",
    cookieRequired: "Both cookies are required.",
    keyTitle: "Your API is ready",
    keyBody:
      "Put the Base URL and API key below into your tool and you are done.",
    baseUrlLabel: "Base URL",
    apiKeyLabel: "API Key",
    createKey: "Create API key",
    creatingKey: "Creating…",
    keyHowTo:
      "<strong>In Cursor:</strong> Settings → Models → paste the key as the OpenAI API Key and the Base URL as the Override OpenAI Base URL.<br><strong>In ForgeAgent / other tools:</strong> add a Custom/OpenAI-compatible provider with this Base URL and key. Use a model such as <code>gemini-2.5-flash</code>.",
    keyKeepSafe:
      "Save this key somewhere safe. You can always create a new one from the main screen.",
    doneTitle: "All set! 🎉",
    doneBody:
      "OmniBridge is now running. Closing this window sends the app to the system tray and the server keeps running. Use the tray icon to reopen it or fully quit.",
    goMain: "Go to the main screen",
    serverRunning: "Server is running",
    serverStopped: "Server is stopped",
    start: "Start",
    stop: "Stop",
    openDashboard: "Open Dashboard",
    starting: "Starting…",
    stopping: "Stopping…",
    accountsTitle: "Accounts",
    noAccounts: "No accounts added yet.",
    accountsLoadError: "Could not load accounts (is the server running?).",
    refresh: "Refresh",
    addGeminiTitle: "Add a Gemini account",
    addGeminiBody:
      "To get the cookies: log in to gemini.google.com with a throwaway account → F12 → Application → Cookies → copy the Values of __Secure-1PSID and __Secure-1PSIDTS.",
    apiTitle: "Using the API",
    newKey: "Create a new API key",
    yourNewKey: "Your new API key:",
    footerWarn:
      "⚠ Remember: using session cookies carries an account-ban risk — always use a throwaway account, never your main one.",
    errorPrefix: "Something went wrong: ",
  },
};

const state = {
  lang: "bn",
  view: "loading", // loading | wizard | main
  wizardStep: 0, // 0 welcome, 1 password, 2 gemini, 3 key, 4 done
  port: 8000,
  running: false,
  busy: false,
  error: "",
  wizardKey: "",
  mainKey: "",
  accounts: null, // null = not loaded / error
  fields: {}, // preserved input values across re-renders
};

let pollTimer = null;

function t(key) {
  return STRINGS[state.lang][key] || key;
}

function invoke(cmd, args) {
  if (!window.__TAURI__ || !window.__TAURI__.core) {
    return Promise.reject(new Error(t("noTauri")));
  }
  return window.__TAURI__.core.invoke(cmd, args || {});
}

function baseUrl() {
  return "http://127.0.0.1:" + state.port + "/v1";
}

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(function () {
    el.hidden = true;
  }, 1800);
}

function copyText(text) {
  function done() {
    toast(t("copied"));
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, function () {
      fallbackCopy(text);
      done();
    });
  } else {
    fallbackCopy(text);
    done();
  }
}

function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
  } catch (e) {
    /* ignore */
  }
  document.body.removeChild(ta);
}

/* Preserve typed input values before a re-render (e.g. language toggle). */
function collectFields() {
  document.querySelectorAll("[data-field]").forEach(function (el) {
    state.fields[el.getAttribute("data-field")] = el.value;
  });
}

function fieldVal(name) {
  return esc(state.fields[name] || "");
}

function errorHtml() {
  return state.error
    ? '<div class="error">' + esc(t("errorPrefix") + state.error) + "</div>"
    : "";
}

function copyRowHtml(label, value, id) {
  return (
    '<label class="field"><span>' + esc(label) + "</span></label>" +
    '<div class="copy-row"><div class="value mono" id="' + id + '">' +
    esc(value) +
    '</div><button type="button" class="btn" data-copy="' + esc(value) +
    '">' + esc(t("copy")) + "</button></div>"
  );
}

function stepsHtml() {
  let html = '<div class="steps">';
  for (let i = 0; i < 5; i++) {
    html += '<div class="dot' + (i <= state.wizardStep ? " done" : "") + '"></div>';
  }
  return html + "</div>";
}

function geminiFieldsHtml(prefix) {
  return (
    '<label class="field"><span>' + esc(t("psidLabel")) + "</span>" +
    '<input type="text" class="mono" data-field="' + prefix + 'Psid" value="' +
    fieldVal(prefix + "Psid") + '" autocomplete="off" spellcheck="false" /></label>' +
    '<label class="field"><span>' + esc(t("psidtsLabel")) + "</span>" +
    '<input type="text" class="mono" data-field="' + prefix + 'Psidts" value="' +
    fieldVal(prefix + "Psidts") + '" autocomplete="off" spellcheck="false" /></label>' +
    '<label class="field"><span>' + esc(t("accountLabelLabel")) + "</span>" +
    '<input type="text" data-field="' + prefix + 'Label" value="' +
    fieldVal(prefix + "Label") + '" placeholder="' +
    esc(t("accountLabelPlaceholder")) + '" /></label>'
  );
}

function renderWizard() {
  const app = document.getElementById("app");
  let html = stepsHtml() + errorHtml();
  const busy = state.busy ? " disabled" : "";

  if (state.wizardStep === 0) {
    html +=
      '<div class="card"><h1>' + esc(t("welcomeTitle")) + "</h1><p>" +
      esc(t("welcomeBody")) + "</p></div>" +
      '<div class="warn"><h3>' + esc(t("warnTitle")) + "</h3><p>" +
      t("warnBody") + "</p></div>" +
      '<div class="btn-row"><span class="spacer"></span>' +
      '<button type="button" class="btn btn-primary" id="wiz-understand">' +
      esc(t("understand")) + "</button></div>";
  } else if (state.wizardStep === 1) {
    html +=
      '<div class="card"><h1>' + esc(t("passwordTitle")) + "</h1><p class=\"muted\">" +
      esc(t("passwordBody")) + "</p>" +
      '<label class="field"><span>' + esc(t("passwordLabel")) + "</span>" +
      '<input type="password" data-field="wizPassword" value="' +
      fieldVal("wizPassword") + '" autocomplete="new-password" /></label>' +
      '<label class="field"><span>' + esc(t("passwordConfirmLabel")) + "</span>" +
      '<input type="password" data-field="wizPassword2" value="' +
      fieldVal("wizPassword2") + '" autocomplete="new-password" /></label>' +
      '<div class="btn-row"><button type="button" class="btn" id="wiz-back"' +
      busy + ">" + esc(t("back")) + '</button><span class="spacer"></span>' +
      '<button type="button" class="btn btn-primary" id="wiz-password-next"' +
      busy + ">" +
      (state.busy
        ? '<span class="spinner"></span> ' + esc(t("settingUp"))
        : esc(t("next"))) +
      "</button></div></div>";
  } else if (state.wizardStep === 2) {
    const guide = t("geminiGuide")
      .map(function (item) {
        return "<li>" + item + "</li>";
      })
      .join("");
    html +=
      '<div class="card"><h1>' + esc(t("geminiTitle")) + "</h1><p class=\"muted\">" +
      esc(t("geminiBody")) + '</p><ol class="guide">' + guide + "</ol>" +
      geminiFieldsHtml("wiz") +
      '<div class="btn-row"><button type="button" class="btn" id="wiz-skip"' +
      busy + ">" + esc(t("skip")) + '</button><span class="spacer"></span>' +
      '<button type="button" class="btn btn-primary" id="wiz-gemini-next"' +
      busy + ">" +
      (state.busy
        ? '<span class="spinner"></span> ' + esc(t("addingAccount"))
        : esc(t("addAccount"))) +
      "</button></div></div>";
  } else if (state.wizardStep === 3) {
    html +=
      '<div class="card"><h1>' + esc(t("keyTitle")) + "</h1><p class=\"muted\">" +
      esc(t("keyBody")) + "</p>" +
      copyRowHtml(t("baseUrlLabel"), baseUrl(), "wiz-base-url");
    if (state.wizardKey) {
      html +=
        copyRowHtml(t("apiKeyLabel"), state.wizardKey, "wiz-api-key") +
        "<p class=\"small\">" + t("keyHowTo") + "</p>" +
        '<p class="small muted">' + esc(t("keyKeepSafe")) + "</p>" +
        '<div class="btn-row"><span class="spacer"></span>' +
        '<button type="button" class="btn btn-primary" id="wiz-key-next">' +
        esc(t("next")) + "</button></div>";
    } else {
      html +=
        '<div class="btn-row"><button type="button" class="btn btn-primary" id="wiz-create-key"' +
        busy + ">" +
        (state.busy
          ? '<span class="spinner"></span> ' + esc(t("creatingKey"))
          : esc(t("createKey"))) +
        "</button></div>";
    }
    html += "</div>";
  } else {
    html +=
      '<div class="card"><h1>' + esc(t("doneTitle")) + "</h1><p>" +
      esc(t("doneBody")) + "</p>" +
      '<div class="btn-row"><span class="spacer"></span>' +
      '<button type="button" class="btn btn-primary" id="wiz-done">' +
      esc(t("goMain")) + "</button></div></div>";
  }

  app.innerHTML = html;
  bindCopyButtons();
  bindWizard();
}

function accountsHtml() {
  if (state.accounts === null) {
    return '<p class="muted">' + esc(t("accountsLoadError")) + "</p>";
  }
  if (!state.accounts.length) {
    return '<p class="muted">' + esc(t("noAccounts")) + "</p>";
  }
  return state.accounts
    .map(function (acct) {
      const masked = acct.credentials_masked || {};
      const maskedText = Object.keys(masked)
        .map(function (k) {
          return k + ": " + masked[k];
        })
        .join("  ·  ");
      return (
        '<div class="account"><span class="badge">' +
        esc(acct.provider || "") +
        '</span><div class="meta"><div class="label">' +
        esc(acct.label || "") +
        '</div><div class="masked mono">' +
        esc(maskedText) +
        "</div></div></div>"
      );
    })
    .join("");
}

function renderMain() {
  const app = document.getElementById("app");
  const busy = state.busy ? " disabled" : "";
  let html = errorHtml();

  html +=
    '<div class="card"><div class="status-line">' +
    '<span class="status-dot' + (state.running ? " running" : "") + '"></span>' +
    '<span class="status-text">' +
    esc(state.running ? t("serverRunning") : t("serverStopped")) +
    "</span></div>" +
    '<div class="btn-row">' +
    (state.running
      ? '<button type="button" class="btn btn-danger" id="btn-stop"' + busy +
        ">" + esc(t("stop")) + "</button>"
      : '<button type="button" class="btn btn-primary" id="btn-start"' + busy +
        ">" + esc(t("start")) + "</button>") +
    '<button type="button" class="btn" id="btn-dashboard"' +
    (state.running ? "" : " disabled") + ">" + esc(t("openDashboard")) +
    "</button></div></div>";

  html +=
    '<div class="card"><h2>' + esc(t("apiTitle")) + "</h2>" +
    copyRowHtml(t("baseUrlLabel"), baseUrl(), "main-base-url");
  if (state.mainKey) {
    html +=
      '<p class="small muted">' + esc(t("yourNewKey")) + "</p>" +
      copyRowHtml(t("apiKeyLabel"), state.mainKey, "main-api-key");
  }
  html +=
    '<div class="btn-row"><button type="button" class="btn" id="btn-new-key"' +
    busy + (state.running ? "" : " disabled") + ">" + esc(t("newKey")) +
    "</button></div></div>";

  html +=
    '<div class="card"><h2>' + esc(t("accountsTitle")) + "</h2>" +
    '<div id="accounts-list">' + accountsHtml() + "</div>" +
    '<div class="btn-row"><button type="button" class="btn" id="btn-refresh-accounts">' +
    esc(t("refresh")) + "</button></div></div>";

  html +=
    '<div class="card"><h2>' + esc(t("addGeminiTitle")) + "</h2>" +
    '<p class="muted small">' + esc(t("addGeminiBody")) + "</p>" +
    geminiFieldsHtml("main") +
    '<div class="btn-row"><span class="spacer"></span>' +
    '<button type="button" class="btn btn-primary" id="btn-add-account"' +
    busy + (state.running ? "" : " disabled") + ">" +
    (state.busy
      ? '<span class="spinner"></span> ' + esc(t("addingAccount"))
      : esc(t("addAccount"))) +
    "</button></div></div>";

  html += '<div class="footer-warn">' + esc(t("footerWarn")) + "</div>";

  app.innerHTML = html;
  bindCopyButtons();
  bindMain();
}

function render() {
  document.getElementById("brand-sub").textContent = t("brandSub");
  document.getElementById("lang-bn").classList.toggle("active", state.lang === "bn");
  document.getElementById("lang-en").classList.toggle("active", state.lang === "en");
  document.documentElement.lang = state.lang;
  if (state.view === "wizard") {
    renderWizard();
  } else if (state.view === "main") {
    renderMain();
  } else {
    document.getElementById("app").innerHTML =
      '<div class="card"><p class="muted">' + esc(t("loading")) + "</p></div>";
  }
}

function bindCopyButtons() {
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      copyText(btn.getAttribute("data-copy"));
    });
  });
}

function on(id, handler) {
  const el = document.getElementById(id);
  if (el) el.addEventListener("click", handler);
}

function fail(err) {
  state.busy = false;
  state.error = err && err.message ? err.message : String(err);
  render();
}

function bindWizard() {
  on("wiz-understand", function () {
    state.error = "";
    state.wizardStep = 1;
    render();
  });
  on("wiz-back", function () {
    collectFields();
    state.error = "";
    state.wizardStep = 0;
    render();
  });
  on("wiz-password-next", function () {
    collectFields();
    const pw = state.fields.wizPassword || "";
    const pw2 = state.fields.wizPassword2 || "";
    if (pw.length < 12) {
      state.error = t("passwordTooShort");
      render();
      return;
    }
    if (pw !== pw2) {
      state.error = t("passwordMismatch");
      render();
      return;
    }
    state.error = "";
    state.busy = true;
    render();
    invoke("setup", { password: pw })
      .then(function () {
        state.busy = false;
        state.running = true;
        state.wizardStep = 2;
        render();
      })
      .catch(fail);
  });
  on("wiz-skip", function () {
    state.error = "";
    state.wizardStep = 3;
    render();
  });
  on("wiz-gemini-next", function () {
    collectFields();
    const psid = (state.fields.wizPsid || "").trim();
    const psidts = (state.fields.wizPsidts || "").trim();
    const label = (state.fields.wizLabel || "").trim();
    if (!psid || !psidts) {
      state.error = t("cookieRequired");
      render();
      return;
    }
    state.error = "";
    state.busy = true;
    render();
    invoke("add_gemini_account", { psid: psid, psidts: psidts, label: label })
      .then(function () {
        state.busy = false;
        state.fields.wizPsid = "";
        state.fields.wizPsidts = "";
        state.wizardStep = 3;
        render();
      })
      .catch(fail);
  });
  on("wiz-create-key", function () {
    state.error = "";
    state.busy = true;
    render();
    invoke("create_api_key", { label: "Desktop app" })
      .then(function (key) {
        state.busy = false;
        state.wizardKey = key;
        render();
      })
      .catch(fail);
  });
  on("wiz-key-next", function () {
    state.error = "";
    state.wizardStep = 4;
    render();
  });
  on("wiz-done", function () {
    state.view = "main";
    state.error = "";
    render();
    startPolling();
    refreshAccounts();
  });
}

function refreshAccounts() {
  if (!state.running) {
    state.accounts = null;
    if (state.view === "main") render();
    return;
  }
  invoke("list_accounts")
    .then(function (accounts) {
      state.accounts = Array.isArray(accounts) ? accounts : [];
      if (state.view === "main") {
        collectFields();
        render();
      }
    })
    .catch(function () {
      state.accounts = null;
      if (state.view === "main") {
        collectFields();
        render();
      }
    });
}

function bindMain() {
  on("btn-start", function () {
    state.error = "";
    state.busy = true;
    render();
    invoke("start_server")
      .then(function () {
        state.busy = false;
        return pollHealth(true);
      })
      .catch(fail);
  });
  on("btn-stop", function () {
    state.error = "";
    state.busy = true;
    render();
    invoke("stop_server")
      .then(function () {
        state.busy = false;
        state.running = false;
        state.accounts = null;
        render();
      })
      .catch(fail);
  });
  on("btn-dashboard", function () {
    invoke("open_dashboard").catch(fail);
  });
  on("btn-new-key", function () {
    state.error = "";
    state.busy = true;
    render();
    invoke("create_api_key", { label: "Desktop app" })
      .then(function (key) {
        state.busy = false;
        state.mainKey = key;
        render();
      })
      .catch(fail);
  });
  on("btn-refresh-accounts", function () {
    refreshAccounts();
  });
  on("btn-add-account", function () {
    collectFields();
    const psid = (state.fields.mainPsid || "").trim();
    const psidts = (state.fields.mainPsidts || "").trim();
    const label = (state.fields.mainLabel || "").trim();
    if (!psid || !psidts) {
      state.error = t("cookieRequired");
      render();
      return;
    }
    state.error = "";
    state.busy = true;
    render();
    invoke("add_gemini_account", { psid: psid, psidts: psidts, label: label })
      .then(function () {
        state.busy = false;
        state.fields.mainPsid = "";
        state.fields.mainPsidts = "";
        state.fields.mainLabel = "";
        render();
        refreshAccounts();
      })
      .catch(fail);
  });
}

function pollHealth(refreshAfter) {
  return invoke("server_health")
    .then(function (ok) {
      const was = state.running;
      state.running = !!ok;
      if (state.view === "main" && (was !== state.running || refreshAfter)) {
        collectFields();
        render();
        if (state.running) refreshAccounts();
      }
    })
    .catch(function () {
      /* keep last known state */
    });
}

function startPolling() {
  if (pollTimer) return;
  pollTimer = setInterval(function () {
    if (state.view === "main") pollHealth(false);
  }, 3000);
}

function setLang(lang) {
  collectFields();
  state.lang = lang;
  try {
    localStorage.setItem("omnibridge-lang", lang);
  } catch (e) {
    /* ignore */
  }
  render();
}

function init() {
  try {
    const saved = localStorage.getItem("omnibridge-lang");
    if (saved === "bn" || saved === "en") state.lang = saved;
  } catch (e) {
    /* ignore */
  }
  document.getElementById("lang-bn").addEventListener("click", function () {
    setLang("bn");
  });
  document.getElementById("lang-en").addEventListener("click", function () {
    setLang("en");
  });

  render();

  invoke("get_state")
    .then(function (s) {
      state.port = s.port || 8000;
      state.running = !!s.running;
      if (s.configured) {
        state.view = "main";
        render();
        startPolling();
        pollHealth(true);
      } else {
        state.view = "wizard";
        state.wizardStep = 0;
        render();
      }
    })
    .catch(function (err) {
      state.view = "main";
      state.error = err && err.message ? err.message : String(err);
      render();
    });
}

document.addEventListener("DOMContentLoaded", init);
