"use strict";
const previous = document.getElementById("prev");
const next = document.getElementById("next");
const days = document.getElementById("days");
const range = document.getElementById("range");
const checkout = document.getElementById("checkout");
const heading = document.getElementById("month");
const monthName = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" });
const fullDate = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", dateStyle: "long" });
// These timestamps represent printed calendar days. The backend applies the
// buyer's selected time zone after checkout, including any DST transition.
const day = 86400000;
const now = new Date();
const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
const firstMonth = Date.UTC(now.getFullYear(), now.getMonth(), 1);
let month = firstMonth;
let selected = null;

function monthAt(offset) {
  const start = new Date(month);
  return Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + offset, 1);
}

function choose(value) {
  selected = value;
  const end = value + 2 * day;
  range.textContent = fullDate.formatRange ? fullDate.formatRange(value, end) :
    fullDate.format(value) + " – " + fullDate.format(end);
  const url = new URL("https://buy.stripe.com/cNi3cv1agfjt99a2NC5ZC00");
  url.searchParams.set("client_reference_id", "nsdate_" + new Date(value).toISOString().slice(0, 10));
  checkout.href = url.href;
  checkout.removeAttribute("aria-disabled");
  paintSelection();
}

function paintSelection() {
  for (const button of days.children) {
    const date = Number(button.value);
    button.setAttribute("aria-pressed", String(date === selected));
    button.classList.toggle("in-range", selected !== null && date > selected && date <= selected + 2 * day);
  }
}

function render() {
  previous.disabled = month === firstMonth;
  next.disabled = new Date(month).getUTCFullYear() >= 9998 && new Date(month).getUTCMonth() === 11;
  heading.textContent = monthName.format(month);
  const fragment = document.createDocumentFragment();
  const end = monthAt(1);
  for (let date = month; date < end; date += day) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = new Date(date).getUTCDate();
    button.setAttribute("aria-label", fullDate.format(date));
    button.value = date;
    button.disabled = date < today;
    if (date === month) button.style.gridColumnStart = new Date(date).getUTCDay() + 1;
    if (date === today) {
      button.className = "today";
      button.setAttribute("aria-current", "date");
    }
    button.addEventListener("click", () => choose(date));
    fragment.append(button);
  }
  days.replaceChildren(fragment);
  paintSelection();
}
previous.addEventListener("click", () => { month = monthAt(-1); render(); });
next.addEventListener("click", () => { month = monthAt(1); render(); });
render();
