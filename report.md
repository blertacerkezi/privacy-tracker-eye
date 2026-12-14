# Assignment 3 — Privacy Tracker Eye

Fork: [blertacerkezi/privacy-tracker-eye](https://github.com/blertacerkezi/privacy-tracker-eye)

## Task 1 — Try it out

We tested Tracker Eye in Edge on Nimbus Market, 20 Minuten and Blick. On Nimbus Market, we used a made-up email address, tried the Google and Amazon skins, switched the data miners on and off, and tested the mock slider at 0% and 100%.

Q1. What works? The eye flew from the corner to the email field when typing started, making it clear which action it reacted to. Three miners appeared in the mock test, making data collection easier to picture.

Q2. What does not work? The cue came after typing began. The miners made it look as if a company had received the address, though the extension only detected tracking activity on the page. It was easier to count the detected companies in the panel, which showed two on 20 Minuten and one on Blick in our test.

Q3. What are the two most important problems?

1. When we click a field for personal information, there is no cue near the field that tracking companies have been detected on the page.
2. It is hard to tell how many companies were detected without opening the panel.

## Task 2 — Five ideas

1. Form Whisper. A note appears when we focus a field and explains what the detected tracking could mean before we type.

   [PNG](docs/report-sketches/form-whisper.png)
2. Company Eyes. Each detected company gets a small eye in its colours, and the eye opens wider as the company's tracking score rises.

   [PNG](docs/report-sketches/company-eyes.png)
3. Tracking Receipt. After filling in a form, we can open a receipt showing the field types we entered and the companies detected on the page.

   [PNG](docs/report-sketches/tracking-receipt.png)
4. Tracking Knock. With sound enabled, a short knock plays once per page visit and gets louder as the tracking score rises.

   [PNG](docs/report-sketches/tracking-knock.png)
5. Fingerprint Moment. When fingerprinting signals are detected, a clickable fingerprint icon explains what they mean.

   [PNG](docs/report-sketches/fingerprint-moment.png)

Why we chose Form Whisper. The timing addresses our first problem because the cue appears while we are deciding what to share. The extension already provides the field type and company information, and the small note can be dismissed.

Why we chose Company Eyes. A cluster of eyes makes the count easy to see, and company names appear on hover. We developed this from Edge Stripes to keep the feeling of being watched while using the company's detected activity to drive each eye.


## Tasks 3 and 4 — Prototypes and demo

Form Whisper shows the detected company count, names up to three companies, and explains a possible risk for the field type. The note closes when we start typing, leave the field, or select **OK**. On Nimbus Market's optional referral field, **Skip this field** moves focus to the shop's existing **Skip for now** link. That shortcut is specific to the test shop.

Company Eyes shows up to 20 small eyes and a count for any remaining companies. Hovering reveals the name, category, request count and score. Eye size follows relative request volume, and openness follows a prototype score based on requests, domains and cookies. The eyes can move to a focused field.

![Form Whisper on Nimbus Market](docs/report-sketches/form-whisper-screenshot.png)

![Company Eyes on Nimbus Market](docs/report-sketches/company-eyes-screenshot.png)


Both prototypes have their own popup switch and use existing detection signals and field metadata. They do not read, store or send typed text. A detected company was active on the page. The extension cannot tell whether it received a specific input. The risk statements are general examples, and the per-company score is an unvalidated prototype measure.

The 70-second demo shows each prototype separately on Nimbus Market, from **Create your free account** through the final step. Nimbus Market simulates tracker behaviour for the demo. The original eye and data miners were turned off during recording.

## Declaration of support and tools

Codex (OpenAI) and Claude Code (Anthropic) helped us build and test the two prototypes.