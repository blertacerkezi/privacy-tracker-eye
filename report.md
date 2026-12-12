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

### 2. Edge Stripes

A thin stripe at the edge of the page represents each detected tracking company, and hovering over a stripe shows the company name.

![One versus three trackers with a name on hover](docs/report-sketches/edge-stripes.png)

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

Edge Stripes. This makes the number of detected companies visible at a glance. The stripes sit at the edge of the page, and names appear only on hover so they take up little space. The existing list of detected companies gives us the data we need to build it.
