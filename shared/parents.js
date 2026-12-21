import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { auth } from "/shared/firebase-config.js";

const el = id => document.getElementById(id);
const login = "/login.html?redirect=%2Fparents.html";
const frame = document.querySelector("#preview iframe");
const urls = [];
let revision = 0;
let timer;
function closePreview() {
  frame.removeAttribute("src");
  el("open").removeAttribute("href");
  el("preview").hidden = true;
}
function clear() {
  revision++;
  clearTimeout(timer);
  closePreview();
  el("documents").replaceChildren();
  el("library").hidden = true;
  for (const url of urls.splice(0)) URL.revokeObjectURL(url);
}
el("close").onclick = closePreview;
window.addEventListener("pagehide", clear);
window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });

async function request(user, file) {
  const response = await fetch("/quest-access", {
    method: "POST", cache: "no-store",
    headers: { Authorization: "Bearer " + await user.getIdToken(), "Content-Type": "application/json" },
    body: JSON.stringify({ scope: "materials", file }),
  });
  if (!response.ok) throw Error(String(response.status));
  if (!file) return response.json();
  if (!response.headers.get("content-type")?.startsWith("application/pdf")) throw Error("Missing PDF");
  return response.blob();
}

function card(id, title, description) {
  const paper = document.createElement("article");
  paper.className = "paper";
  const text = document.createElement("div");
  const heading = document.createElement("h2");
  heading.textContent = title;
  const copy = document.createElement("p");
  copy.textContent = description;
  text.append(heading, copy);
  paper.append(text);
  {
    let url;
    async function loadFile(button, action) {
      if (url) return action(url);
      const current = revision;
      const label = button.textContent;
      button.disabled = true;
      button.textContent = "Loading…";
      try {
        const pdf = await request(auth.currentUser, id);
        if (current !== revision) return;
        url = URL.createObjectURL(pdf);
        urls.push(url);
        action(url);
      } catch {
        if (current === revision) copy.textContent = "Couldn’t load this PDF. Refresh the page and try again.";
      } finally {
        button.disabled = false;
        button.textContent = label;
      }
    }
    const view = document.createElement("button");
    view.className = "pill-btn view";
    view.textContent = "View PDF";
    view.setAttribute("aria-label", "View " + title);
    view.onclick = () => loadFile(view, url => {
      el("title").textContent = title;
      el("open").href = frame.src = url;
      el("preview").hidden = false;
      el("close").focus();
      el("preview").scrollIntoView({ block: "start" });
    });
    const save = document.createElement("button");
    save.className = "pill-btn primary";
    save.onclick = () => loadFile(save, url => {
      const link = document.createElement("a");
      link.href = url;
      link.download = title + ".pdf";
      link.click();
    });
    save.textContent = "Download ↓";
    save.setAttribute("aria-label", "Download " + title);
    paper.append(view, save);
  }
  el("documents").append(paper);
}

async function load(user) {
  clear();
  const current = revision;
  if (!user) return location.replace(login);
  try {
    if (!user.emailVerified) {
      await user.reload();
      if (current !== revision) return;
      if (!user.emailVerified) return location.replace(login + "&verify=1");
      await user.getIdToken(true);
    }
    const started = Date.now();
    const { files, remaining } = await request(user);
    if (current !== revision) return;
    if (!files.includes("guide")) throw Error("Missing guide");
    const left = remaining - (Date.now() - started);
    if (left <= 0) throw Error("403");
    el("status").textContent = "Prepare the surprise before you play. Keep the guide away from little detectives!";
    el("retry").hidden = true;
    const documents = [
      ["guide", "Parent Guide", "Start here for setup instructions and the puzzle answer."],
      ["letter", "Intro Letter", "Print at actual size on US Letter paper. Scan the QR code to begin."],
      ["footprints", "Footprints A–Z", "Print only the letters you need, one per page. Repeat letters as needed."],
      ["single", "Gift Card · Single-sided", "Choose one card version. Print at 100% and trim to 5 × 7 inches."],
      ["double", "Gift Card · Double-sided", "Print at 100%, flip on the long edge and trim to 5 × 7 inches."],
    ];
    for (const item of documents) if (files.includes(item[0])) card(...item);
    el("library").hidden = false;
    timer = setTimeout(() => load(auth.currentUser), Math.min(left, 3600000));
  } catch (error) {
    if (current !== revision) return;
    clear();
    if (error.message === "401") return location.replace(login + "&retry=1");
    el("status").textContent = error.message === "403"
      ? "No eligible pass found. Check your purchase email and pass dates. If you just paid, wait a moment and try again."
      : "We couldn’t load your files. Please try again.";
    el("retry").hidden = false;
  }
}
onAuthStateChanged(auth, load);
