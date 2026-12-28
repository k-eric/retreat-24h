# 24-Hour Retreat Companion

A lightweight, offline-capable Progressive Web App (PWA) for running a structured 24-hour personal or group retreat.

## Features
- 10-block retreat schedule with start/pause/reset countdown timer
- 4-phase journal (Surrender, Ebenezer, Appraisal, Vision) auto-saved to `localStorage`
- Worship & sermon checklist with a 2-sentence takeaway cap
- `.ics` calendar export with 5-minute pre-phase alerts for locked-screen reminders
- 1-page blueprint copy and print/PDF export
- Flat Blue & Gold UI with no gradients or external build step

## Local Setup
Serve the folder over HTTP (required for Service Workers):

```bash
npx serve .