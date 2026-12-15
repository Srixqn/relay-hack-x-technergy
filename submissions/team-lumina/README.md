# team-lumina

## Team Members

Rupak Karki
Abhishek Shah
Prashant Adhikari

## Subsystem

TaskScheduler

A cross-platform desktop GUI subsystem that combines a live clock and holiday-aware monthly calendar with a slide-in task scheduler and an AI-powered advertisement prompt and media generator.

## Technologies Used

Language: Python 3

GUI & Graphics: pygame, pygame.gfxdraw, pygame.scrap

OS & Windowing: ctypes (windll.shcore, windll.user32, windll.dwmapi for Windows High-DPI, layered window translucency, and Windows 11 Acrylic/dark title bar), pygame._sdl2.video (macOS/Linux window opacity fallback)

Networking & Security: urllib.request, urllib.parse, ssl, socket, optional certifi

AI & Media APIs:

Text/Ad Prompts: Google Gemini REST API (gemini-3.8-flash, gemini-3.5-flash-lite, gemini-3.6-flash via :generateContent with ListModels discovery)

Image Generation: Google Gemini Interactions/Image APIs (gemini-nano-banana-3, gemini-nano-banana-2.1, gemini-3.1-flash-image-preview, gemini-3-pro-image-preview) with free-tier fallback to Pollinations (image.pollinations.ai)

Video Generation: Google Gemini Interactions API (gemini-omni-1.2-flash, gemini-omni-1.1-flash) with local Ken Burns motion video fallback (.mp4 with synthesized WAV audio via ffmpeg + wave/math, or pure-Python MJPEG .avi via struct)

Storage & Config: Local JSON (tasks.json), .env loader (GEMINI_API_KEY), optional holidays library (with built-in 2026 Nepal holidays)


## Features Implemented

Live System Dashboard: Real-time clock, current date, ISO week, day-of-year progress bar, and live network/AI readiness status (Online (Cloud AI ready), Online (No API key), or Offline (Template mode)).

Frosted-Glass, High-DPI Resizable UI: Scales across displays (min 740x640) with 90% translucent window styling (enable_glass_window) across Windows, macOS, and Linux.

Color-Coded Calendar Grid: Red palette for Saturdays and local Nepal holidays, light-blue for international observances, teal highlight for Today, and vertically stacked green task dots on scheduled dates.

Task Scheduler & Persistence: Slide-in right-side panel backed by tasks.json supporting adding, editing (e), and deleting (x) events, arrow-key navigation across panel controls, Ctrl+Arrow navigation across dates, auto-expanding multi-line inputs, and Ctrl+C/Ctrl+V/Ctrl+X clipboard support.

Per-Event AI Ad Prompting: Generates keyword-centered social media advertisement prompts (hero visual, headline hook, promotional angle, call-to-action) tied to each individual event in tasks.json, displaying an [AI] tag on task cards and a one-click Copy button.

Picture & Audiovisual Post Generation: Saves Picture Posts (.png/.jpg) and Audiovisual Posts (.mp4/.avi) into generated_posts/ with a Folder button to open the output directory directly.

## How to Run

Install Python 3.10+ and required/optional packages:

pip install pygame holidays certifi

Configure your Gemini API key (optional):
Create a .env file in the same folder as realtime_calendar_gui.py:

GEMINI_API_KEY=your_api_key_here

Launch the application:
python realtime_calendar_gui.py



## Limitations and Future Improvements

Paid-Tier Restrictions on Gemini Media Models: gemini-nano-banana-3 and gemini-omni-1.2-flash require a paid-tier Gemini API key; free-tier keys return HTTP 429 and automatically fall back to Pollinations images and local Ken Burns motion videos.

Local Video Fallback Without ffmpeg: Without ffmpeg on PATH, local audiovisual posts are saved as silent MJPEG .avi files, which are larger than H.264 .mp4 files.

Local-Only Storage: Events and tied prompts live in tasks.json without cloud synchronization, recurring event rules, or desktop alarm notifications.

Multi-Year Holiday Coverage: Built-in Nepal holidays cover 2026 natively; other years depend on the optional holidays package.

Future Improvements: Add recurring tasks and reminder alerts, Google Calendar / .ics sync, an in-app preview thumbnail for generated posts, and UI sliders for window opacity and theme accents.
