// Editable content and media paths
const config = {
  round: "ROUND 2",
  title1: "THE SECRET",
  title2: "GIFT CODE",
  watch: "Watch the Story",
  task: "Crack the Gift Code!",
  instruction:
    "Start with the Christmas tree. Connect the gifts by matching the symbols until you reach the key. Tap the gifts in order to collect the letters. Then tap UNLOCK!",
  footer: "New Story · Christmas Surprise · Round 1",
  video: "assets/Video_round2.mp4",
  audio: "assets/task.mp3",
  answer: "STEPS",
  nextUrl: "/Mr_Hush/round2/index.html",
  success: "Great job! You cracked the code!",
  error: "Oops! Try again!",
  reset: "RESET",
};
const gifts = [
  ["moon", "R", "heart"],
  ["gear", "E", "snowflake"],
  ["tree", "S", "star"],
  ["mittens", "A", "balloon"],
  ["candy_V2", "S", "key"],
  ["star", "T", "gear"],
  ["balloon", "N", "moon"],
  ["snowflake", "P", "candy_V2"],
  ["heart", "O", "mittens"],
];
const $ = (id) => document.getElementById(id);
for (const k of [
  "round",
  "title1",
  "title2",
  "watch",
  "task",
  "instruction",
  "footer",
])
  $(k).textContent = config[k];
$("story").src = config.video;
const png = new Set(["heart", "star", "gear", "key"]);
const icon = (n) => {
  const i = document.createElement("img");
  i.src = `assets/${n}.${png.has(n) ? "png" : "svg"}`;
  i.alt = n === "candy_V2" ? "candy" : n;
  return i;
};
const selected = [];
const buttons = [];
const slots = Array.from(config.answer, (_, i) => {
  const e = document.createElement("output");
  e.setAttribute("aria-label", `Letter ${i + 1}`);
  $("slots").append(e);
  return e;
});
const unlock = $("answer").querySelector(".unlock");
function render() {
  buttons.forEach((b, i) => {
    const on = selected.includes(i);
    b.classList.toggle("selected", on);
    b.setAttribute("aria-pressed", String(on));
    b.disabled = selected.length === slots.length && !on;
  });
  slots.forEach(
    (e, i) =>
      (e.textContent = selected[i] === undefined ? "" : gifts[selected[i]][1]),
  );
  unlock.disabled = selected.length !== slots.length;
}
for (const [i, [l, c, r]] of gifts.entries()) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "gift";
  b.setAttribute("aria-label", `${l}, ${c}, ${r}`);
  const img = document.createElement("img");
  img.src = `assets/${String(i + 1).padStart(2, "0")}_${c}.png`;
  img.alt = "";
  b.append(img);
  b.onclick = () => {
    const pos = selected.indexOf(i);
    if (pos >= 0) selected.splice(pos, 1);
    else if (selected.length < slots.length) selected.push(i);
    $("feedback").textContent = "";
    render();
  };
  buttons.push(b);
  $("grid").append(b);
}
$("reset").textContent = config.reset;
$("reset").onclick = () => {
  selected.length = 0;
  $("feedback").textContent = "";
  render();
};
$("answer").onsubmit = async (e) => {
  e.preventDefault();
  if (selected.length !== slots.length) return;
  const ok =
    selected.map((i) => gifts[i][1]).join("") === config.answer &&
    selected.every((n, i) =>
      i === 0
        ? gifts[n][0] === "tree"
        : gifts[selected[i - 1]][2] === gifts[n][0],
    ) &&
    gifts[selected.at(-1)][2] === "key";
  $("feedback").textContent = ok ? config.success : config.error;
  if (ok && config.nextUrl) {
    if (window.finishRound) {
      await window.finishRound(2, config.nextUrl);
    } else {
      location.href = config.nextUrl;
    }
  }
};
render();
const audio = new Audio(config.audio);
document.querySelector(".listen").onclick = () => {
  if (!audio.paused) {
    audio.pause();
    return;
  }
  audio.play().catch(() => {
    $("feedback").textContent = "Task audio is not available yet.";
  });
};
