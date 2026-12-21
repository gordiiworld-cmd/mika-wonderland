(() => {
  const pixelId = "2417571032324090";
  const page = document.currentScript.dataset.page;
  const session = page === "confirmation" ? new URLSearchParams(location.hash.slice(1)).get("session") : null;
  if (session) history.replaceState(null, "", location.pathname + location.search);

  if (!/^\d{10,20}$/.test(pixelId) || !["newstoryevent.com", "www.newstoryevent.com"].includes(location.hostname)) return;
  if (navigator.globalPrivacyControl || navigator.doNotTrack === "1") return;

  const choiceKey = "newstory-marketing";
  const ui = document.createElement("aside");
  ui.className = "marketing-choice";
  ui.setAttribute("aria-label", "Advertising preferences");
  document.body.append(ui);

  function button(label, action) {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = label;
    element.onclick = action;
    ui.append(element);
  }

  let allowed = false;
  let started = false;
  function choose(accept) {
    allowed = accept;
    try { localStorage.setItem(choiceKey, accept ? "yes" : "no"); } catch {}
    ui.replaceChildren();
    button("Ad preferences", promptChoice);
    if (!accept) {
      try { sessionStorage.removeItem("newstory-campaign"); } catch {}
      if (started) window.fbq("consent", "revoke");
      return;
    }
    if (started) {
      window.fbq("consent", "grant");
      return;
    }
    started = true;
    startPixel();
  }

  function promptChoice() {
    ui.replaceChildren();
    const text = document.createElement("p");
    text.textContent = "For adults: May we use Meta Pixel to measure ads? Meta receives browsing and purchase activity and may use cookies. You can change this choice anytime.";
    ui.append(text);
    button("Decline", () => choose(false));
    button("Allow", () => choose(true));
  }

  const product = { content_ids: ["mr_hush"], content_type: "product", content_name: "Mr. Hush" };
  function campaignParameters() {
    let params = new URLSearchParams(location.search);
    if (![...params.keys()].some(key => key.startsWith("utm_"))) {
      try { params = new URLSearchParams(sessionStorage.getItem("newstory-campaign") || ""); } catch {}
    }
    const campaign = {};
    for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
      const value = params.get(key);
      if (value && /^[a-z0-9_-]{1,100}$/i.test(value)) campaign[key] = value;
    }
    try {
      sessionStorage.setItem("newstory-campaign", new URLSearchParams(campaign).toString());
    } catch {}
    return campaign;
  }

  function startPixel() {
    const campaign = campaignParameters();
    Object.assign(product, campaign);
    function fbq(...args) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue.push(args);
    }
    window.fbq = window._fbq = fbq;
    fbq.queue = [];
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.push = fbq;
    fbq("set", "autoConfig", false, pixelId);
    fbq("init", pixelId);
    fbq("track", "PageView", campaign);
    if (page === "product") fbq("track", "ViewContent", product);
    if (page === "calendar") {
      const checkout = document.getElementById("checkout");
      checkout.addEventListener("click", () => {
        if (!allowed || !checkout.href) return;
        const target = new URL(checkout.href);
        for (const [key, value] of Object.entries(campaign)) target.searchParams.set(key, value);
        checkout.href = target.href;
        fbq("track", "InitiateCheckout", product);
      });
    }
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    script.onload = () => {
      if (session && fbq.callMethod) sendPurchase().catch(() => {});
    };
    document.head.append(script);
  }

  async function sendPurchase() {
    for (const delay of [0, 1000, 2000, 4000, 8000, 15000]) {
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      if (!allowed) return;
      const response = await fetch("/quest-conversion", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session }),
      });
      if (response.status === 202) continue;
      if (response.status !== 200 || !allowed) return;
      const { value, currency, eventID } = await response.json();
      if (allowed) window.fbq("track", "Purchase", { ...product, value, currency }, { eventID });
      return;
    }
  }

  let saved;
  try { saved = localStorage.getItem(choiceKey); } catch {}
  if (saved === "yes" || saved === "no") choose(saved === "yes");
  else promptChoice();
})();
