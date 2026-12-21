# NEW STORY

[Visit NEW STORY](https://newstoryevent.com/) · [Explore Mr. Hush](https://newstoryevent.com/Mr_Hush/mr_hush/) · [Play Round 1 for free](https://newstoryevent.com/Mr_Hush/demo/)

NEW STORY turns a gift into a family treasure hunt. In **Mr. Hush — Christmas Surprise**, children solve an on-screen puzzle, search for paper footprints around the house, and scan a gift card to watch the finale.

This repository contains the NEW STORY website, the Mr. Hush adventure, and a separate collection of Wonderland games.

## How Mr. Hush works

### Try the game

The public demo includes the Round 1 video and puzzle. Anyone can play without signing in. Solving it reveals an option to purchase the full adventure. The demo and paid round are separate copies, so changes to one do not automatically appear in the other.

### Book and prepare

1. **Choose the dates.** The calendar previews three consecutive days. The buyer selects a time zone at checkout. A purchase made directly through the payment link without a selected date starts on the purchase day in that zone.
2. **Open the confirmation.** Both the confirmation page and purchase email offer two destinations, **Parent Guide & PDFs** and **Enter Mr. Hush**. The email links to the materials so buyers can always open the latest versions.
3. **Sign in.** First-time buyers set a password and verify the email address used at checkout. They can use the password reset link if they already have an account.
4. **Prepare the hunt.** The [parent library](https://newstoryevent.com/parents.html) offers five PDFs for individual viewing or download. Read the Parent Guide, print the Intro Letter, choose the footprints you need from the A–Z set, and print either the single-sided or double-sided gift card.

| What buyers can open | When |
| --- | --- |
| Parent Guide and printable kit | From purchase through the end of the pass |
| Intro, both challenges, and finale | During the three selected calendar days |

The pass ends at midnight immediately after the third day in the selected time zone. For example, a December 24 start includes December 24, 25, and 26. Access ends as December 27 begins. A same-day purchase opens the game as soon as the purchase is processed. Daylight saving changes follow the selected region’s local clock.

### Play at home

The Intro Letter’s QR code opens the introduction. After the video, **Let’s Play** opens Round 1. Solving the puzzle leads to Round 2, where children collect and unscramble the printed footprints. The gift card’s QR code opens the finale.

During an active pass, the family can reopen any round directly. The site does not save round completion or require a previous round to be marked complete.

## How the site fits together

The browser runs HTML, CSS, and JavaScript. Stripe handles checkout. A Node.js service verifies payment notifications, records passes in Firestore, and sends purchase emails. If a notification arrives more than once, the service checks the existing order before issuing a pass or sending another confirmation.

Firebase Authentication verifies the buyer’s identity. The server checks the purchase and dates separately for game access and parent materials. Public artwork and demo media can be cached. The live site serves parent PDFs privately and keeps them outside this repository.

| Location | Purpose |
| --- | --- |
| `NEWSTORY/` | Homepage, public imagery, and videos |
| `Mr_Hush/mr_hush/` | Product page and links to the demo and booking calendar |
| `Mr_Hush/demo/` | Standalone public Round 1 preview |
| `Mr_Hush/intro/` and `Mr_Hush/round1/` through `Mr_Hush/round3/` | Introduction, puzzle, footprint challenge, and finale |
| `shared/` | JavaScript for the calendar, sign-in, parent library, and advertising consent |
| `webhook/` | Purchase processing, access checks, and email templates |
| `wonderland/` | Wonderland games, media, and audio |
| `.tests/` | Automated checks for dates, access, and email behavior |

## Local development

### Preview the public demo

From the repository root, use Python 3 to serve just the demo folder.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory Mr_Hush/demo
```

Open [the local demo](http://127.0.0.1:8000/). The puzzle and video run locally. The product and checkout links lead outside this isolated preview.

### Run the automated checks

With Node.js 24, run the following command from the repository root.

```sh
node --test .tests/*.test.cjs
```

These checks run locally without live payment credentials or outgoing email. A full deployment also needs private service configuration, protected file storage, and server-side access controls. A static preview alone does not enforce those controls.

## Before publishing changes

- Test the demo and paid adventure separately, including the printed QR destinations.
- Check the purchase email and confirmation page together whenever links change.
- Keep credentials, customer records, private PDFs, and production configuration out of commits, screenshots, and public issues.
- Use synthetic orders and test accounts when sharing bug reports. Avoid posting puzzle solutions.

## Editing page styles

Each page has its own stylesheet beside its HTML file. For example, edit `parents.css` for `parents.html`, or `Mr_Hush/round2/style.css` for Round 2. The homepage uses `NEWSTORY/style.css`. Follow the stylesheet link near the top of any HTML file to find its CSS.

The demo and paid Round 1 have separate styles. To change a feature across several pages, such as the consent banner, edit each relevant stylesheet.
