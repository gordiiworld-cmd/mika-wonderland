const CONFIG = {
  assets: {
    logo: "",
    logoLight: "",
    videoDesktop: "assets/Video_desktop_hero.mp4",
    videoMobile: "assets/Video_mobile_hero.mp4",
    chooseDesktop: "assets/choose-desktop-final.MP4",
    chooseMobile: "assets/choose-mobile.mp4",
  },
  routes: {
    story: "#our-story",
    contact: "/contact",
    cart: "/cart",
    wonderland: "/wonderland",
    instagram: "https://www.instagram.com/newstory.event/",
  },
};

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const mobile = matchMedia("(max-width:700px)");

// Archive gallery controls
const gallery = document.getElementById("gallery");
const prevBtn = document.getElementById("prev");
const nextBtn = document.getElementById("next");

function moveGallery(dir) {
  if (!gallery) return;
  gallery.scrollBy({
    left: dir * Math.min(gallery.clientWidth * 0.78, 430),
    behavior: reduced.matches ? "auto" : "smooth",
  });
}

if (prevBtn) prevBtn.addEventListener("click", () => moveGallery(-1));
if (nextBtn) nextBtn.addEventListener("click", () => moveGallery(1));
if (gallery) {
  gallery.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      moveGallery(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      moveGallery(1);
    }
  });
}

// Route & asset hydration
const assets = CONFIG.assets;

document.querySelectorAll("[data-route]").forEach((a) => {
  const url = CONFIG.routes[a.dataset.route];
  if (url) a.href = url;
});

document.querySelectorAll("img[data-asset]").forEach((img) => {
  const key = img.dataset.asset;
  if (!assets[key]) return;
  img.addEventListener("load", () => {
    img.hidden = false;
    img.parentElement
      .querySelectorAll(`[data-fallback="${key}"]`)
      .forEach((el) => (el.hidden = true));
  });
  img.loading = "eager"; // Hidden lazy images may never start loading.
  img.addEventListener("error", () => console.warn("Could not load:", assets[key]));
  img.src = assets[key];
});

// Hero image & video controls
const picture = document.getElementById("hero-picture");
const poster = document.getElementById("hero-poster");
const placeholder = document.getElementById("hero-placeholder");
const video = document.getElementById("hero-video");
const toggle = document.getElementById("media-toggle");
const playIcon = document.getElementById("play-icon");
const pauseIcon = document.getElementById("pause-icon");

// The browser selects the correct poster before this script runs.
function posterFallback() {
  const available = poster.naturalWidth > 0;
  picture.hidden = !available;
  placeholder.hidden = available || !video.hidden;
}
poster.addEventListener("load", posterFallback);
poster.addEventListener("error", posterFallback);
if (poster.complete) posterFallback();

document.querySelectorAll(".world-image img").forEach((img) => {
  const fallback = img.parentElement.querySelector(".image-placeholder");
  function update() {
    img.hidden = !img.naturalWidth;
    fallback.hidden = !img.hidden;
  }
  img.addEventListener("error", update);
  img.addEventListener("load", update);
  if (img.complete) update();
});

function syncToggle() {
  if (!video || !toggle || !playIcon || !pauseIcon) return;
  const playing = !video.paused && !video.hidden;
  playIcon.hidden = playing;
  pauseIcon.hidden = !playing;
  toggle.setAttribute(
    "aria-label",
    playing ? "Pause background video" : "Play background video"
  );
}

let currentVideo = "";
let heroVisible = true;
let wantsPlayback = !reduced.matches && !navigator.connection?.saveData;

function syncPlayback() {
  if (heroVisible && !document.hidden && wantsPlayback && currentVideo) {
    video.play().catch(() => {});
  } else {
    video.pause();
  }
}

function configureVideo() {
  if (!video || !toggle) return;
  const next = mobile.matches
    ? assets.videoMobile || assets.videoDesktop
    : assets.videoDesktop || assets.videoMobile;

  if (next === currentVideo) return;
  currentVideo = next;

  video.pause();
  video.hidden = true;
  toggle.disabled = !next;

  if (!next) {
    video.removeAttribute("src");
    syncToggle();
    return;
  }

  video.src = next;
  syncPlayback();
  syncToggle();
}

if (video && toggle && placeholder) {
  video.addEventListener("playing", () => {
    video.hidden = false;
    placeholder.hidden = true;
    syncToggle();
  });

  video.addEventListener("pause", syncToggle);

  video.addEventListener("error", () => {
    video.hidden = true;
    placeholder.hidden = !picture.hidden;
    toggle.disabled = true;
    syncToggle();
  });

  toggle.addEventListener("click", () => {
    wantsPlayback = video.paused;
    syncPlayback();
  });

  mobile.addEventListener("change", configureVideo);
  reduced.addEventListener("change", () => {
    if (reduced.matches) wantsPlayback = false;
    syncPlayback();
  });

  document.addEventListener("visibilitychange", syncPlayback);
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      heroVisible = entry.isIntersecting;
      syncPlayback();
    });
    observer.observe(video.parentElement);
  }
  configureVideo();
  syncToggle();
}
// Choose Your World: separate responsive video; fallback stays visible until playback.
const adventure = document.querySelector(".adventure-media");
const chooseVideo = document.getElementById("choose-video");

if (adventure && chooseVideo) {
  let visible = false;
  let selected = "";
  let completed = false;

  function playChoose() {
    if (visible && !document.hidden && !reduced.matches && !navigator.connection?.saveData && selected && !completed) {
      if (chooseVideo.getAttribute("src") !== selected) chooseVideo.src = selected;
      chooseVideo.play().catch((error) => {
        if (error.name !== "AbortError") console.warn("Choose video:", error);
      });
    } else {
      chooseVideo.pause();
    }
  }

  function configureChoose() {
    const next = mobile.matches ? assets.chooseMobile : assets.chooseDesktop;
    if (next !== selected) {
      selected = next;
      completed = false;
      chooseVideo.pause();
      adventure.classList.remove("is-playing");
      if (chooseVideo.hasAttribute("src")) {
        chooseVideo.removeAttribute("src");
        chooseVideo.load();
      }
    }
    playChoose();
  }

  chooseVideo.muted = true;
  chooseVideo.addEventListener("playing", () => {
    adventure.classList.add("is-playing");
  });
  chooseVideo.addEventListener("ended", () => { completed = true; });
  chooseVideo.addEventListener("error", () => {
    adventure.classList.remove("is-playing");
    console.warn("Could not load Choose video:", selected);
  });

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.2;
      playChoose();
    }, { threshold: 0.2 });
    observer.observe(adventure);
  } else {
    visible = true;
  }

  document.addEventListener("visibilitychange", playChoose);
  mobile.addEventListener("change", configureChoose);
  reduced.addEventListener("change", () => {
    if (reduced.matches) {
      chooseVideo.pause();
      adventure.classList.remove("is-playing");
    } else {
      completed = false;
      if (chooseVideo.ended) chooseVideo.currentTime = 0;
      playChoose();
    }
  });
  configureChoose();
}