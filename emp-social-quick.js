(function(){
  if (window.__EMP_SOCIAL_QUICK_LOADED__) return;
  window.__EMP_SOCIAL_QUICK_LOADED__ = true;

  const STORE_KEY = "emperor_social_links_v1";
  const PLATFORMS = [
    { match: "Facebook", key: "facebook", label: "Facebook", placeholder: "https://www.facebook.com/yourpage" },
    { match: "Instagram", key: "instagram", label: "Instagram", placeholder: "https://www.instagram.com/yourpage" },
    { match: "WhatsApp", key: "whatsapp", label: "WhatsApp", placeholder: "https://wa.me/9677XXXXXXXX" },
    { match: "X (Twitter)", key: "x", label: "X (Twitter)", placeholder: "https://x.com/yourpage" }
  ];

  function loadLinks(){
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || "{}") || {}; } catch (_) { return {}; }
  }
  function saveLinks(obj){
    try { localStorage.setItem(STORE_KEY, JSON.stringify(obj)); } catch (_) {}
  }

  function safeUrl(u){
    u = String(u || "").trim();
    if (!u) return "";
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    try { const p = new URL(u); return (p.protocol === "https:" || p.protocol === "http:") ? p.href : ""; } catch (_) { return ""; }
  }

  function initCards(){
    const links = loadLinks();
    document.querySelectorAll(".mkt-channel-card").forEach(card => {
      if (card.dataset.empSocialInit) return;
      const text = card.textContent || "";
      const plat = PLATFORMS.find(p => text.includes(p.match));
      if (!plat) return;
      card.dataset.empSocialInit = "1";
      card.style.flexDirection = "column";
      card.style.alignItems = "stretch";
      card.style.gap = "8px";

      const topRow = document.createElement("div");
      topRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap";
      while (card.firstChild) topRow.appendChild(card.firstChild);
      card.appendChild(topRow);

      const pill = topRow.querySelector(".mkt-pill");

      const ctrl = document.createElement("div");
      ctrl.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;align-items:center";
      ctrl.innerHTML = `
        <input type="url" dir="ltr" placeholder="${plat.placeholder}" value="${links[plat.key] || ""}"
          style="flex:1;min-width:170px;padding:7px 9px;border:1px solid #d5cfc4;border-radius:8px;font:inherit;font-size:.78rem;background:#fff;color:#172b36">
        <button type="button" data-act="save" style="padding:7px 10px;border:1px solid #172b36;background:#172b36;color:#fff;border-radius:8px;font:inherit;font-size:.75rem;font-weight:800;cursor:pointer">حفظ</button>
        <button type="button" data-act="open" style="padding:7px 10px;border:1px solid #1d6b45;background:#e7f3ed;color:#176b49;border-radius:8px;font:inherit;font-size:.75rem;font-weight:800;cursor:pointer">فتح الصفحة ↗</button>
      `;
      card.appendChild(ctrl);

      const inp = ctrl.querySelector("input");
      function refreshBadge(){
        const cur = safeUrl(loadLinks()[plat.key]);
        if (!pill) return;
        if (cur) {
          pill.textContent = "رابط الصفحة محفوظ";
          pill.className = "mkt-pill ok";
        } else {
          pill.textContent = "أضف رابط الصفحة";
          pill.className = "mkt-pill warn";
        }
      }
      refreshBadge();

      ctrl.querySelector('[data-act="save"]').addEventListener("click", () => {
        const clean = safeUrl(inp.value);
        const cur = loadLinks();
        if (clean) {
          cur[plat.key] = clean;
          inp.value = clean;
        } else {
          delete cur[plat.key];
          inp.value = "";
        }
        saveLinks(cur);
        refreshBadge();
      });

      ctrl.querySelector('[data-act="open"]').addEventListener("click", () => {
        const clean = safeUrl(inp.value || loadLinks()[plat.key]);
        if (!clean) {
          inp.focus();
          inp.style.borderColor = "#b45309";
          setTimeout(() => { inp.style.borderColor = "#d5cfc4"; }, 1800);
          return;
        }
        window.open(clean, "_blank", "noopener,noreferrer");
      });
    });
  }

  function initQuickShare(){
    const form = document.getElementById("mktPostForm");
    if (!form || form.dataset.empShareInit) return;
    form.dataset.empShareInit = "1";

    const box = document.createElement("div");
    box.style.cssText = "margin-top:12px;padding:12px;border:1.5px solid #d7b46a;background:#fffaf0;border-radius:12px";
    box.innerHTML = `
      <div style="font-weight:800;font-size:.86rem;color:#172b36;margin-bottom:4px">🚀 نشر / مشاركة سريعة مباشرة الآن (بدون انتظار موافقة Meta API)</div>
      <div style="font-size:.76rem;color:#5c4d2d;margin-bottom:8px;line-height:1.5">
        اختر صورة المنشور واضغط «مشاركة الصورة والنص»: على الجوال تُرسل مباشرة لتطبيق فيسبوك أو إنستجرام أو واتساب، وعلى الكمبيوتر يُنسخ النص وتُفتح صفحتك فوراً.
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
        <input id="empShareImg" type="file" accept="image/*" style="font:inherit;font-size:.78rem">
        <button type="button" id="empShareNow" style="padding:8px 14px;border:none;border-radius:9px;background:#172b36;color:#fff;font:inherit;font-size:.8rem;font-weight:800;cursor:pointer">📤 مشاركة الصورة والنص</button>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
        ${PLATFORMS.map(p => `<button type="button" data-open-plat="${p.key}" style="padding:6px 10px;border:1px solid #d5cfc4;background:#fff;color:#172b36;border-radius:8px;font:inherit;font-size:.74rem;font-weight:800;cursor:pointer">نسخ النص وفتح ${p.label} ↗</button>`).join("")}
      </div>
      <div id="empShareStatus" style="font-size:.76rem;font-weight:700;color:#176b49;margin-top:6px"></div>
    `;
    form.appendChild(box);

    const status = box.querySelector("#empShareStatus");
    const imgInp = box.querySelector("#empShareImg");

    function getCaption(){
      const t = (document.getElementById("mktTitle")?.value || "").trim();
      const b = (document.getElementById("mktBody")?.value || "").trim();
      return t && b ? (t + "\n\n" + b) : (b || t);
    }

    async function copyText(txt){
      if (!txt) return false;
      try { await navigator.clipboard.writeText(txt); return true; } catch (_) { return false; }
    }

    box.querySelector("#empShareNow").addEventListener("click", async () => {
      const text = getCaption();
      const file = imgInp.files && imgInp.files[0];
      if (!text && !file) {
        status.textContent = "اكتب نص المنشور أو اختر صورة أولاً.";
        return;
      }
      if (navigator.share) {
        try {
          const payload = {};
          if (text) payload.text = text;
          if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
            payload.files = [file];
          }
          await navigator.share(payload);
          status.textContent = "✅ تم فتح قائمة المشاركة بنجاح.";
          return;
        } catch (e) {
          if (e && e.name === "AbortError") return;
        }
      }
      const copied = await copyText(text);
      const fb = safeUrl(loadLinks().facebook);
      if (fb) window.open(fb, "_blank", "noopener,noreferrer");
      status.textContent = copied
        ? "✅ تم نسخ نص المنشور! الصقه في الصفحة التي فُتحت وأرفق الصورة."
        : "اضغط Ctrl+C لنسخ النص ثم الصقه في صفحتك.";
    });

    box.querySelectorAll("[data-open-plat]").forEach(btn => {
      btn.addEventListener("click", async () => {
        const key = btn.dataset.openPlat;
        const url = safeUrl(loadLinks()[key]);
        const copied = await copyText(getCaption());
        if (!url) {
          status.textContent = (copied ? "تم نسخ النص — " : "") + "احفظ رابط هذه الصفحة أولاً من البطاقات أعلاه.";
          return;
        }
        window.open(url, "_blank", "noopener,noreferrer");
        status.textContent = copied
          ? "✅ تم نسخ النص وفتح الصفحة — اضغط لصق (Paste) ثم انشر."
          : "✅ تم فتح الصفحة.";
      });
    });
  }

  function run(){
    initCards();
    initQuickShare();
  }
  document.addEventListener("DOMContentLoaded", run);
  const mo = new MutationObserver(run);
  if (document.body) mo.observe(document.body, { childList: true, subtree: true });
  setInterval(run, 1800);
})();
