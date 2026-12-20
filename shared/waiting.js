const start = new URLSearchParams(location.search).get("start");
const date = new Date(start);
document.getElementById("unlock-time").textContent =
  start && Number.isFinite(date.getTime())
    ? date.toLocaleString(undefined, {
        year: "numeric", month: "short", day: "numeric",
        hour: "numeric", minute: "2-digit", timeZoneName: "short",
      })
    : "Soon";
