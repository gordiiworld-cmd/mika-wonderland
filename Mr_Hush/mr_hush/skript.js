const d = document.getElementById("notice");
      document.querySelectorAll("[data-modal]").forEach((b) =>
        b.addEventListener("click", () => {
          const trial = b.dataset.modal === "trial";
          document.getElementById("dialog-title").textContent = trial
            ? "Try the game"
            : "Christmas Surprise · $20";
          document.getElementById("dialog-text").textContent = trial
            ? "Prototype: the 4-hour game trial is not connected yet."
            : "Prototype: checkout and digital access are not connected yet.";
          if (d.showModal) d.showModal();
          else alert(document.getElementById("dialog-text").textContent);
        }),
      );