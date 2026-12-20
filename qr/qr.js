const form = document.getElementById("qr-form");
const input = document.getElementById("content");
const preview = document.getElementById("preview");
const placeholder = document.getElementById("placeholder");
const encoder = document.getElementById("encoder");
const download = document.getElementById("download");
const status = document.getElementById("status");

function setStatus(message, error = false) {
  status.textContent = message;
  status.classList.toggle("error", error);
}

function resetPreview() {
  preview.hidden = true;
  placeholder.hidden = false;
  download.disabled = true;
  encoder.replaceChildren();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const content = input.value.trim();
  if (!content) {
    resetPreview();
    setStatus("Enter a URL or text first.", true);
    return;
  }

  resetPreview();
  if (typeof QRCode === "undefined") {
    setStatus("The QR library could not load. Check your internet connection and refresh.", true);
    return;
  }

  try {
    // Build a QR symbol locally. The input is not sent to a QR service.
    const qr = new QRCode(encoder, {
      text: content,
      width: 512,
      height: 512,
      colorDark: "#000000",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.M
    });

    // Draw whole-pixel modules and preserve the required 4-module white border.
    const model = qr._oQRCode;
    const modules = model.getModuleCount();
    const scale = Math.max(1, Math.floor(512 / (modules + 8)));
    const size = (modules + 8) * scale;
    preview.width = preview.height = size;
    const ctx = preview.getContext("2d");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#000000";
    for (let row = 0; row < modules; row++) {
      for (let col = 0; col < modules; col++) {
        if (model.isDark(row, col)) {
          ctx.fillRect((col + 4) * scale, (row + 4) * scale, scale, scale);
        }
      }
    }

    placeholder.hidden = true;
    preview.hidden = false;
    download.disabled = false;
    setStatus("QR code ready.");
  } catch (error) {
    resetPreview();
    setStatus("Unable to generate the QR code. Try shorter text.", true);
  }
});

// Don't allow downloading a stale code if the input has changed.
input.addEventListener("input", () => {
  resetPreview();
  setStatus("");
});

download.addEventListener("click", () => {
  if (download.disabled) return;
  const link = document.createElement("a");
  link.download = "qr-code.png";
  link.href = preview.toDataURL("image/png");
  link.click();
});
