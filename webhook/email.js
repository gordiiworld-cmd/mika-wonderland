const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;",
})[c]);

function formatTime(value, timeZone) {
  return new Date(value).toLocaleString("en-US", {
    timeZone, month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit", timeZoneName: "shortOffset",
  });
}

function questEmail(type, { email, link, startsAt, expiresAt, timeZone = "UTC" }) {
  const purchase = type === "purchase";
  if (purchase) link = "https://newstoryevent.com/Mr_Hush/intro/index.html";
  if (!link || new URL(link).protocol !== "https:") throw new Error("Expected secure link");
  const copy = {
    purchase: {
      subject: "Your three-day Mr. Hush pass is ready",
      label: "MR. HUSH  /  YOUR QUEST PASS",
      title: "Congratulations!",
      intro: "Your Mr. Hush adventure is booked. Sign in with your checkout email to view or download the Parent Guide, intro letter, A–Z footprints and gift cards now. The game opens on your start date. Save your PDFs before your pass ends.",
      button: "Enter Mr. Hush",
      note: "First visit? Choose “Set your quest password” on the sign-in page, then check your inbox to verify your email.",
    },
    verify: {
      subject: "Confirm your email for NEW STORY",
      label: "QUEST ACCESS  /  EMAIL VERIFICATION",
      title: "One last step.",
      intro: "Confirm this email address to finish setting up your NEW STORY account.",
      button: "Verify my email",
      note: "After you confirm, return to the quest and choose “I verified my email”. If you didn’t create an account, you can ignore this email.",
    },
    reset: {
      subject: "Reset your NEW STORY password",
      label: "QUEST ACCESS  /  PASSWORD RESET",
      title: "Back to your story.",
      intro: "Use this private link to choose a new password for your NEW STORY account.",
      button: "Choose a new password",
      note: "If you didn’t request a reset, ignore this email. Your password will stay the same.",
    },
  }[type];
  const rows = purchase ? [["Zone", timeZone.split("/").at(-1).replaceAll("_", " ")], ["Starts", formatTime(startsAt, timeZone)], ["Ends", formatTime(expiresAt, timeZone)]] : [];
  rows.push(["Email", email]);
  const guides = "https://newstoryevent.com/parents.html";
  const text = [copy.title, copy.intro, ...(purchase ? ["Parent Guide & PDFs: " + guides] : []), rows.map(pair => pair.join(": ")).join("\n"),
    `${copy.button}: ${link}`, copy.note, "NEW STORY"].join("\n\n");
  const url = escapeHTML(link);
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${copy.subject}</title><style>
@media(max-width:520px){.outer{padding:12px 8px!important}.pad{padding:24px 20px!important}h1{font-size:36px!important}.small{font-size:11px!important}}
</style></head>
<body style="margin:0;background:#f1ebe3;color:#111;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${copy.intro}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f1ebe3"><tr><td align="center" class="outer" style="padding:32px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:570px;border:2px solid #111;border-radius:22px;background:white;overflow:hidden;text-align:left">
<tr><td bgcolor="#111111" style="padding:18px 28px;color:white;border-radius:18px 18px 0 0;font-size:21px;letter-spacing:-1px;font-weight:900">
<span style="float:right;color:#dcdf5a;letter-spacing:3px" aria-hidden="true">✦ ✦</span>NEW STORY</td></tr>
<tr><td class="pad" bgcolor="#ffcffc" style="padding:32px 36px;border-bottom:2px solid #111">
<div class="small" style="font-size:12px;letter-spacing:1.3px;font-weight:bold">${copy.label}</div>
<h1 style="font-size:46px;font-weight:900;line-height:1.02;letter-spacing:-1.8px;margin:14px 0 0">${copy.title}</h1></td></tr>
<tr><td class="pad" style="padding:30px 36px;background:#fff;border-radius:0 0 20px 20px">
<p style="margin:0 0 20px;font-size:17px;line-height:1.5">${copy.intro}</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed;border-radius:12px;background:#f6f2ec;padding:8px 12px">
${rows.map(([label,value])=>`<tr><td width="58" valign="top" style="font-size:14px;padding:7px 0;font-weight:bold">${label}</td><td style="font-size:14px;line-height:1.4;padding:7px 0;overflow-wrap:anywhere;word-break:break-word">${escapeHTML(value)}</td></tr>`).join("")}
</table>
${purchase ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0 0"><tr><td bgcolor="#ffcffc" style="border:2px solid #111;border-radius:40px;text-align:center">
<a href="${guides}" style="display:block;padding:14px 24px;color:#111;text-decoration:none;font-size:17px;font-weight:800">Parent Guide &amp; PDFs &nbsp;↗</a></td></tr></table>` : ""}
<table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0"><tr><td bgcolor="#dcdf5a" style="border:2px solid #111;border-radius:40px;text-align:center">
<a href="${url}" style="display:block;padding:14px 24px;color:#111;text-decoration:none;font-size:17px;font-weight:800">${copy.button} &nbsp;↗</a></td></tr></table>
<p style="font-size:14px;line-height:1.55;margin:0;color:#45403c">${copy.note}</p>
<p style="border-top:1px solid #ddd5cc;padding-top:16px;margin:22px 0 0;font-size:13px;color:#504840">Button not working? <a style="color:#111" href="${url}">Open the link here</a>.</p>
</td></tr></table>
<p style="font-weight:bold;letter-spacing:1.5px;font-size:11px;color:#514941;margin:18px 0">NEW STORY &nbsp; ✦ &nbsp; ORDINARY IS BORING.</p>
</td></tr></table></body></html>`;
  return { subject: copy.subject, html, text };
}

function purchaseEmail(order) {
  return questEmail("purchase", order);
}
module.exports = { questEmail, purchaseEmail };
