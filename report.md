# Assignment 3 — Privacy Tracker Eye

Group fork: [blertacerkezi/privacy-tracker-eye](https://github.com/blertacerkezi/privacy-tracker-eye)

## Task 1 — Try it out

Tracker Eye was tested in Edge on Nimbus Market, 20 Minuten and Blick. On Nimbus Market, we used a made-up email address, turned the data miners on and off, tried the Google and Amazon skins, and moved the mock intensity slider from 0% to 100%.

### Q1. What works?

On Nimbus Market, the eye moved from the corner to the email field when typing started. This made it clear what the eye was reacting to. In the mock test, three data miners appeared while typing. The little workers made the idea of data collection easier to picture.

### Q2. What does not work?

- The eye moved to the email field after typing started. A cue when we click the field could help us decide whether to fill it in.
- The miners make it look as if a company received the email address. The extension detects trackers on the page, but the animation does not prove that they received the address.
- It was easier to see how many companies were detected in the panel than by looking at the eye. In this test, the panel showed two companies on 20 Minuten and one on Blick.

### Q3. What are the two most important problems?

1. When we click a field for personal information, there is no cue near the field that tracking companies have been detected on the page.
2. The eye makes tracking visible, but it is hard to tell how many companies were detected without opening the panel.

## Task 2 — Five ideas

Our ideas address two problems from Task 1. A cue near a personal form field comes too late if it only appears once we start typing. The eye also makes it hard to tell how many companies were detected without opening the panel.

### 1. Form Whisper

When we click a personal form field, a small note beside it tells us how many tracking companies were detected on the page and names up to three of them, each with a colour dot, plus "+N more" for the rest. A short sentence says what this type of data can enable, for example "Your email can link your visits across many websites." We write "can" because the extension detects the companies on the page but cannot show that they receive the data. The note stays until we type or click "OK". It is based only on the field type and never reads what we type.

![Email field before and after clicking](docs/report-sketches/form-whisper.png)

### 2. Company Eyes

Every tracking company detected on the page gets its own small eye in that company's colours, and each eye opens wider the more that company tracks.

![Several small eyes in company colours, one opened wide](docs/report-sketches/company-eyes.png)

### 3. Tracking Receipt

After we finish filling in a form, a small receipt icon lets us open a summary of the field types we filled in and the tracking companies detected on the page.

![Receipt shown after filling in a form](docs/report-sketches/tracking-receipt.png)

### 4. Tracking Knock

If we turn on sound, we hear one short knock per page visit, with a louder knock for a higher tracking score.

![Quiet and loud knocks for different scores](docs/report-sketches/tracking-knock.png)

### 5. Fingerprint Moment

When the extension detects signs of fingerprinting, it shows a fingerprint icon that we can click for a short explanation.

![Fingerprinting icon and explanation](docs/report-sketches/fingerprint-moment.png)


All names and numbers in the sketches are examples.

### Ideas selected for Task 3

Form Whisper. This gives us a cue while we are still deciding whether to fill in a personal field. It uses the field type and the detected companies, and the note stays small so the field is easy to use. We can build it with the signals Tracker Eye already provides.

Company Eyes. This shows at a glance how many companies were detected and who they are, which is our second problem. We first planned Edge Stripes for this, but one eye per company shows the same count and names and keeps the feeling of being watched, so we replaced the stripes. The eyes only stand for companies Tracker Eye really detects, stay small in a corner and show details only on hover. They also react as soon as we click a form field, which helps with our first problem.

## Task 3 — Prototypes

### Form Whisper

Form Whisper gives a cue at the moment we click into a form field, before we type anything. A small note appears below the field and says how many tracking companies Tracker Eye detected on the page. It names up to three of them, each with a dot in the company's colours, and shows "+N more" for the rest. A short sentence below says what this kind of data can enable, for example "Your address can reveal where you live." or "Your email can link your visits across many websites."

- **When:** as soon as a form field gets focus, so the cue comes while we are still deciding whether to fill it in. This addresses our first problem from Task 1.
- **Which fields:** every field type Tracker Eye recognises has its own sentence, from email, name and address to passwords and payment details. Fields that do not fit any type get "Even this field can be linked to your profile.", so a text field never looks as if it is not tracked.
- **How long:** the note stays until we start typing or click "OK". After "OK" it stays closed for that field until we move to another one. If no tracker is detected on the page, no note appears.
- **Colours:** the dots use the same company colours as the data miners. If a company colour is too dark to see on the dark note, the dot uses a lighter colour from the company's shirt, often white.

The panel has a Form Whisper switch. The eye, the data miners and Company Eyes keep working next to it.

![Form Whisper on Nimbus Market](docs/report-sketches/form-whisper-screenshot.png)

Form Whisper only uses the field's type, name, label and autocomplete attribute, never what we type. All sentences say "can", because Tracker Eye detects which companies are on the page but cannot show that they receive the data from this field. The company names and the count come from Tracker Eye's own detection. The sentences about what each data type can enable are our own wording and are meant as typical risks, not as claims about this specific page.

### Company Eyes

Company Eyes puts one small eye in a corner of the screen for every tracking company that Tracker Eye detects on the page. The iris has the company's colours, and a label above the eyes says how many companies are watching. Hovering over an eye in its corner shows the company's name, its tracker category, its number of requests and its tracking score.

- **Size:** how many tracker requests the company got, compared with the other companies on the page.
- **Openness:** how much that company tracks. A company that barely tracks keeps its eye half closed. A company that tracks a lot stares wide open and hardly blinks; with its own score at 70% or more it also gets red veins.
- **Reading along:** when we click a form field, the eyes fly next to it and follow the cursor while we type. They stare harder at fields like birthday or password. So that they never get in the way, they shrink a little, go above a field when there is no room beside it, and let clicks pass through to the form.

The panel has a switch, a corner setting and a size setting. The mock intensity slider sets all eyes to the same value, which we use for the demo.

![Company Eyes on Nimbus Market](docs/report-sketches/company-eyes-screenshot.png)

Tracker Eye measures the companies, their categories, requests, domains and cookies. The tracking score that sets how open an eye is comes from our own formula: requests weighted by tracker category (with the weights from Tracker Eye's page score), plus extra domains and cookies. We have not tested whether this formula is a good measure. The eyes show which companies are on the page and how active they are, but not which data they receive. When the label says "7 companies are watching you type your birthday", it means their trackers are on the page while we type, not that they received the birthday.

We left out Edge Stripes because the eyes cover it. At most 20 eyes are shown; more companies appear as "+N".

## Declaration of support and tools

We used Claude Code (Anthropic) as a coding agent for Company Eyes. It explained the project, wrote the code from our descriptions, wrote the README section and drafted parts of this report. We decided on the idea and how the eyes should behave, tried each version in Chrome on Nimbus Market and asked for changes, for example removing the edge stripes and changing the number of eyes, the eye size and the thickness of the veins.

Working with the coding agent went very smoothly and easily. We described each idea in plain words, and it built a working version that we could try out straight away. Most of our time went into trying the eyes on Nimbus Market and asking for small visual changes, which it made quickly. It also pointed out where our design could mislead, for example that the eyes show which companies are on the page but not which data they receive, and that the per-company score is our own formula. We added both points to this report. The sketch of Company Eyes was also drawn with Claude Code.

For Form Whisper we also used Claude Code (Anthropic) as a coding agent. We decided what the note should show (company names, a sentence per data type, staying visible until we type or click "OK"), and it wrote the code, the README section and a first draft of this section. We tested each version in Chrome on Nimbus Market and asked for changes, for example a lighter dot when a company colour was hard to see, and showing the note for all field types after feedback from our group.

**[TODO: tools and help for Task 1 and Task 2]**
