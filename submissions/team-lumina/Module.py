
import base64
import calendar
from datetime import date, datetime, timedelta
import io
import json
import math
import os
from pathlib import Path
import shutil
import socket
import ssl
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import wave
import pygame

try:
    import pygame.gfxdraw as gfxdraw
except ImportError:
    gfxdraw = None

# Optional `holidays` library for dynamic multi-year local holidays
try:
    import holidays as py_holidays
except ImportError:
    py_holidays = None

# Optional `certifi` CA bundle (helpful on MSYS2 / custom Python builds)
try:
    import certifi  # type: ignore[import-not-found]
except ImportError:
    certifi = None


# --- Window & Layout Constants ---
BASE_WIDTH = 1000
BASE_HEIGHT = 820
MIN_WIDTH = 740
MIN_HEIGHT = 640
FPS = 60
TASKS_FILE = Path(__file__).with_name("tasks.json")
ENV_FILE = Path(__file__).with_name(".env")
OUTPUT_DIR = Path(__file__).with_name("generated_posts")
GEMINI_CANDIDATE_MODELS = (
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.6-flash",
)
IMAGE_CANDIDATE_MODELS = (
    "gemini-nano-banana-3",
    "gemini-nano-banana-2.1",
    "gemini-3.1-flash-image-preview",
    "gemini-3-pro-image-preview",
)
VIDEO_CANDIDATE_MODELS = (
    "gemini-omni-1.2-flash",
    "gemini-omni-1.1-flash",
)

# --- Color Palette ---
BG_COLOR = (18, 22, 31)
CARD_BG = (28, 34, 48)
PANEL_BG = (24, 30, 43)
INPUT_BG = (17, 22, 32)
CELL_BG = (36, 44, 62)
CELL_SUNDAY_BG = (31, 38, 54)
CELL_OUTSIDE_BG = (23, 28, 39)

# Today & Selection accents
TODAY_BG = (45, 212, 191)          # Teal accent
TODAY_TEXT = (15, 23, 42)
SELECTED_BORDER = (250, 204, 21)   # Warm gold ring for tapped/selected day

# Red palette for Saturdays & local holidays
HOLIDAY_BG = (127, 29, 29)
HOLIDAY_BORDER = (239, 68, 68)
HOLIDAY_TEXT = (254, 226, 226)
HOLIDAY_ICON = (248, 113, 113)

# Light-blue palette for international days & other events
INTL_BG = (23, 62, 102)
INTL_BORDER = (56, 189, 248)
INTL_TEXT = (224, 242, 254)
INTL_ICON = (125, 211, 252)

# Green palette for scheduled tasks & online status
TASK_DOT = (74, 222, 128)
TASK_DOT_OUTLINE = (20, 83, 45)
TASK_BTN_BG = (22, 163, 74)
TASK_BTN_HOVER = (34, 197, 94)
DELETE_BTN_BG = (153, 27, 27)
DELETE_BTN_HOVER = (220, 38, 38)

# Indigo & Amber palettes for AI Prompt & Media Generators
AI_BTN_BG = (79, 70, 229)
AI_BTN_HOVER = (99, 102, 241)
AI_ACCENT = (165, 180, 252)
MEDIA_BTN_BG = (14, 116, 144)
MEDIA_BTN_HOVER = (6, 182, 212)

ACCENT = (56, 189, 248)
TEXT_PRIMARY = (241, 245, 249)
TEXT_MUTED = (148, 163, 184)
TEXT_SUNDAY = (165, 180, 252)
PROGRESS_TRACK = (45, 55, 75)
BORDER_COLOR = (51, 65, 85)
BUTTON_BG = (45, 55, 75)
BUTTON_HOVER = (64, 78, 104)

PANEL_FOCUS_ORDER = (
    "heading",
    "notes",
    "add_btn",
    "keywords",
    "ai_btn",
    "copy_btn",
    "media_pic",
    "media_vid",
    "media_gen",
    "media_open",
)


# --- Built-in Local Holidays (Nepal, 2026) ---
NEPAL_HOLIDAYS_2026: dict[tuple[int, int], str] = {
    (1, 11): "Prithvi Jayanti (Unity Day)",
    (1, 15): "Maghe Sankranti",
    (1, 30): "Martyrs' Day (Sahid Diwas)",
    (2, 19): "National Democracy Day",
    (3, 2): "Holi (Fagu Purnima)",
    (4, 14): "Nepali New Year 2083",
    (5, 1): "Buddha Jayanti / Labour Day",
    (5, 29): "Republic Day (Ganatantra Diwas)",
    (9, 20): "Constitution Day (National Day)",
    (10, 18): "Dashain (Maha Ashtami)",
    (10, 19): "Dashain (Maha Nawami)",
    (10, 20): "Dashain (Vijaya Dashami)",
    (10, 21): "Dashain (Ekadashi)",
    (11, 8): "Tihar (Laxmi Puja)",
    (11, 9): "Tihar (Gai Puja)",
    (11, 10): "Tihar (Govardhan Puja)",
    (11, 11): "Tihar (Bhai Tika)",
    (11, 15): "Chhath Parwa",
    (12, 25): "Christmas Day",
}

# --- Built-in Annual International Days (UN & Global Observances) ---
INTERNATIONAL_DAYS: dict[tuple[int, int], str] = {
    (1, 1): "New Year's Day",
    (1, 4): "World Braille Day",
    (1, 24): "International Day of Education",
    (2, 2): "World Wetlands Day",
    (2, 11): "Women & Girls in Science Day",
    (2, 21): "International Mother Language Day",
    (3, 3): "World Wildlife Day",
    (3, 8): "International Women's Day",
    (3, 20): "International Day of Happiness",
    (3, 21): "International Day of Forests",
    (3, 22): "World Water Day",
    (4, 7): "World Health Day",
    (4, 22): "International Mother Earth Day",
    (4, 23): "World Book & Copyright Day",
    (5, 1): "International Workers' Day",
    (5, 3): "World Press Freedom Day",
    (5, 15): "International Day of Families",
    (5, 20): "World Bee Day",
    (6, 5): "World Environment Day",
    (6, 21): "International Day of Yoga",
    (7, 18): "Nelson Mandela International Day",
    (8, 12): "International Youth Day",
    (8, 19): "World Humanitarian Day",
    (9, 15): "International Day of Democracy",
    (9, 21): "International Day of Peace",
    (9, 27): "World Tourism Day",
    (10, 5): "World Teachers' Day",
    (10, 16): "World Food Day",
    (10, 24): "United Nations Day",
    (11, 14): "World Diabetes Day",
    (11, 16): "International Day for Tolerance",
    (12, 1): "World AIDS Day",
    (12, 3): "Intl. Day of Persons with Disabilities",
    (12, 10): "Human Rights Day",
    (12, 11): "International Mountain Day",
}


def load_dotenv_file() -> None:
    """Load key=value pairs from a local .env file if present."""
    if not ENV_FILE.exists():
        return
    try:
        for raw_line in ENV_FILE.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = val
    except Exception:
        pass


def enable_high_dpi() -> float:
    """Enable native High-DPI awareness on Windows and return display scale."""
    if sys.platform == "win32":
        try:
            import ctypes

            try:
                ctypes.windll.shcore.SetProcessDpiAwareness(2)
            except Exception:
                ctypes.windll.user32.SetProcessDPIAware()

            try:
                hdc = ctypes.windll.user32.GetDC(0)
                dpi = ctypes.windll.gdi32.GetDeviceCaps(hdc, 88)
                ctypes.windll.user32.ReleaseDC(0, hdc)
                if dpi > 0:
                    return max(1.0, dpi / 96.0)
            except Exception:
                pass
        except Exception:
            pass
    return 1.0


def enable_glass_window(opacity: float = 0.90) -> None:
    """Enable frosted-glass window translucency across Windows, macOS, and Linux."""
    alpha_byte = max(180, min(255, int(255 * opacity)))
    if sys.platform == "win32":
        try:
            import ctypes

            hwnd = pygame.display.get_wm_info().get("window")
            if hwnd:
                user32 = ctypes.windll.user32
                gwl_exstyle = -20
                ws_ex_layered = 0x00080000
                lwa_alpha = 0x00000002
                ex_style = user32.GetWindowLongW(hwnd, gwl_exstyle)
                user32.SetWindowLongW(hwnd, gwl_exstyle, ex_style | ws_ex_layered)
                user32.SetLayeredWindowAttributes(hwnd, 0, alpha_byte, lwa_alpha)

                # Windows 11 dark title bar & Acrylic system backdrop (safe no-op on Win 10)
                try:
                    dwmapi = ctypes.windll.dwmapi
                    dark_mode = ctypes.c_int(1)
                    dwmapi.DwmSetWindowAttribute(
                        hwnd, 20, ctypes.byref(dark_mode), ctypes.sizeof(dark_mode)
                    )
                    acrylic_backdrop = ctypes.c_int(3)
                    dwmapi.DwmSetWindowAttribute(
                        hwnd, 38, ctypes.byref(acrylic_backdrop), ctypes.sizeof(acrylic_backdrop)
                    )
                except Exception:
                    pass
                return
        except Exception:
            pass

    # Cross-platform SDL2 fallback (macOS / Linux compositors)
    try:
        from pygame._sdl2.video import Window  # type: ignore[import-not-found]

        win = Window.from_display_module()
        win.opacity = opacity
    except Exception:
        pass


def build_ssl_context() -> ssl.SSLContext:
    """Build an SSL context compatible with Windows, MSYS2, macOS, and Linux."""
    if certifi is not None:
        return ssl.create_default_context(cafile=certifi.where())

    ctx = ssl.create_default_context()
    if sys.platform == "win32" and hasattr(ssl, "enum_certificates"):
        try:
            for cert, encoding, trust in ssl.enum_certificates("ROOT"):
                if encoding == "x509_asn" and (
                    trust is True or (isinstance(trust, set) and "1.3.6.1.5.5.7.3.1" in trust)
                ):
                    try:
                        ctx.load_verify_locations(cadata=cert)
                    except Exception:
                        pass
        except Exception:
            pass
    return ctx


def check_internet_connection(timeout: float = 3.0) -> bool:
    """Check whether the device can reach the Gemini API host over HTTPS."""
    try:
        with socket.create_connection(("generativelanguage.googleapis.com", 443), timeout=timeout):
            return True
    except OSError:
        return False


def load_tasks() -> dict[str, list[dict[str, str]]]:
    """Load scheduled tasks from tasks.json."""
    if not TASKS_FILE.exists():
        return {}
    try:
        data = json.loads(TASKS_FILE.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            return data
    except Exception:
        pass
    return {}


def save_tasks(tasks: dict[str, list[dict[str, str]]]) -> None:
    """Persist scheduled tasks to tasks.json."""
    try:
        TASKS_FILE.write_text(json.dumps(tasks, indent=2), encoding="utf-8")
    except Exception:
        pass


def get_events_for_year(year: int) -> dict[date, list[tuple[str, str]]]:
    """Return date -> list of (kind, name) for local holidays & international days."""
    events: dict[date, list[tuple[str, str]]] = {}

    if py_holidays is not None:
        try:
            np_holidays = py_holidays.country_holidays("NP", years=year)
            for dt, name in np_holidays.items():
                events.setdefault(dt, []).append(("local", name))
        except Exception:
            pass

    if year == 2026:
        for (m, d), name in NEPAL_HOLIDAYS_2026.items():
            dt = date(year, m, d)
            existing = [n for _, n in events.get(dt, [])]
            if name not in existing:
                events.setdefault(dt, []).append(("local", name))

    for (m, d), name in INTERNATIONAL_DAYS.items():
        dt = date(year, m, d)
        events.setdefault(dt, []).append(("intl", name))

    return events


def build_offline_fallback_prompt(
    target_date: date,
    day_events: list[tuple[str, str]],
    day_tasks: list[dict[str, str]],
    is_saturday: bool,
    keywords: str = "",
) -> str:
    """Create a prompt centered on the user's keywords (or the day's events if none)."""
    themes = [name for _, name in day_events]
    if is_saturday and not any(k == "local" for k, _ in day_events):
        themes.append("Saturday")
    for task in day_tasks:
        heading = task.get("heading", "").strip()
        if heading:
            themes.append(heading)

    date_label = target_date.strftime("%B %d, %Y")
    kw_clean = keywords.strip()

    if kw_clean:
        if themes:
            context_note = f" (tying into {'; '.join(themes[:2])} on {date_label})"
        else:
            context_note = f" for {date_label}"
        return (
            f"Design a high-converting social media advertisement for "
            f"\"{kw_clean}\"{context_note}: eye-catching hero visual, punchy "
            f"headline hook, promotional offer badge, and a clear call-to-action."
        )

    if themes:
        focus = "; ".join(themes[:3])
        return (
            f"Design a promotional social media advertisement for {date_label} "
            f"featuring {focus}: bold hero visual, compelling headline hook, "
            f"brand/offer tie-in, and a clear call-to-action."
        )
    return (
        f"Design a clean promotional social media advertisement for "
        f"{target_date.strftime('%A, %B %d, %Y')}: striking focal visual, "
        f"bold headline hook, value proposition, and a clear call-to-action."
    )


def discover_available_gemini_model(
    api_key: str, ssl_ctx: ssl.SSLContext, filter_word: str = ""
) -> str | None:
    """Query ListModels to find an active Gemini/Veo model matching filter_word."""
    url = "https://generativelanguage.googleapis.com/v1beta/models"
    req = urllib.request.Request(url, headers={"x-goog-api-key": api_key}, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=8, context=ssl_ctx) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        matches: list[str] = []
        for m in data.get("models", []):
            name = m.get("name", "").removeprefix("models/")
            methods = m.get("supportedGenerationMethods", [])
            if filter_word == "veo":
                if "veo" in name and "predictLongRunning" in methods:
                    matches.append(name)
            elif filter_word == "image":
                if "image" in name and "generateContent" in methods:
                    matches.append(name)
            else:
                if (
                    "gemini" in name
                    and "generateContent" in methods
                    and "tts" not in name
                    and "image" not in name
                ):
                    matches.append(name)
        if matches:
            return matches[-1]
    except Exception:
        pass
    return None


def call_gemini_generate_content(
    model_id: str,
    instruction: str,
    api_key: str,
    ssl_ctx: ssl.SSLContext,
) -> str:
    """Call Gemini generateContent REST endpoint for a specific model_id."""
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent"
    payload = json.dumps({"contents": [{"parts": [{"text": instruction}]}]}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=12, context=ssl_ctx) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    candidates = body.get("candidates", [])
    if candidates:
        parts = candidates[0].get("content", {}).get("parts", [])
        return "".join(p.get("text", "") for p in parts).strip()
    return ""


def generate_ai_content_prompt(
    target_date: date,
    day_events: list[tuple[str, str]],
    day_tasks: list[dict[str, str]],
    is_saturday: bool,
    keywords: str = "",
) -> tuple[str, str, bool]:
    """Generate a content-creation prompt centered around the user's keywords."""
    online = check_internet_connection()
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return (
            build_offline_fallback_prompt(
                target_date, day_events, day_tasks, is_saturday, keywords
            ),
            "Offline template (set GEMINI_API_KEY for cloud AI)",
            online,
        )

    if not online:
        return (
            build_offline_fallback_prompt(
                target_date, day_events, day_tasks, is_saturday, keywords
            ),
            "Offline template (no internet connection)",
            False,
        )

    event_names = [name for _, name in day_events]
    if is_saturday and not any(k == "local" for k, _ in day_events):
        event_names.append("Saturday (Weekly Holiday)")
    task_lines = [
        f"- {t['heading']}" + (f": {t['notes']}" if t.get("notes") else "")
        for t in day_tasks
    ]
    kw_clean = keywords.strip()

    if kw_clean:
        focus_rule = (
            f"Primary Topic & Keywords (MOST IMPORTANT): {kw_clean}\n"
            "Make these keywords the central subject and goal of the prompt "
            "(for example, a sale, campaign, or visual concept), while naturally "
            "weaving in the selected date and any relevant observances or tasks."
        )
    else:
        focus_rule = (
            "Primary Topic: Theme the prompt around this exact day, its "
            "observances, and its scheduled tasks."
        )

    instruction = (
        f"{focus_rule}\n\n"
        f"Selected Date: {target_date.strftime('%A, %B %d, %Y')}\n"
        f"Holidays / Observances: {', '.join(event_names) or 'None'}\n"
        f"Scheduled Tasks:\n{chr(10).join(task_lines) or 'None'}\n\n"
        "Write ONE concise, ready-to-use social media advertisement prompt "
        "(under 50 words) for an AI ad generator—include the hero visual, "
        "headline hook, promotional angle, and call-to-action. Output only the prompt text."
    )

    ssl_ctx = build_ssl_context()
    err_note = "network error"

    for model_id in GEMINI_CANDIDATE_MODELS:
        try:
            text = call_gemini_generate_content(model_id, instruction, api_key, ssl_ctx)
            if text:
                return text, f"Cloud AI ({model_id})", True
        except urllib.error.HTTPError as exc:
            err_note = f"API HTTP {exc.code}"
            if exc.code == 404:
                continue
            break
        except urllib.error.URLError as exc:
            err_note = f"Connection error ({exc.reason})"
            break
        except (TimeoutError, ValueError, KeyError, OSError) as exc:
            err_note = type(exc).__name__
            break

    if err_note == "API HTTP 404":
        discovered = discover_available_gemini_model(api_key, ssl_ctx)
        if discovered:
            try:
                text = call_gemini_generate_content(discovered, instruction, api_key, ssl_ctx)
                if text:
                    return text, f"Cloud AI ({discovered})", True
            except urllib.error.HTTPError as exc:
                err_note = f"API HTTP {exc.code}"
            except Exception as exc:
                err_note = type(exc).__name__

    return (
        build_offline_fallback_prompt(
            target_date, day_events, day_tasks, is_saturday, keywords
        ),
        f"Fallback template ({err_note})",
        online,
    )


def save_fallback_poster(target_date: date, prompt_text: str, media_mode: str, note: str) -> Path:
    """Render and save a clean fallback poster PNG into generated_posts/."""
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%H%M%S")
    out_path = OUTPUT_DIR / f"{target_date.isoformat()}_{media_mode}_poster_{stamp}.png"

    surf = pygame.Surface((1080, 1080))
    surf.fill((18, 22, 31))
    pygame.draw.rect(surf, (28, 34, 48), pygame.Rect(56, 56, 968, 968), border_radius=28)
    pygame.draw.rect(surf, (79, 70, 229), pygame.Rect(56, 56, 968, 968), width=4, border_radius=28)

    f_hdr = pygame.font.SysFont("segoeui,arial", 46, bold=True)
    f_sub = pygame.font.SysFont("segoeui,arial", 28, bold=True)
    f_body = pygame.font.SysFont("segoeui,arial", 34)
    f_foot = pygame.font.SysFont("segoeui,arial", 22)

    surf.blit(f_sub.render(target_date.strftime("%A, %B %d, %Y").upper(), True, (45, 212, 191)), (108, 120))
    title_lbl = "PICTURE POST" if media_mode == "picture" else "AUDIOVISUAL STORYBOARD"
    surf.blit(f_hdr.render(title_lbl, True, (241, 245, 249)), (108, 175))
    pygame.draw.line(surf, (56, 189, 248), (108, 250), (972, 250), 3)

    lines = wrap_text(prompt_text, f_body, 860)
    for i, line in enumerate(lines[:14]):
        surf.blit(f_body.render(line, True, (226, 232, 240)), (108, 290 + i * 48))

    surf.blit(f_foot.render(note, True, (148, 163, 184)), (108, 955))
    pygame.image.save(surf, str(out_path))
    return out_path


def _extract_interaction_media(
    body: dict[str, object], wanted_type: str
) -> tuple[bytes | None, str | None, str]:
    """Extract inline base64 bytes or URI from a v1beta/interactions response."""
    containers: list[object] = []
    steps = body.get("steps")
    if isinstance(steps, list):
        containers.extend(steps)
    outputs = body.get("outputs")
    if isinstance(outputs, list):
        containers.extend(outputs)

    for step in containers:
        if not isinstance(step, dict):
            continue
        raw_content = step.get("content")
        items = raw_content if isinstance(raw_content, list) else [step]
        for item in items:
            if not isinstance(item, dict):
                continue
            if item.get("type") == wanted_type:
                mime = str(item.get("mime_type") or item.get("mimeType") or "")
                b64 = item.get("data")
                if isinstance(b64, str) and b64:
                    return base64.b64decode(b64), None, mime
                uri = item.get("uri")
                if isinstance(uri, str) and uri:
                    return None, uri, mime
    return None, None, ""


def _try_pollinations_image(prompt_text: str, ssl_ctx: ssl.SSLContext) -> tuple[bytes, str] | None:
    """Free-tier AI image fallback via Pollinations.ai when Gemini image quota is 0."""
    clean_prompt = " ".join(prompt_text.split())[:420]
    encoded = urllib.parse.quote(clean_prompt, safe="")
    url = f"https://image.pollinations.ai/prompt/{encoded}?width=1024&height=1024&nologo=true"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"},
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=60, context=ssl_ctx) as resp:
            ctype = (resp.headers.get("Content-Type") or "").lower()
            data = resp.read()
        if len(data) > 5000 and ("image" in ctype or data[:4] in (b"\x89PNG", b"\xff\xd8\xff\xe0", b"\xff\xd8\xff\xe1")):
            ext = "jpg" if ("jpeg" in ctype or data[:3] == b"\xff\xd8\xff") else "png"
            return data, ext
    except Exception:
        pass
    return None


def _try_gemini_image_bytes(
    prompt_text: str, api_key: str, ssl_ctx: ssl.SSLContext
) -> tuple[bytes, str, str] | None:
    """Try all Gemini/Nano Banana image models; return (bytes, ext, model_id) or None."""
    models: list[str] = list(IMAGE_CANDIDATE_MODELS)
    for fw in ("banana", "image"):
        discovered = discover_available_gemini_model(api_key, ssl_ctx, filter_word=fw)
        if discovered and discovered not in models:
            models.append(discovered)

    for model_id in models:
        if "nano-banana" in model_id:
            url = "https://generativelanguage.googleapis.com/v1beta/interactions"
            payload = json.dumps({
                "model": model_id,
                "input": prompt_text,
                "response_format": {"type": "image", "mime_type": "image/png", "aspect_ratio": "1:1"},
            }).encode("utf-8")
        else:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent"
            payload = json.dumps({
                "contents": [{"parts": [{"text": prompt_text}]}],
                "generationConfig": {"responseModalities": ["TEXT", "IMAGE"]},
            }).encode("utf-8")

        req = urllib.request.Request(
            url,
            data=payload,
            headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=90, context=ssl_ctx) as resp:
                body = json.loads(resp.read().decode("utf-8"))

            if "nano-banana" in model_id:
                img_bytes, img_uri, mime = _extract_interaction_media(body, "image")
                if img_bytes:
                    ext = "jpg" if "jpeg" in mime else "png"
                    return img_bytes, ext, model_id
                if img_uri:
                    dl_req = urllib.request.Request(img_uri, headers={"x-goog-api-key": api_key}, method="GET")
                    with urllib.request.urlopen(dl_req, timeout=60, context=ssl_ctx) as dl_resp:
                        img_bytes = dl_resp.read()
                    ext = "jpg" if "jpeg" in mime else "png"
                    return img_bytes, ext, model_id
            else:
                for cand in (body.get("candidates") or []):
                    for part in ((cand.get("content") or {}).get("parts") or []):
                        inline = part.get("inlineData") or part.get("inline_data")
                        if inline and inline.get("data"):
                            img_bytes = base64.b64decode(inline["data"])
                            mime = inline.get("mimeType", "image/png")
                            ext = "jpg" if "jpeg" in mime else "png"
                            return img_bytes, ext, model_id
        except urllib.error.HTTPError as exc:
            if exc.code in (400, 402, 403, 404, 429):
                continue
            break
        except Exception:
            break
    return None


def _write_mjpeg_avi(
    out_path: Path, frames_jpeg: list[bytes], width: int, height: int, fps: int = 24
) -> None:
    """Write a spec-compliant MJPEG .avi video file using only Python stdlib."""
    total_frames = len(frames_jpeg)
    max_frame = max((len(f) for f in frames_jpeg), default=0)
    us_per_frame = int(1_000_000 / max(1, fps))

    movi_chunks = bytearray()
    idx_entries = bytearray()
    offset = 4  # relative to 'movi' fourcc
    for frame in frames_jpeg:
        flen = len(frame)
        movi_chunks.extend(b"00dc")
        movi_chunks.extend(struct.pack("<I", flen))
        movi_chunks.extend(frame)
        if flen % 2 == 1:
            movi_chunks.append(0)
        idx_entries.extend(struct.pack("<4sIII", b"00dc", 0x10, offset, flen))
        offset += 8 + flen + (flen % 2)

    avih = struct.pack(
        "<IIIIIIIIIIIIII",
        us_per_frame,
        max_frame * fps,
        0,
        0x10,  # AVIF_HASINDEX
        total_frames,
        0,
        1,
        max_frame,
        width,
        height,
        0, 0, 0, 0,
    )
    strh = struct.pack(
        "<4s4sIHHIIIIIIIIhhhh",
        b"vids",
        b"MJPG",
        0,
        0,
        0,
        0,
        1,
        fps,
        0,
        total_frames,
        max_frame,
        10000,
        0,
        0, 0, width, height,
    )
    strf = struct.pack(
        "<IIIHH4sIIIII",
        40,
        width,
        height,
        1,
        24,
        b"MJPG",
        max_frame,
        0, 0, 0, 0,
    )

    strl_body = b"strl" + b"strh" + struct.pack("<I", len(strh)) + strh + b"strf" + struct.pack("<I", len(strf)) + strf
    strl_list = b"LIST" + struct.pack("<I", len(strl_body)) + strl_body

    hdrl_body = b"hdrl" + b"avih" + struct.pack("<I", len(avih)) + avih + strl_list
    hdrl_list = b"LIST" + struct.pack("<I", len(hdrl_body)) + hdrl_body

    movi_body = b"movi" + bytes(movi_chunks)
    movi_list = b"LIST" + struct.pack("<I", len(movi_body)) + movi_body

    idx1 = b"idx1" + struct.pack("<I", len(idx_entries)) + bytes(idx_entries)

    riff_body = b"AVI " + hdrl_list + movi_list + idx1
    out_path.write_bytes(b"RIFF" + struct.pack("<I", len(riff_body)) + riff_body)


def _write_ambient_wav(wav_path: Path, duration_sec: float = 5.0, sample_rate: int = 22050) -> None:
    """Synthesize a gentle warm major-chord chime/pad WAV track."""
    n_samples = int(duration_sec * sample_rate)
    freqs = (261.63, 329.63, 392.00, 523.25)  # C4-E4-G4-C5
    buf = bytearray()
    for i in range(n_samples):
        t = i / sample_rate
        env = min(1.0, t / 0.6) * min(1.0, max(0.0, (duration_sec - t) / 0.8))
        val = 0.0
        for idx, f in enumerate(freqs):
            chime = math.exp(-0.5 * max(0.0, t - idx * 0.25)) if t >= idx * 0.25 else 0.0
            val += (0.45 * chime + 0.25) * math.sin(2.0 * math.pi * f * t)
        sample = max(-32767, min(32767, int(val * env * 3200)))
        buf.extend(struct.pack("<h", sample))
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(bytes(buf))


def _create_local_audiovisual_video(
    target_date: date,
    prompt_text: str,
    stamp: str,
    bg_bytes: bytes | None,
    img_source: str,
) -> tuple[str, str]:
    """Render an animated Ken Burns + particles + caption video (.mp4 via ffmpeg, or .avi)."""
    w, h = 1280, 720
    fps = 24
    total_frames = fps * 5  # 5-second clip

    bg_surf: pygame.Surface | None = None
    if bg_bytes:
        try:
            loaded = pygame.image.load(io.BytesIO(bg_bytes))
            bg_surf = loaded.convert()
        except Exception:
            bg_surf = None

    title_font = pygame.font.SysFont("Segoe UI", 30, bold=True)
    body_font = pygame.font.SysFont("Segoe UI", 22)
    date_txt = target_date.strftime("%A, %B %d, %Y").upper()
    caption_lines = wrap_text(prompt_text, body_font, w - 120)[:2]

    # Deterministic sparkle particles
    particles = [
        ((i * 97) % w, (i * 53) % h, 2 + (i % 4), 1.2 + (i % 5) * 0.35)
        for i in range(28)
    ]

    ffmpeg_bin = shutil.which("ffmpeg")
    if ffmpeg_bin:
        out_path = OUTPUT_DIR / f"{target_date.isoformat()}_audiovisual_{stamp}.mp4"
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp = Path(tmpdir)
            for f_i in range(total_frames):
                prog = f_i / max(1, total_frames - 1)
                frame = pygame.Surface((w, h))
                if bg_surf is not None:
                    zoom = 1.0 + 0.12 * prog
                    sw, sh = int(w * zoom), int(h * zoom)
                    scaled = pygame.transform.smoothscale(bg_surf, (sw, sh))
                    ox = -int((sw - w) * (0.3 + 0.4 * prog))
                    oy = -int((sh - h) * 0.5)
                    frame.blit(scaled, (ox, oy))
                else:
                    frame.fill((20, 26, 40))

                for px, py, pr, spd in particles:
                    nx = int((px + f_i * spd * 1.4) % w)
                    ny = int((py - f_i * spd * 1.8) % h)
                    pygame.draw.circle(frame, (240, 248, 255), (nx, ny), pr)

                bar = pygame.Surface((w, 130), pygame.SRCALPHA)
                bar.fill((12, 16, 26, 195))
                frame.blit(bar, (0, h - 130))
                frame.blit(title_font.render(date_txt, True, TODAY_BG), (48, h - 114))
                for li, line in enumerate(caption_lines):
                    frame.blit(body_font.render(line, True, TEXT_PRIMARY), (48, h - 72 + li * 28))

                pygame.image.save(frame, str(tmp / f"f_{f_i:04d}.png"))

            wav_path = tmp / "audio.wav"
            _write_ambient_wav(wav_path, duration_sec=5.0)
            cmd = [
                ffmpeg_bin, "-y",
                "-framerate", str(fps),
                "-i", str(tmp / "f_%04d.png"),
                "-i", str(wav_path),
                "-c:v", "libx264", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-shortest",
                str(out_path),
            ]
            res = subprocess.run(cmd, capture_output=True, timeout=60)
            if res.returncode == 0 and out_path.exists():
                return out_path.name, f"Saved video .mp4 ({img_source})"

    # Pure-Python MJPEG .avi fallback (zero external dependencies)
    out_avi = OUTPUT_DIR / f"{target_date.isoformat()}_audiovisual_{stamp}.avi"
    frames_jpeg: list[bytes] = []
    for f_i in range(total_frames):
        prog = f_i / max(1, total_frames - 1)
        frame = pygame.Surface((w, h))
        if bg_surf is not None:
            zoom = 1.0 + 0.12 * prog
            sw, sh = int(w * zoom), int(h * zoom)
            scaled = pygame.transform.smoothscale(bg_surf, (sw, sh))
            ox = -int((sw - w) * (0.3 + 0.4 * prog))
            oy = -int((sh - h) * 0.5)
            frame.blit(scaled, (ox, oy))
        else:
            frame.fill((20, 26, 40))

        for px, py, pr, spd in particles:
            nx = int((px + f_i * spd * 1.4) % w)
            ny = int((py - f_i * spd * 1.8) % h)
            pygame.draw.circle(frame, (240, 248, 255), (nx, ny), pr)

        bar = pygame.Surface((w, 130), pygame.SRCALPHA)
        bar.fill((12, 16, 26, 195))
        frame.blit(bar, (0, h - 130))
        frame.blit(title_font.render(date_txt, True, TODAY_BG), (48, h - 114))
        for li, line in enumerate(caption_lines):
            frame.blit(body_font.render(line, True, TEXT_PRIMARY), (48, h - 72 + li * 28))

        jbuf = io.BytesIO()
        pygame.image.save(frame, jbuf, "JPEG")
        frames_jpeg.append(jbuf.getvalue())

    _write_mjpeg_avi(out_avi, frames_jpeg, w, h, fps=fps)
    return out_avi.name, f"Saved video .avi ({img_source})"


def generate_media_post(
    target_date: date,
    prompt_text: str,
    media_mode: str,
) -> tuple[str, str]:
    """
    Generate either a 'picture' (.png/.jpg) or 'audiovisual' (.mp4/.avi) post
    using the generated prompt and save it in generated_posts/.
    Returns (saved_filename, status_label).
    """
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%H%M%S")
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    online = check_internet_connection()
    ssl_ctx = build_ssl_context()

    if media_mode == "picture":
        if api_key and online:
            gem_res = _try_gemini_image_bytes(prompt_text, api_key, ssl_ctx)
            if gem_res is not None:
                img_bytes, ext, model_id = gem_res
                out_path = OUTPUT_DIR / f"{target_date.isoformat()}_picture_{stamp}.{ext}"
                out_path.write_bytes(img_bytes)
                return out_path.name, f"Saved AI image ({model_id})"

        if online:
            pol_res = _try_pollinations_image(prompt_text, ssl_ctx)
            if pol_res is not None:
                img_bytes, ext = pol_res
                out_path = OUTPUT_DIR / f"{target_date.isoformat()}_picture_{stamp}.{ext}"
                out_path.write_bytes(img_bytes)
                return out_path.name, "Saved AI image (Free AI)"

        reason = "Offline" if not online else "API unavailable"
        path = save_fallback_poster(target_date, prompt_text, media_mode, f"Fallback ({reason})")
        return path.name, f"Fallback poster ({reason})"

    # Audiovisual Post: try Gemini Omni 1.2 Flash first
    if api_key and online:
        video_models: list[str] = list(VIDEO_CANDIDATE_MODELS)
        discovered = discover_available_gemini_model(api_key, ssl_ctx, filter_word="omni")
        if discovered and discovered not in video_models:
            video_models.append(discovered)

        for model_id in video_models:
            url = "https://generativelanguage.googleapis.com/v1beta/interactions"
            payload = json.dumps({
                "model": model_id,
                "input": prompt_text,
                "response_format": {
                    "type": "video",
                    "aspect_ratio": "16:9",
                    "resolution": "720p",
                    "duration": "8s",
                },
            }).encode("utf-8")
            req = urllib.request.Request(
                url,
                data=payload,
                headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=180, context=ssl_ctx) as resp:
                    body = json.loads(resp.read().decode("utf-8"))
                vid_bytes, vid_uri, _ = _extract_interaction_media(body, "video")
                if vid_bytes:
                    out_path = OUTPUT_DIR / f"{target_date.isoformat()}_audiovisual_{stamp}.mp4"
                    out_path.write_bytes(vid_bytes)
                    return out_path.name, f"Saved AI video ({model_id})"
                if vid_uri:
                    dl_req = urllib.request.Request(vid_uri, headers={"x-goog-api-key": api_key}, method="GET")
                    with urllib.request.urlopen(dl_req, timeout=90, context=ssl_ctx) as v_resp:
                        vid_bytes = v_resp.read()
                    out_path = OUTPUT_DIR / f"{target_date.isoformat()}_audiovisual_{stamp}.mp4"
                    out_path.write_bytes(vid_bytes)
                    return out_path.name, f"Saved AI video ({model_id})"
            except urllib.error.HTTPError as exc:
                if exc.code in (400, 402, 403, 404, 429):
                    continue
                break
            except Exception:
                break

    # Real local animated video using AI artwork (if online) or styled backdrop
    bg_bytes: bytes | None = None
    img_source = "Local Motion"
    if api_key and online:
        gem_res = _try_gemini_image_bytes(prompt_text, api_key, ssl_ctx)
        if gem_res is not None:
            bg_bytes, _, img_source = gem_res
    if bg_bytes is None and online:
        pol_res = _try_pollinations_image(prompt_text, ssl_ctx)
        if pol_res is not None:
            bg_bytes, _ = pol_res
            img_source = "Free AI + Motion"

    return _create_local_audiovisual_video(target_date, prompt_text, stamp, bg_bytes, img_source)


def open_output_folder() -> None:
    """Open generated_posts/ in the OS file explorer."""
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    try:
        if sys.platform == "win32":
            os.startfile(str(OUTPUT_DIR))  # type: ignore[attr-defined]
        elif sys.platform == "darwin":
            subprocess.Popen(["open", str(OUTPUT_DIR)])
        else:
            subprocess.Popen(["xdg-open", str(OUTPUT_DIR)])
    except Exception:
        pass


def copy_to_clipboard(text: str) -> bool:
    """Copy text to the OS clipboard using pygame.scrap or tkinter fallback."""
    if not text:
        return False
    try:
        put_text_fn = getattr(pygame.scrap, "put_text", None)
        if callable(put_text_fn):
            put_text_fn(text)
            return True
        pygame.scrap.put(pygame.SCRAP_TEXT, text.encode("utf-8"))
        return True
    except Exception:
        pass
    try:
        import tkinter as tk

        root = tk.Tk()
        root.withdraw()
        root.clipboard_clear()
        root.clipboard_append(text)
        root.update()
        root.destroy()
        return True
    except Exception:
        return False


def paste_from_clipboard() -> str:
    """Read plain text from the OS clipboard using pygame.scrap or tkinter."""
    try:
        get_text_fn = getattr(pygame.scrap, "get_text", None)
        if callable(get_text_fn):
            val = get_text_fn()
            if isinstance(val, str) and val:
                return val.replace("\r\n", "\n").replace("\x00", "")
        raw = pygame.scrap.get(pygame.SCRAP_TEXT)
        if isinstance(raw, bytes) and raw:
            return raw.decode("utf-8", errors="ignore").replace("\r\n", "\n").replace("\x00", "")
    except Exception:
        pass
    try:
        import tkinter as tk

        root = tk.Tk()
        root.withdraw()
        val = root.clipboard_get()
        root.destroy()
        if isinstance(val, str):
            return val.replace("\r\n", "\n")
    except Exception:
        pass
    return ""


def build_fonts(scale: float) -> dict[str, pygame.font.Font]:
    """Create crisp, scaled fonts for the current physical pixel resolution."""
    def sz(base: int, minimum: int = 11) -> int:
        return max(minimum, int(round(base * scale)))

    ui_sans = "segoeui,inter,dejavusans,arial,helvetica"
    ui_mono = "cascadiamono,consolas,dejavusansmono,monospace"

    return {
        "clock": pygame.font.SysFont(ui_mono, sz(34, 22), bold=True),
        "title": pygame.font.SysFont(ui_sans, sz(24, 17), bold=True),
        "panel_title": pygame.font.SysFont(ui_sans, sz(19, 15), bold=True),
        "sub": pygame.font.SysFont(ui_sans, sz(14, 12)),
        "weekday": pygame.font.SysFont(ui_sans, sz(14, 12), bold=True),
        "day": pygame.font.SysFont(ui_sans, sz(19, 14), bold=True),
        "small": pygame.font.SysFont(ui_sans, sz(12, 11)),
    }


def draw_aa_circle(
    surface: pygame.Surface,
    x: int,
    y: int,
    radius: int,
    color: tuple[int, int, int],
) -> None:
    """Draw a smooth anti-aliased filled circle."""
    if gfxdraw is not None and radius > 0:
        gfxdraw.filled_circle(surface, int(x), int(y), int(radius), color)
        gfxdraw.aacircle(surface, int(x), int(y), int(radius), color)
    else:
        pygame.draw.circle(surface, color, (int(x), int(y)), int(radius))


def draw_rounded_rect(
    surface: pygame.Surface,
    color: tuple[int, int, int],
    rect: pygame.Rect,
    radius: int = 10,
    border_color: tuple[int, int, int] | None = None,
    border_width: int = 1,
) -> None:
    """Draw a rounded rectangle with an optional border."""
    pygame.draw.rect(surface, color, rect, border_radius=radius)
    if border_color is not None:
        pygame.draw.rect(surface, border_color, rect, width=border_width, border_radius=radius)


def draw_holiday_icon(
    surface: pygame.Surface,
    x: int,
    y: int,
    color: tuple[int, int, int],
    is_local: bool,
    size: int = 5,
) -> None:
    """Draw a crisp corner icon (diamond for local/Saturday, ringed dot for events)."""
    if is_local:
        points = [(x, y - size), (x + size, y), (x, y + size), (x - size, y)]
        if gfxdraw is not None:
            gfxdraw.filled_polygon(surface, points, color)
            gfxdraw.aapolygon(surface, points, color)
        else:
            pygame.draw.polygon(surface, color, points)
    else:
        if gfxdraw is not None:
            gfxdraw.aacircle(surface, int(x), int(y), int(size), color)
            if size >= 4:
                gfxdraw.aacircle(surface, int(x), int(y), int(size - 1), color)
        else:
            pygame.draw.circle(surface, color, (x, y), size, width=max(1, size // 2))
        draw_aa_circle(surface, x, y, max(2, size // 2), color)


def shift_month(year: int, month: int, delta: int) -> tuple[int, int]:
    """Shift (year, month) by delta months (+1 or -1)."""
    month += delta
    if month < 1:
        return year - 1, 12
    if month > 12:
        return year + 1, 1
    return year, month


def fit_text(text: str, font: pygame.font.Font, max_width: int) -> str:
    """Truncate text with an ellipsis so it fits inside max_width pixels."""
    if font.size(text)[0] <= max_width:
        return text
    trimmed = text
    while len(trimmed) > 1 and font.size(trimmed + "…")[0] > max_width:
        trimmed = trimmed[:-1]
    return trimmed + "…"


def wrap_text(text: str, font: pygame.font.Font, max_width: int) -> list[str]:
    """Wrap text (preserving explicit newlines) to fit inside max_width."""
    lines: list[str] = []
    for paragraph in text.split("\n"):
        if not paragraph:
            lines.append("")
            continue
        words = paragraph.split(" ")
        current = ""
        for word in words:
            candidate = word if not current else f"{current} {word}"
            if font.size(candidate)[0] <= max_width:
                current = candidate
            else:
                if current:
                    lines.append(current)
                while font.size(word)[0] > max_width and len(word) > 1:
                    cut = len(word) - 1
                    while cut > 1 and font.size(word[:cut])[0] > max_width:
                        cut -= 1
                    lines.append(word[:cut])
                    word = word[cut:]
                current = word
        lines.append(current)
    return lines


def step_panel_focus(current: str | None, delta: int) -> str:
    """Move focus up/down across the Task Scheduler menu controls."""
    if current not in PANEL_FOCUS_ORDER:
        return PANEL_FOCUS_ORDER[0]
    idx = (PANEL_FOCUS_ORDER.index(current) + delta) % len(PANEL_FOCUS_ORDER)
    return PANEL_FOCUS_ORDER[idx]


def ease_out_cubic(t: float) -> float:
    """Smooth cubic ease-out curve for the slide-in panel."""
    return 1.0 - (1.0 - t) ** 3


def main() -> None:
    load_dotenv_file()
    dpi_scale = enable_high_dpi()
    pygame.init()
    pygame.key.set_repeat(350, 35)

    init_w = int(BASE_WIDTH * dpi_scale)
    init_h = int(BASE_HEIGHT * dpi_scale)
    min_w = int(MIN_WIDTH * dpi_scale)
    min_h = int(MIN_HEIGHT * dpi_scale)

    screen = pygame.display.set_mode((init_w, init_h), pygame.RESIZABLE)
    enable_glass_window(0.90)
    pygame.display.set_caption("Real-Time Calendar, Scheduler & AI Studio")
    try:
        pygame.scrap.init()
    except Exception:
        pass
    clock = pygame.time.Clock()

    cal = calendar.Calendar(firstweekday=calendar.SUNDAY)

    initial_now = datetime.now().astimezone()
    view_year = initial_now.year
    view_month = initial_now.month
    last_real_date = initial_now.date()

    year_cache: dict[int, dict[date, list[tuple[str, str]]]] = {
        view_year: get_events_for_year(view_year)
    }
    tasks_by_date: dict[str, list[dict[str, str]]] = load_tasks()

    selected_date: date | None = None
    panel_open = False
    panel_anim = 0.0
    active_field: str | None = None
    editing_index: int | None = None
    heading_input = ""
    notes_input = ""
    keywords_input = ""

    ai_prompts_by_date: dict[str, tuple[str, str]] = {}
    ai_loading = False
    media_mode = "picture"  # "picture" | "audiovisual"
    media_loading = False
    media_status_by_date: dict[str, tuple[str, str]] = {}
    net_status: bool | None = None
    ai_lock = threading.Lock()
    copied_until_ms = 0

    def refresh_network_status() -> None:
        def worker() -> None:
            nonlocal net_status
            online = check_internet_connection()
            with ai_lock:
                net_status = online

        threading.Thread(target=worker, daemon=True).start()

    refresh_network_status()

    def get_active_ai_entry(dt_obj: date | None) -> tuple[str, str] | None:
        if dt_obj is None:
            return None
        key = dt_obj.isoformat()
        if editing_index is not None:
            day_list = tasks_by_date.get(key, [])
            if 0 <= editing_index < len(day_list):
                t = day_list[editing_index]
                if t.get("ai_prompt"):
                    return (t["ai_prompt"], t.get("ai_source", "Saved AI Prompt"))
            return None
        return ai_prompts_by_date.get(key)

    def get_active_media_entry(dt_obj: date | None) -> tuple[str, str] | None:
        if dt_obj is None:
            return None
        key = dt_obj.isoformat()
        if editing_index is not None:
            day_list = tasks_by_date.get(key, [])
            if 0 <= editing_index < len(day_list):
                t = day_list[editing_index]
                if t.get("media_file"):
                    return (t["media_file"], t.get("media_status", "Saved Media"))
            return None
        return media_status_by_date.get(key)

    def trigger_ai_prompt(
        target_dt: date,
        day_ev: list[tuple[str, str]],
        day_tk: list[dict[str, str]],
        kw: str,
        target_task_idx: int | None = None,
    ) -> None:
        nonlocal ai_loading
        with ai_lock:
            if ai_loading:
                return
            ai_loading = True
        is_sat = target_dt.weekday() == 5
        focused_tasks = (
            [day_tk[target_task_idx]]
            if target_task_idx is not None and 0 <= target_task_idx < len(day_tk)
            else day_tk
        )

        def worker() -> None:
            nonlocal ai_loading, net_status
            prompt_txt, source_lbl, online = generate_ai_content_prompt(
                target_dt, day_ev, focused_tasks, is_sat, kw
            )
            with ai_lock:
                net_status = online
                key = target_dt.isoformat()
                if target_task_idx is not None and key in tasks_by_date and 0 <= target_task_idx < len(tasks_by_date[key]):
                    ev_title = tasks_by_date[key][target_task_idx].get("heading", "Event")
                    tasks_by_date[key][target_task_idx]["keywords"] = kw.strip()
                    tasks_by_date[key][target_task_idx]["ai_prompt"] = prompt_txt
                    tasks_by_date[key][target_task_idx]["ai_source"] = f"{source_lbl} • {ev_title[:18]}"
                    save_tasks(tasks_by_date)
                else:
                    ai_prompts_by_date[key] = (prompt_txt, source_lbl)
                ai_loading = False

        threading.Thread(target=worker, daemon=True).start()

    def trigger_media_generation(
        target_dt: date,
        day_ev: list[tuple[str, str]],
        day_tk: list[dict[str, str]],
        target_task_idx: int | None = None,
    ) -> None:
        nonlocal media_loading
        with ai_lock:
            if media_loading:
                return
            existing = get_active_ai_entry(target_dt)
            media_loading = True
        mode_snapshot = media_mode
        focused_tasks = (
            [day_tk[target_task_idx]]
            if target_task_idx is not None and 0 <= target_task_idx < len(day_tk)
            else day_tk
        )
        prompt_to_use = (
            existing[0]
            if existing is not None
            else build_offline_fallback_prompt(target_dt, day_ev, focused_tasks, target_dt.weekday() == 5, keywords_input)
        )

        def worker() -> None:
            nonlocal media_loading
            fname, status_lbl = generate_media_post(target_dt, prompt_to_use, mode_snapshot)
            with ai_lock:
                key = target_dt.isoformat()
                if target_task_idx is not None and key in tasks_by_date and 0 <= target_task_idx < len(tasks_by_date[key]):
                    tasks_by_date[key][target_task_idx]["media_file"] = fname
                    tasks_by_date[key][target_task_idx]["media_status"] = status_lbl
                    save_tasks(tasks_by_date)
                else:
                    media_status_by_date[key] = (fname, status_lbl)
                media_loading = False

        threading.Thread(target=worker, daemon=True).start()

    cached_scale = round(dpi_scale, 2)
    fonts = build_fonts(cached_scale)

    running = True
    while running:
        dt_sec = clock.tick(FPS) / 1000.0
        win_w, win_h = screen.get_size()

        target_anim = 1.0 if panel_open else 0.0
        if panel_anim < target_anim:
            panel_anim = min(1.0, panel_anim + dt_sec * 5.0)
        elif panel_anim > target_anim:
            panel_anim = max(0.0, panel_anim - dt_sec * 5.0)

        eased_anim = ease_out_cubic(panel_anim)
        panel_target_w = max(int(290 * dpi_scale), min(int(390 * dpi_scale), int(win_w * 0.36)))
        panel_offset_w = int(panel_target_w * eased_anim)
        main_w = win_w - panel_offset_w

        scale = max(0.75 * dpi_scale, min(main_w / BASE_WIDTH, win_h / BASE_HEIGHT, 2.5))
        rounded_scale = round(scale, 2)
        if rounded_scale != cached_scale:
            cached_scale = rounded_scale
            fonts = build_fonts(cached_scale)

        margin = max(14, int(22 * scale))
        card_pad = max(12, int(18 * scale))
        header_h = max(92, int(126 * scale))
        footer_h = max(68, int(92 * scale))
        nav_h = max(28, int(34 * scale))
        btn_w_nav = max(32, int(38 * scale))
        btn_w_today = max(58, int(72 * scale))
        btn_gap = max(6, int(8 * scale))

        nav_y = margin + header_h + max(10, int(16 * scale))
        btn_next = pygame.Rect(main_w - margin - btn_w_nav, nav_y, btn_w_nav, nav_h)
        btn_today = pygame.Rect(btn_next.x - btn_gap - btn_w_today, nav_y, btn_w_today, nav_h)
        btn_prev = pygame.Rect(btn_today.x - btn_gap - btn_w_nav, nav_y, btn_w_nav, nav_h)

        # Panel geometry
        p_pad = max(14, int(16 * scale))
        panel_x = win_w - panel_offset_w
        panel_rect = pygame.Rect(panel_x, margin, panel_target_w - margin, win_h - 2 * margin)
        close_sz = max(24, int(26 * scale))
        close_btn_rect = pygame.Rect(panel_rect.right - p_pad - close_sz, panel_rect.y + p_pad, close_sz, close_sz)
        heading_box_rect = pygame.Rect(
            panel_rect.x + p_pad, panel_rect.y + int(76 * scale), panel_rect.width - 2 * p_pad, int(30 * scale)
        )
        notes_box_rect = pygame.Rect(
            panel_rect.x + p_pad,
            heading_box_rect.bottom + int(22 * scale),
            panel_rect.width - 2 * p_pad,
            int(62 * scale),
        )
        add_btn_rect = pygame.Rect(
            panel_rect.x + p_pad,
            notes_box_rect.bottom + int(8 * scale),
            panel_rect.width - 2 * p_pad,
            int(28 * scale),
        )

        kw_line_h = fonts["small"].get_linesize() + 2
        kw_inner_w = max(80, panel_rect.width - 2 * p_pad - 20)
        kw_preview = keywords_input + ("|" if active_field == "keywords" else "")
        kw_lines = wrap_text(kw_preview, fonts["small"], kw_inner_w) if kw_preview else [""]
        kw_box_h = max(int(30 * scale), min(int(96 * scale), len(kw_lines) * kw_line_h + 12))

        keywords_box_rect = pygame.Rect(
            panel_rect.x + p_pad,
            add_btn_rect.bottom + int(24 * scale),
            panel_rect.width - 2 * p_pad,
            kw_box_h,
        )
        ai_row_y = keywords_box_rect.bottom + int(8 * scale)
        copy_w = max(58, int(68 * scale))
        ai_btn_rect = pygame.Rect(
            panel_rect.x + p_pad,
            ai_row_y,
            panel_rect.width - 2 * p_pad - copy_w - int(8 * scale),
            int(28 * scale),
        )
        copy_btn_rect = pygame.Rect(ai_btn_rect.right + int(8 * scale), ai_row_y, copy_w, int(28 * scale))

        with ai_lock:
            is_ai_loading = ai_loading
            is_media_loading = media_loading
            cur_net_status = net_status
            cur_ai_entry = get_active_ai_entry(selected_date)
            cur_media_entry = get_active_media_entry(selected_date)

        if is_ai_loading:
            ai_box_h = int(42 * scale)
        elif cur_ai_entry is not None:
            p_inner_w = max(80, panel_rect.width - 2 * p_pad - 16)
            p_lines_all = wrap_text(cur_ai_entry[0], fonts["small"], p_inner_w)
            ai_box_h = max(int(58 * scale), min(int(180 * scale), 14 + kw_line_h + len(p_lines_all) * kw_line_h))
        else:
            ai_box_h = 0

        ai_box_rect = pygame.Rect(
            panel_rect.x + p_pad,
            ai_btn_rect.bottom + int(8 * scale),
            panel_rect.width - 2 * p_pad,
            ai_box_h,
        )

        # Post / Video Generator controls
        media_toggle_y = (ai_box_rect.bottom if ai_box_h > 0 else ai_btn_rect.bottom) + int(10 * scale)
        half_w = (panel_rect.width - 2 * p_pad - int(8 * scale)) // 2
        media_pic_rect = pygame.Rect(panel_rect.x + p_pad, media_toggle_y, half_w, int(26 * scale))
        media_vid_rect = pygame.Rect(media_pic_rect.right + int(8 * scale), media_toggle_y, half_w, int(26 * scale))

        media_act_y = media_pic_rect.bottom + int(6 * scale)
        open_w = max(62, int(74 * scale))
        media_gen_rect = pygame.Rect(
            panel_rect.x + p_pad,
            media_act_y,
            panel_rect.width - 2 * p_pad - open_w - int(8 * scale),
            int(28 * scale),
        )
        media_open_rect = pygame.Rect(media_gen_rect.right + int(8 * scale), media_act_y, open_w, int(28 * scale))

        media_status_h = int(38 * scale) if (is_media_loading or cur_media_entry is not None) else 0
        media_status_rect = pygame.Rect(
            panel_rect.x + p_pad,
            media_gen_rect.bottom + int(6 * scale),
            panel_rect.width - 2 * p_pad,
            media_status_h,
        )
        tasks_start_y = (media_status_rect.bottom if media_status_h > 0 else media_gen_rect.bottom) + int(12 * scale)

        # Calendar grid geometry
        grid_top = nav_y + nav_h + max(10, int(14 * scale))
        footer_top = win_h - margin - footer_h
        grid_h = max(200, footer_top - grid_top - max(10, int(14 * scale)))
        grid_rect = pygame.Rect(margin, grid_top, main_w - 2 * margin, grid_h)

        padding_x = max(10, int(16 * scale))
        padding_y = max(8, int(12 * scale))
        gap = max(5, int(8 * scale))
        cols = 7
        cell_w = max(28, (grid_rect.width - 2 * padding_x - (cols - 1) * gap) // cols)

        weeks = cal.monthdatescalendar(view_year, view_month)
        rows = len(weeks)
        header_offset = max(28, int(36 * scale))
        avail_h = grid_rect.height - header_offset - padding_y - (rows - 1) * gap
        cell_h = max(28, avail_h // rows)

        cell_hitboxes: list[tuple[pygame.Rect, date]] = []
        for row_idx, week in enumerate(weeks):
            for col_idx, day_date in enumerate(week):
                x = grid_rect.x + padding_x + col_idx * (cell_w + gap)
                y = grid_rect.y + header_offset + row_idx * (cell_h + gap)
                cell_hitboxes.append((pygame.Rect(x, y, cell_w, cell_h), day_date))

        # Task edit & delete button hitboxes
        delete_hitboxes: list[tuple[pygame.Rect, int]] = []
        edit_hitboxes: list[tuple[pygame.Rect, int]] = []
        if selected_date is not None and panel_anim > 0.1:
            sel_key = selected_date.isoformat()
            day_tasks = tasks_by_date.get(sel_key, [])
            list_y = tasks_start_y + int(22 * scale)
            line_h = fonts["small"].get_linesize() + 2
            del_sz = max(18, int(20 * scale))
            for idx, task in enumerate(day_tasks):
                note_lines = (
                    wrap_text(task.get("notes", ""), fonts["small"], panel_rect.width - p_pad * 2 - 28)
                    if task.get("notes")
                    else []
                )
                card_h = int(34 * scale) + len(note_lines) * line_h + (int(6 * scale) if note_lines else 0)
                if list_y + card_h <= panel_rect.bottom - p_pad:
                    del_rect = pygame.Rect(
                        panel_rect.right - p_pad - del_sz - 6, list_y + 8, del_sz, del_sz
                    )
                    edit_rect = pygame.Rect(
                        del_rect.x - del_sz - 4, list_y + 8, del_sz, del_sz
                    )
                    delete_hitboxes.append((del_rect, idx))
                    edit_hitboxes.append((edit_rect, idx))
                list_y += card_h + int(8 * scale)

        now = datetime.now().astimezone()
        if now.date() != last_real_date:
            if (view_year, view_month) == (last_real_date.year, last_real_date.month):
                view_year, view_month = now.year, now.month
            last_real_date = now.date()

        if view_year not in year_cache:
            year_cache[view_year] = get_events_for_year(view_year)
        events_map = year_cache[view_year]

        mouse_pos = pygame.mouse.get_pos()

        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                running = False
            elif event.type == pygame.VIDEORESIZE:
                new_w = max(min_w, event.w)
                new_h = max(min_h, event.h)
                if (new_w, new_h) != (event.w, event.h):
                    screen = pygame.display.set_mode((new_w, new_h), pygame.RESIZABLE)
                    enable_glass_window(0.90)
            elif event.type == pygame.KEYDOWN:
                ctrl_held = bool(event.mod & pygame.KMOD_CTRL)
                if event.key == pygame.K_ESCAPE:
                    if editing_index is not None:
                        editing_index = None
                        heading_input = ""
                        notes_input = ""
                    elif panel_open:
                        panel_open = False
                        active_field = None
                    else:
                        running = False
                elif (not panel_open or active_field is None or ctrl_held) and event.key in (
                    pygame.K_LEFT, pygame.K_RIGHT, pygame.K_UP, pygame.K_DOWN
                ):
                    day_deltas = {
                        pygame.K_LEFT: -1,
                        pygame.K_RIGHT: 1,
                        pygame.K_UP: -7,
                        pygame.K_DOWN: 7,
                    }
                    base_dt = selected_date if selected_date is not None else now.date()
                    selected_date = base_dt + timedelta(days=day_deltas[event.key])
                    view_year, view_month = selected_date.year, selected_date.month
                    if not panel_open:
                        panel_open = True
                elif panel_open and ctrl_held and event.key in (pygame.K_c, pygame.K_v, pygame.K_x):
                    if event.key == pygame.K_v and active_field in ("heading", "notes", "keywords"):
                        clip = paste_from_clipboard()
                        if clip:
                            if active_field == "heading":
                                heading_input = (heading_input + clip.replace("\n", " "))[:120]
                            elif active_field == "notes":
                                notes_input = (notes_input + clip)[:400]
                            elif active_field == "keywords":
                                keywords_input = (keywords_input + clip.replace("\n", " "))[:300]
                    elif event.key == pygame.K_c:
                        if active_field == "heading" and heading_input:
                            copy_to_clipboard(heading_input)
                        elif active_field == "notes" and notes_input:
                            copy_to_clipboard(notes_input)
                        elif active_field == "keywords" and keywords_input:
                            copy_to_clipboard(keywords_input)
                        elif cur_ai_entry is not None:
                            if copy_to_clipboard(cur_ai_entry[0]):
                                copied_until_ms = pygame.time.get_ticks() + 1500
                    elif event.key == pygame.K_x and active_field in ("heading", "notes", "keywords"):
                        if active_field == "heading" and heading_input:
                            copy_to_clipboard(heading_input)
                            heading_input = ""
                        elif active_field == "notes" and notes_input:
                            copy_to_clipboard(notes_input)
                            notes_input = ""
                        elif active_field == "keywords" and keywords_input:
                            copy_to_clipboard(keywords_input)
                            keywords_input = ""
                elif panel_open:
                    if event.key == pygame.K_TAB:
                        step = -1 if (event.mod & pygame.KMOD_SHIFT) else 1
                        active_field = step_panel_focus(active_field, step)
                    elif event.key == pygame.K_UP:
                        active_field = step_panel_focus(active_field, -1)
                    elif event.key == pygame.K_DOWN:
                        active_field = step_panel_focus(active_field, 1)
                    elif event.key in (pygame.K_LEFT, pygame.K_RIGHT) and active_field in (
                        "ai_btn", "copy_btn", "media_pic", "media_vid", "media_gen", "media_open"
                    ):
                        pair = {
                            "ai_btn": "copy_btn",
                            "copy_btn": "ai_btn",
                            "media_pic": "media_vid",
                            "media_vid": "media_pic",
                            "media_gen": "media_open",
                            "media_open": "media_gen",
                        }
                        active_field = pair[active_field]
                    elif event.key == pygame.K_BACKSPACE:
                        if active_field == "heading":
                            heading_input = heading_input[:-1]
                        elif active_field == "notes":
                            notes_input = notes_input[:-1]
                        elif active_field == "keywords":
                            keywords_input = keywords_input[:-1]
                    elif event.key == pygame.K_RETURN or (
                        event.key == pygame.K_SPACE
                        and active_field in ("add_btn", "ai_btn", "copy_btn", "media_pic", "media_vid", "media_gen", "media_open")
                    ):
                        if active_field == "heading":
                            active_field = "notes"
                        elif active_field == "notes":
                            notes_input += "\n"
                        elif active_field == "add_btn":
                            if selected_date is not None and heading_input.strip():
                                key = selected_date.isoformat()
                                if editing_index is not None and key in tasks_by_date and 0 <= editing_index < len(tasks_by_date[key]):
                                    updated_task = dict(tasks_by_date[key][editing_index])
                                    updated_task["heading"] = heading_input.strip()
                                    updated_task["notes"] = notes_input.strip()
                                    updated_task["keywords"] = keywords_input.strip()
                                    tasks_by_date[key][editing_index] = updated_task
                                    editing_index = None
                                else:
                                    new_task: dict[str, str] = {
                                        "heading": heading_input.strip(),
                                        "notes": notes_input.strip(),
                                    }
                                    if keywords_input.strip():
                                        new_task["keywords"] = keywords_input.strip()
                                    with ai_lock:
                                        if key in ai_prompts_by_date:
                                            p_txt, p_src = ai_prompts_by_date.pop(key)
                                            new_task["ai_prompt"] = p_txt
                                            new_task["ai_source"] = p_src
                                        if key in media_status_by_date:
                                            m_file, m_stat = media_status_by_date.pop(key)
                                            new_task["media_file"] = m_file
                                            new_task["media_status"] = m_stat
                                    tasks_by_date.setdefault(key, []).append(new_task)
                                save_tasks(tasks_by_date)
                                heading_input = ""
                                notes_input = ""
                                keywords_input = ""
                                active_field = "heading"
                        elif active_field in ("keywords", "ai_btn") and selected_date is not None:
                            day_ev = events_map.get(selected_date, [])
                            day_tk = tasks_by_date.get(selected_date.isoformat(), [])
                            trigger_ai_prompt(selected_date, day_ev, day_tk, keywords_input, editing_index)
                        elif active_field == "copy_btn" and cur_ai_entry is not None:
                            if copy_to_clipboard(cur_ai_entry[0]):
                                copied_until_ms = pygame.time.get_ticks() + 1500
                        elif active_field == "media_pic":
                            media_mode = "picture"
                        elif active_field == "media_vid":
                            media_mode = "audiovisual"
                        elif active_field == "media_gen" and selected_date is not None:
                            day_ev = events_map.get(selected_date, [])
                            day_tk = tasks_by_date.get(selected_date.isoformat(), [])
                            trigger_media_generation(selected_date, day_ev, day_tk, editing_index)
                        elif active_field == "media_open":
                            open_output_folder()
                    elif event.unicode and event.unicode.isprintable():
                        if active_field == "heading" and len(heading_input) < 120:
                            heading_input += event.unicode
                        elif active_field == "notes" and len(notes_input) < 400:
                            notes_input += event.unicode
                        elif active_field == "keywords" and len(keywords_input) < 300:
                            keywords_input += event.unicode
            elif event.type == pygame.MOUSEBUTTONDOWN and event.button == 1:
                if panel_open and panel_anim > 0.5 and panel_rect.collidepoint(event.pos):
                    if close_btn_rect.collidepoint(event.pos):
                        panel_open = False
                        active_field = None
                        editing_index = None
                    elif heading_box_rect.collidepoint(event.pos):
                        active_field = "heading"
                    elif notes_box_rect.collidepoint(event.pos):
                        active_field = "notes"
                    elif keywords_box_rect.collidepoint(event.pos):
                        active_field = "keywords"
                    elif add_btn_rect.collidepoint(event.pos):
                        if selected_date is not None and heading_input.strip():
                            key = selected_date.isoformat()
                            if editing_index is not None and key in tasks_by_date and 0 <= editing_index < len(tasks_by_date[key]):
                                updated_task = dict(tasks_by_date[key][editing_index])
                                updated_task["heading"] = heading_input.strip()
                                updated_task["notes"] = notes_input.strip()
                                updated_task["keywords"] = keywords_input.strip()
                                tasks_by_date[key][editing_index] = updated_task
                                editing_index = None
                            else:
                                new_task = {
                                    "heading": heading_input.strip(),
                                    "notes": notes_input.strip(),
                                }
                                if keywords_input.strip():
                                    new_task["keywords"] = keywords_input.strip()
                                with ai_lock:
                                    if key in ai_prompts_by_date:
                                        p_txt, p_src = ai_prompts_by_date.pop(key)
                                        new_task["ai_prompt"] = p_txt
                                        new_task["ai_source"] = p_src
                                    if key in media_status_by_date:
                                        m_file, m_stat = media_status_by_date.pop(key)
                                        new_task["media_file"] = m_file
                                        new_task["media_status"] = m_stat
                                tasks_by_date.setdefault(key, []).append(new_task)
                            save_tasks(tasks_by_date)
                            heading_input = ""
                            notes_input = ""
                            keywords_input = ""
                            active_field = "heading"
                    elif ai_btn_rect.collidepoint(event.pos) and selected_date is not None:
                        day_ev = events_map.get(selected_date, [])
                        day_tk = tasks_by_date.get(selected_date.isoformat(), [])
                        trigger_ai_prompt(selected_date, day_ev, day_tk, keywords_input, editing_index)
                    elif copy_btn_rect.collidepoint(event.pos) and cur_ai_entry is not None:
                        if copy_to_clipboard(cur_ai_entry[0]):
                            copied_until_ms = pygame.time.get_ticks() + 1500
                    elif media_pic_rect.collidepoint(event.pos):
                        media_mode = "picture"
                        active_field = "media_pic"
                    elif media_vid_rect.collidepoint(event.pos):
                        media_mode = "audiovisual"
                        active_field = "media_vid"
                    elif media_gen_rect.collidepoint(event.pos) and selected_date is not None:
                        day_ev = events_map.get(selected_date, [])
                        day_tk = tasks_by_date.get(selected_date.isoformat(), [])
                        trigger_media_generation(selected_date, day_ev, day_tk, editing_index)
                    elif media_open_rect.collidepoint(event.pos):
                        open_output_folder()
                    else:
                        clicked_action = False
                        for edit_rect, idx in edit_hitboxes:
                            if edit_rect.collidepoint(event.pos) and selected_date is not None:
                                key = selected_date.isoformat()
                                if key in tasks_by_date and 0 <= idx < len(tasks_by_date[key]):
                                    editing_index = idx
                                    heading_input = tasks_by_date[key][idx].get("heading", "")
                                    notes_input = tasks_by_date[key][idx].get("notes", "")
                                    keywords_input = tasks_by_date[key][idx].get("keywords", "")
                                    active_field = "heading"
                                clicked_action = True
                                break
                        if not clicked_action:
                            for del_rect, idx in delete_hitboxes:
                                if del_rect.collidepoint(event.pos) and selected_date is not None:
                                    key = selected_date.isoformat()
                                    if key in tasks_by_date and 0 <= idx < len(tasks_by_date[key]):
                                        tasks_by_date[key].pop(idx)
                                        if not tasks_by_date[key]:
                                            del tasks_by_date[key]
                                        if editing_index == idx:
                                            editing_index = None
                                            heading_input = ""
                                            notes_input = ""
                                            keywords_input = ""
                                        elif editing_index is not None and idx < editing_index:
                                            editing_index -= 1
                                        save_tasks(tasks_by_date)
                                    clicked_action = True
                                    break
                        if not clicked_action:
                            active_field = None
                elif btn_prev.collidepoint(event.pos):
                    view_year, view_month = shift_month(view_year, view_month, -1)
                elif btn_next.collidepoint(event.pos):
                    view_year, view_month = shift_month(view_year, view_month, 1)
                elif btn_today.collidepoint(event.pos):
                    view_year, view_month = now.year, now.month
                else:
                    for c_rect, day_date in cell_hitboxes:
                        if c_rect.collidepoint(event.pos):
                            selected_date = day_date
                            panel_open = True
                            active_field = "heading"
                            editing_index = None
                            heading_input = ""
                            notes_input = ""
                            keywords_input = ""
                            refresh_network_status()
                            if day_date.month != view_month or day_date.year != view_year:
                                view_year, view_month = day_date.year, day_date.month
                            break

        screen.fill(BG_COLOR)

        # --- 1. Real-Time Header Card ---
        header_rect = pygame.Rect(margin, margin, main_w - 2 * margin, header_h)
        draw_rounded_rect(
            screen, CARD_BG, header_rect, radius=max(10, int(14 * scale)), border_color=BORDER_COLOR
        )

        tz_label = now.tzname() or now.strftime("%z")
        date_str = now.strftime("%A, %B %d, %Y")
        time_str = now.strftime("%H:%M:%S")
        day_of_year = now.timetuple().tm_yday
        days_in_year = 366 if calendar.isleap(now.year) else 365
        iso_year, iso_week, _ = now.isocalendar()
        progress_ratio = day_of_year / days_in_year

        clock_surf = fonts["clock"].render(time_str, True, TODAY_BG)
        clock_rect = clock_surf.get_rect(
            topright=(header_rect.right - card_pad, header_rect.y + int(15 * scale))
        )
        screen.blit(clock_surf, clock_rect)

        tz_surf = fonts["small"].render(f"Local Time ({tz_label})", True, TEXT_MUTED)
        tz_rect = tz_surf.get_rect(
            topright=(header_rect.right - card_pad, clock_rect.bottom + int(5 * scale))
        )
        screen.blit(tz_surf, tz_rect)

        if cur_net_status is True:
            net_txt, net_col = (
                ("Online (Cloud AI ready)", TASK_DOT)
                if os.getenv("GEMINI_API_KEY")
                else ("Online (No API key)", TASK_DOT)
            )
        elif cur_net_status is False:
            net_txt, net_col = "Offline (Template mode)", HOLIDAY_ICON
        else:
            net_txt, net_col = "Checking network...", TEXT_MUTED
        net_surf = fonts["small"].render(net_txt, True, net_col)
        net_rect = net_surf.get_rect(
            topright=(header_rect.right - card_pad, tz_rect.bottom + int(4 * scale))
        )
        screen.blit(net_surf, net_rect)

        left_max_w = max(140, clock_rect.left - header_rect.x - card_pad * 2)
        date_surf = fonts["title"].render(
            fit_text(date_str, fonts["title"], left_max_w), True, TEXT_PRIMARY
        )
        screen.blit(date_surf, (header_rect.x + card_pad, header_rect.y + int(15 * scale)))

        meta_str = (
            f"ISO Week {iso_week} ({iso_year})   •   "
            f"Day {day_of_year} of {days_in_year} ({progress_ratio * 100:.1f}%)"
        )
        meta_surf = fonts["sub"].render(
            fit_text(meta_str, fonts["sub"], left_max_w), True, TEXT_MUTED
        )
        screen.blit(meta_surf, (header_rect.x + card_pad, header_rect.y + int(49 * scale)))

        bar_h = max(8, int(12 * scale))
        bar_y = header_rect.bottom - int(24 * scale)
        bar_w = min(left_max_w, max(140, int(420 * scale)))
        bar_rect = pygame.Rect(header_rect.x + card_pad, bar_y, bar_w, bar_h)
        draw_rounded_rect(screen, PROGRESS_TRACK, bar_rect, radius=bar_h // 2)
        fill_width = max(bar_h, int(bar_rect.width * progress_ratio))
        draw_rounded_rect(
            screen, ACCENT, pygame.Rect(bar_rect.x, bar_rect.y, fill_width, bar_h), radius=bar_h // 2
        )

        # --- 2. Month Title & Navigation Bar ---
        month_heading = f"{calendar.month_name[view_month]} {view_year}"
        heading_surf = fonts["title"].render(month_heading, True, TEXT_PRIMARY)
        heading_rect = heading_surf.get_rect(midleft=(margin + 4, nav_y + nav_h // 2))
        screen.blit(heading_surf, heading_rect)

        for rect, label in [(btn_prev, "<"), (btn_today, "Today"), (btn_next, ">")]:
            hovered = rect.collidepoint(mouse_pos)
            draw_rounded_rect(
                screen,
                BUTTON_HOVER if hovered else BUTTON_BG,
                rect,
                radius=max(6, int(8 * scale)),
                border_color=BORDER_COLOR,
            )
            lbl_surf = fonts["small"].render(label, True, TEXT_PRIMARY)
            lbl_rect = lbl_surf.get_rect(center=rect.center)
            screen.blit(lbl_surf, lbl_rect)

        # --- 3. Scalable Calendar Grid ---
        draw_rounded_rect(
            screen, CARD_BG, grid_rect, radius=max(10, int(14 * scale)), border_color=BORDER_COLOR
        )

        weekday_names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
        for col_idx, name in enumerate(weekday_names):
            cx = grid_rect.x + padding_x + col_idx * (cell_w + gap) + cell_w // 2
            cy = grid_rect.y + padding_y + max(8, int(10 * scale))
            if col_idx == 6:
                color = HOLIDAY_ICON
            elif col_idx == 0:
                color = TEXT_SUNDAY
            else:
                color = TEXT_MUTED
            w_surf = fonts["weekday"].render(name, True, color)
            w_rect = w_surf.get_rect(center=(cx, cy))
            screen.blit(w_surf, w_rect)

        today_date = now.date()
        hovered_info: tuple[date, list[tuple[str, str]], bool, int] | None = None
        icon_size = max(4, int(5 * scale))

        for idx, (cell_rect, day_date) in enumerate(cell_hitboxes):
            col_idx = idx % 7
            is_current_month = day_date.month == view_month
            is_today = day_date == today_date
            is_selected = panel_open and selected_date == day_date
            is_sunday = col_idx == 0
            is_saturday = col_idx == 6

            day_events = events_map.get(day_date, [])
            day_tasks = tasks_by_date.get(day_date.isoformat(), [])
            has_local = any(kind == "local" for kind, _ in day_events)
            has_intl = any(kind == "intl" for kind, _ in day_events)
            is_red_day = is_saturday or has_local

            if (day_events or is_saturday or day_tasks) and is_current_month and cell_rect.collidepoint(mouse_pos):
                hovered_info = (day_date, day_events, is_saturday, len(day_tasks))

            if is_today and (is_red_day or has_intl):
                bg = HOLIDAY_BG if is_red_day else INTL_BG
                fg = HOLIDAY_TEXT if is_red_day else INTL_TEXT
                border = SELECTED_BORDER if is_selected else TODAY_BG
                border_w = 2
            elif is_today:
                bg = TODAY_BG
                fg = TODAY_TEXT
                border = SELECTED_BORDER if is_selected else None
                border_w = 2 if is_selected else 1
            elif not is_current_month:
                bg = CELL_OUTSIDE_BG
                fg = (90, 102, 122)
                border = SELECTED_BORDER if is_selected else None
                border_w = 2 if is_selected else 1
            elif is_red_day:
                bg = HOLIDAY_BG
                fg = HOLIDAY_TEXT
                border = SELECTED_BORDER if is_selected else HOLIDAY_BORDER
                border_w = 2 if is_selected else 1
            elif has_intl:
                bg = INTL_BG
                fg = INTL_TEXT
                border = SELECTED_BORDER if is_selected else INTL_BORDER
                border_w = 2 if is_selected else 1
            elif is_sunday:
                bg = CELL_SUNDAY_BG
                fg = TEXT_SUNDAY
                border = SELECTED_BORDER if is_selected else BORDER_COLOR
                border_w = 2 if is_selected else 1
            else:
                bg = CELL_BG
                fg = TEXT_PRIMARY
                border = SELECTED_BORDER if is_selected else BORDER_COLOR
                border_w = 2 if is_selected else 1

            draw_rounded_rect(
                screen,
                bg,
                cell_rect,
                radius=max(6, int(10 * scale)),
                border_color=border,
                border_width=border_w,
            )

            show_bottom_tag = cell_h >= int(44 * scale)
            day_y = cell_rect.centery - (int(4 * scale) if show_bottom_tag else 0)
            day_surf = fonts["day"].render(str(day_date.day), True, fg)
            day_rect = day_surf.get_rect(center=(cell_rect.centerx, day_y))
            screen.blit(day_surf, day_rect)

            if is_current_month and (day_events or is_saturday):
                if has_intl and not has_local:
                    icon_color = INTL_ICON
                    icon_is_local = False
                else:
                    icon_color = HOLIDAY_ICON
                    icon_is_local = True
                inset = max(9, int(12 * scale))
                draw_holiday_icon(
                    screen,
                    cell_rect.right - inset,
                    cell_rect.top + inset,
                    icon_color,
                    is_local=icon_is_local,
                    size=icon_size,
                )

            if day_tasks:
                dot_r = max(3, int(4 * scale))
                dot_x = cell_rect.left + max(9, int(11 * scale))
                dot_step = dot_r * 2 + max(3, int(4 * scale))
                max_dots = max(1, min(len(day_tasks), (cell_rect.height - 14) // dot_step))
                start_y = cell_rect.top + max(10, int(12 * scale))
                for d_idx in range(max_dots):
                    dot_y = start_y + d_idx * dot_step
                    draw_aa_circle(screen, dot_x, dot_y, dot_r + 1, TASK_DOT_OUTLINE)
                    draw_aa_circle(screen, dot_x, dot_y, dot_r, TASK_DOT)

            if show_bottom_tag:
                if is_today:
                    tag_color = TODAY_BG if (is_red_day or has_intl) else TODAY_TEXT
                    tag_surf = fonts["small"].render("TODAY", True, tag_color)
                    tag_rect = tag_surf.get_rect(
                        midbottom=(cell_rect.centerx, cell_rect.bottom - max(3, int(4 * scale)))
                    )
                    screen.blit(tag_surf, tag_rect)
                elif day_events and is_current_month:
                    short_name = fit_text(day_events[0][1], fonts["small"], cell_w - 10)
                    lbl_color = HOLIDAY_ICON if has_local else INTL_ICON
                    tag_surf = fonts["small"].render(short_name, True, lbl_color)
                    tag_rect = tag_surf.get_rect(
                        midbottom=(cell_rect.centerx, cell_rect.bottom - max(3, int(4 * scale)))
                    )
                    screen.blit(tag_surf, tag_rect)
                elif is_saturday and is_current_month:
                    tag_surf = fonts["small"].render("Saturday", True, HOLIDAY_ICON)
                    tag_rect = tag_surf.get_rect(
                        midbottom=(cell_rect.centerx, cell_rect.bottom - max(3, int(4 * scale)))
                    )
                    screen.blit(tag_surf, tag_rect)

        # --- 4. Footer Legend & Hover Summary ---
        footer_rect = pygame.Rect(margin, footer_top, main_w - 2 * margin, footer_h)
        draw_rounded_rect(
            screen, CARD_BG, footer_rect, radius=max(10, int(14 * scale)), border_color=BORDER_COLOR
        )

        legend_y = footer_rect.y + int(19 * scale)
        local_icon_x = footer_rect.x + card_pad
        draw_holiday_icon(screen, local_icon_x, legend_y, HOLIDAY_ICON, is_local=True, size=icon_size)
        local_lbl = fonts["small"].render("Sat & Local Holiday", True, HOLIDAY_TEXT)
        local_lbl_rect = local_lbl.get_rect(midleft=(local_icon_x + icon_size + 7, legend_y))
        screen.blit(local_lbl, local_lbl_rect)

        intl_icon_x = local_lbl_rect.right + max(14, int(22 * scale))
        draw_holiday_icon(screen, intl_icon_x, legend_y, INTL_ICON, is_local=False, size=icon_size)
        intl_lbl = fonts["small"].render("Intl. Day / Event", True, INTL_TEXT)
        intl_lbl_rect = intl_lbl.get_rect(midleft=(intl_icon_x + icon_size + 7, legend_y))
        screen.blit(intl_lbl, intl_lbl_rect)

        task_icon_x = intl_lbl_rect.right + max(14, int(22 * scale))
        draw_aa_circle(screen, task_icon_x, legend_y, max(3, int(4 * scale)), TASK_DOT)
        task_lbl = fonts["small"].render("Scheduled Task (click day)", True, TASK_DOT)
        screen.blit(task_lbl, task_lbl.get_rect(midleft=(task_icon_x + icon_size + 7, legend_y)))

        detail_y = footer_rect.y + int(46 * scale)
        detail_max_w = footer_rect.width - 2 * card_pad

        if hovered_info is not None:
            h_date, h_list, h_sat, h_task_count = hovered_info
            parts = [name for _, name in h_list]
            if h_sat and not any(k == "local" for k, _ in h_list):
                parts.insert(0, "Saturday (Weekly Holiday)")
            if h_task_count:
                parts.append(f"{h_task_count} task{'s' if h_task_count > 1 else ''}")
            detail = fit_text(f"{h_date.strftime('%b %d')}: {' | '.join(parts)}", fonts["sub"], detail_max_w)
            detail_color = (
                HOLIDAY_ICON
                if (h_sat or any(k == "local" for k, _ in h_list))
                else (INTL_ICON if h_list else TASK_DOT)
            )
            screen.blit(fonts["sub"].render(detail, True, detail_color), (footer_rect.x + card_pad, detail_y))
        else:
            month_events = [
                (dt, items)
                for dt, items in sorted(events_map.items())
                if dt.month == view_month
            ]
            if month_events:
                entries = [
                    f"{dt.strftime('%b %d')}: {items[0][1]}"
                    for dt, items in month_events[:3]
                ]
                if len(month_events) > 3:
                    entries.append(f"+{len(month_events) - 3} more (click any day to schedule)")
                line_text = fit_text("   •   ".join(entries), fonts["small"], detail_max_w)
                screen.blit(fonts["small"].render(line_text, True, TEXT_MUTED), (footer_rect.x + card_pad, detail_y))
            else:
                screen.blit(
                    fonts["small"].render("Click any day to open the Task Scheduler.", True, TEXT_MUTED),
                    (footer_rect.x + card_pad, detail_y),
                )

        # --- 5. Sliding Right-Side Task Scheduler & AI Content Studio Panel ---
        if panel_anim > 0.01 and selected_date is not None:
            draw_rounded_rect(
                screen, PANEL_BG, panel_rect, radius=max(10, int(14 * scale)), border_color=BORDER_COLOR
            )

            p_title = fonts["panel_title"].render("Task Scheduler", True, TEXT_PRIMARY)
            screen.blit(p_title, (panel_rect.x + p_pad, panel_rect.y + p_pad))

            sel_str = selected_date.strftime("%A, %b %d, %Y")
            p_date = fonts["sub"].render(sel_str, True, TODAY_BG)
            screen.blit(p_date, (panel_rect.x + p_pad, panel_rect.y + p_pad + int(24 * scale)))

            close_hover = close_btn_rect.collidepoint(mouse_pos)
            draw_rounded_rect(
                screen,
                DELETE_BTN_HOVER if close_hover else BUTTON_BG,
                close_btn_rect,
                radius=max(5, int(6 * scale)),
            )
            x_surf = fonts["small"].render("X", True, TEXT_PRIMARY)
            screen.blit(x_surf, x_surf.get_rect(center=close_btn_rect.center))

            show_cursor = (pygame.time.get_ticks() // 500) % 2 == 0

            # Event Heading Field
            screen.blit(
                fonts["small"].render("Event Heading", True, TEXT_MUTED),
                (heading_box_rect.x, heading_box_rect.y - int(16 * scale)),
            )
            h_border = ACCENT if active_field == "heading" else BORDER_COLOR
            draw_rounded_rect(
                screen,
                INPUT_BG,
                heading_box_rect,
                radius=max(6, int(8 * scale)),
                border_color=h_border,
                border_width=2 if active_field == "heading" else 1,
            )
            h_display = heading_input + ("|" if active_field == "heading" and show_cursor else "")
            if not heading_input and active_field != "heading":
                h_surf = fonts["sub"].render("Write event heading...", True, (100, 116, 139))
            else:
                h_surf = fonts["sub"].render(
                    fit_text(h_display, fonts["sub"], heading_box_rect.width - 16), True, TEXT_PRIMARY
                )
            screen.blit(h_surf, h_surf.get_rect(midleft=(heading_box_rect.x + 10, heading_box_rect.centery)))

            # Notes Field (Multi-line)
            screen.blit(
                fonts["small"].render("Notes", True, TEXT_MUTED),
                (notes_box_rect.x, notes_box_rect.y - int(16 * scale)),
            )
            n_border = ACCENT if active_field == "notes" else BORDER_COLOR
            draw_rounded_rect(
                screen,
                INPUT_BG,
                notes_box_rect,
                radius=max(6, int(8 * scale)),
                border_color=n_border,
                border_width=2 if active_field == "notes" else 1,
            )
            if not notes_input and active_field != "notes":
                n_surf = fonts["small"].render("Add notes below...", True, (100, 116, 139))
                screen.blit(n_surf, (notes_box_rect.x + 10, notes_box_rect.y + 8))
            else:
                n_display = notes_input + ("|" if active_field == "notes" and show_cursor else "")
                n_lines = wrap_text(n_display, fonts["small"], notes_box_rect.width - 20)
                line_h = fonts["small"].get_linesize() + 2
                max_lines = max(1, (notes_box_rect.height - 14) // line_h)
                for i, line in enumerate(n_lines[-max_lines:]):
                    screen.blit(
                        fonts["small"].render(line, True, TEXT_PRIMARY),
                        (notes_box_rect.x + 10, notes_box_rect.y + 7 + i * line_h),
                    )

            # Add Task Button
            add_hover = add_btn_rect.collidepoint(mouse_pos)
            add_focused = active_field == "add_btn"
            draw_rounded_rect(
                screen,
                TASK_BTN_HOVER if (add_hover or add_focused) else TASK_BTN_BG,
                add_btn_rect,
                radius=max(6, int(8 * scale)),
                border_color=ACCENT if add_focused else None,
                border_width=2 if add_focused else 1,
            )
            add_lbl = fonts["sub"].render("Save Changes" if editing_index is not None else "+ Add Task", True, TEXT_PRIMARY)
            screen.blit(add_lbl, add_lbl.get_rect(center=add_btn_rect.center))

            # Keywords / Topic Field for AI Prompt
            screen.blit(
                fonts["small"].render("Prompt Keywords / Topic (optional)", True, TEXT_MUTED),
                (keywords_box_rect.x, keywords_box_rect.y - int(16 * scale)),
            )
            k_border = AI_ACCENT if active_field == "keywords" else BORDER_COLOR
            draw_rounded_rect(
                screen,
                INPUT_BG,
                keywords_box_rect,
                radius=max(6, int(8 * scale)),
                border_color=k_border,
                border_width=2 if active_field == "keywords" else 1,
            )
            if not keywords_input and active_field != "keywords":
                k_surf = fonts["small"].render(
                    fit_text("e.g. Christmas sale poster, reel...", fonts["small"], keywords_box_rect.width - 16),
                    True,
                    (100, 116, 139),
                )
                screen.blit(k_surf, k_surf.get_rect(midleft=(keywords_box_rect.x + 10, keywords_box_rect.centery)))
            else:
                k_display = keywords_input + ("|" if active_field == "keywords" and show_cursor else "")
                k_lines = wrap_text(k_display, fonts["small"], keywords_box_rect.width - 20)
                k_lh = fonts["small"].get_linesize() + 2
                k_max = max(1, (keywords_box_rect.height - 10) // k_lh)
                for i, line in enumerate(k_lines[-k_max:]):
                    screen.blit(
                        fonts["small"].render(line, True, TEXT_PRIMARY),
                        (keywords_box_rect.x + 10, keywords_box_rect.y + 6 + i * k_lh),
                    )

            # Optional AI Prompt Generator Row
            ai_hover = ai_btn_rect.collidepoint(mouse_pos)
            ai_focused = active_field == "ai_btn"
            draw_rounded_rect(
                screen,
                AI_BTN_HOVER if (ai_hover or ai_focused) else AI_BTN_BG,
                ai_btn_rect,
                radius=max(6, int(8 * scale)),
                border_color=ACCENT if ai_focused else None,
                border_width=2 if ai_focused else 1,
            )
            ai_lbl_txt = "Generating..." if is_ai_loading else ("AI Prompt (Event)" if editing_index is not None else "AI Content Prompt")
            ai_lbl = fonts["small"].render(ai_lbl_txt, True, TEXT_PRIMARY)
            screen.blit(ai_lbl, ai_lbl.get_rect(center=ai_btn_rect.center))

            copy_hover = copy_btn_rect.collidepoint(mouse_pos) and cur_ai_entry is not None
            copy_focused = active_field == "copy_btn"
            copy_bg = BUTTON_HOVER if (copy_hover or copy_focused) else (BUTTON_BG if cur_ai_entry is not None else INPUT_BG)
            draw_rounded_rect(
                screen,
                copy_bg,
                copy_btn_rect,
                radius=max(6, int(8 * scale)),
                border_color=ACCENT if copy_focused else BORDER_COLOR,
                border_width=2 if copy_focused else 1,
            )
            is_copied = pygame.time.get_ticks() < copied_until_ms
            copy_txt = "Copied!" if is_copied else "Copy"
            copy_fg = TODAY_BG if is_copied else (TEXT_PRIMARY if cur_ai_entry is not None else TEXT_MUTED)
            copy_lbl = fonts["small"].render(copy_txt, True, copy_fg)
            screen.blit(copy_lbl, copy_lbl.get_rect(center=copy_btn_rect.center))

            # AI Prompt Output Box
            if ai_box_h > 0:
                draw_rounded_rect(
                    screen, INPUT_BG, ai_box_rect, radius=max(6, int(8 * scale)), border_color=AI_BTN_BG
                )
                p_line_h = fonts["small"].get_linesize() + 2
                if is_ai_loading:
                    screen.blit(
                        fonts["small"].render("Creating prompt around your keywords...", True, AI_ACCENT),
                        (ai_box_rect.x + 10, ai_box_rect.y + 8),
                    )
                elif cur_ai_entry is not None:
                    prompt_txt, source_lbl = cur_ai_entry
                    src_y = ai_box_rect.y + 6
                    screen.blit(
                        fonts["small"].render(fit_text(source_lbl, fonts["small"], ai_box_rect.width - 16), True, AI_ACCENT),
                        (ai_box_rect.x + 8, src_y),
                    )
                    body_y = src_y + p_line_h + 3
                    p_lines = wrap_text(prompt_txt, fonts["small"], ai_box_rect.width - 16)
                    p_max = max(1, (ai_box_rect.bottom - body_y - 6) // p_line_h)
                    for i, line in enumerate(p_lines[:p_max]):
                        screen.blit(
                            fonts["small"].render(line, True, TEXT_PRIMARY),
                            (ai_box_rect.x + 8, body_y + i * p_line_h),
                        )

            # Picture Post / Audiovisual Post Selector
            for m_rect, m_key, m_label in [
                (media_pic_rect, "picture", "Picture Post"),
                (media_vid_rect, "audiovisual", "Audiovisual Post"),
            ]:
                is_selected_mode = media_mode == m_key
                is_focused_mode = active_field == ("media_pic" if m_key == "picture" else "media_vid")
                m_bg = MEDIA_BTN_BG if is_selected_mode else (BUTTON_HOVER if m_rect.collidepoint(mouse_pos) else BUTTON_BG)
                m_border = ACCENT if (is_focused_mode or is_selected_mode) else BORDER_COLOR
                draw_rounded_rect(
                    screen,
                    m_bg,
                    m_rect,
                    radius=max(5, int(6 * scale)),
                    border_color=m_border,
                    border_width=2 if is_focused_mode else 1,
                )
                m_surf = fonts["small"].render(m_label, True, TEXT_PRIMARY)
                screen.blit(m_surf, m_surf.get_rect(center=m_rect.center))

            # Generate Media & Open Folder Row
            gen_hover = media_gen_rect.collidepoint(mouse_pos)
            gen_focused = active_field == "media_gen"
            draw_rounded_rect(
                screen,
                MEDIA_BTN_HOVER if (gen_hover or gen_focused) else MEDIA_BTN_BG,
                media_gen_rect,
                radius=max(6, int(8 * scale)),
                border_color=ACCENT if gen_focused else None,
                border_width=2 if gen_focused else 1,
            )
            gen_txt = (
                "Generating..."
                if is_media_loading
                else ("Save Picture Post" if media_mode == "picture" else "Save Audiovisual Post")
            )
            gen_surf = fonts["small"].render(gen_txt, True, TEXT_PRIMARY)
            screen.blit(gen_surf, gen_surf.get_rect(center=media_gen_rect.center))

            open_hover = media_open_rect.collidepoint(mouse_pos)
            open_focused = active_field == "media_open"
            draw_rounded_rect(
                screen,
                BUTTON_HOVER if (open_hover or open_focused) else BUTTON_BG,
                media_open_rect,
                radius=max(6, int(8 * scale)),
                border_color=ACCENT if open_focused else BORDER_COLOR,
                border_width=2 if open_focused else 1,
            )
            open_surf = fonts["small"].render("Folder", True, TEXT_PRIMARY)
            screen.blit(open_surf, open_surf.get_rect(center=media_open_rect.center))

            if media_status_h > 0:
                draw_rounded_rect(
                    screen, INPUT_BG, media_status_rect, radius=max(6, int(8 * scale)), border_color=MEDIA_BTN_BG
                )
                if is_media_loading:
                    wait_txt = "Generating image (Nano Banana)..." if media_mode == "picture" else "Generating video (Omni Flash)..."
                    screen.blit(
                        fonts["small"].render(wait_txt, True, INTL_ICON),
                        (media_status_rect.x + 8, media_status_rect.y + 8),
                    )
                elif cur_media_entry is not None:
                    fname, st_lbl = cur_media_entry
                    screen.blit(
                        fonts["small"].render(fit_text(st_lbl, fonts["small"], media_status_rect.width - 16), True, TASK_DOT),
                        (media_status_rect.x + 8, media_status_rect.y + 4),
                    )
                    screen.blit(
                        fonts["small"].render(fit_text(f"generated_posts/{fname}", fonts["small"], media_status_rect.width - 16), True, TEXT_PRIMARY),
                        (media_status_rect.x + 8, media_status_rect.y + fonts["small"].get_linesize() + 5),
                    )

            # Scheduled Tasks List
            sel_key = selected_date.isoformat()
            day_tasks = tasks_by_date.get(sel_key, [])
            screen.blit(
                fonts["small"].render(f"Scheduled ({len(day_tasks)})", True, TEXT_MUTED),
                (panel_rect.x + p_pad, tasks_start_y),
            )

            list_y = tasks_start_y + int(22 * scale)
            if not day_tasks:
                screen.blit(
                    fonts["small"].render("No tasks for this day yet.", True, (100, 116, 139)),
                    (panel_rect.x + p_pad, list_y),
                )
            else:
                line_h = fonts["small"].get_linesize() + 2
                del_sz = max(18, int(20 * scale))
                for idx, task in enumerate(day_tasks):
                    notes_txt = task.get("notes", "")
                    note_lines = (
                        wrap_text(notes_txt, fonts["small"], panel_rect.width - p_pad * 2 - 28)
                        if notes_txt
                        else []
                    )
                    card_h = int(34 * scale) + len(note_lines) * line_h + (int(6 * scale) if note_lines else 0)
                    if list_y + card_h > panel_rect.bottom - p_pad:
                        break
                    t_rect = pygame.Rect(
                        panel_rect.x + p_pad, list_y, panel_rect.width - 2 * p_pad, card_h
                    )
                    is_editing_card = editing_index == idx
                    draw_rounded_rect(
                        screen,
                        CELL_BG,
                        t_rect,
                        radius=max(6, int(8 * scale)),
                        border_color=ACCENT if is_editing_card else BORDER_COLOR,
                        border_width=2 if is_editing_card else 1,
                    )

                    draw_aa_circle(
                        screen,
                        t_rect.x + int(14 * scale),
                        t_rect.y + int(17 * scale),
                        max(3, int(4 * scale)),
                        TASK_DOT,
                    )
                    raw_head = f"{task['heading']} [AI]" if task.get("ai_prompt") else task["heading"]
                    t_head = fit_text(raw_head, fonts["sub"], t_rect.width - int(78 * scale))
                    screen.blit(
                        fonts["sub"].render(t_head, True, TEXT_PRIMARY),
                        (t_rect.x + int(26 * scale), t_rect.y + int(8 * scale)),
                    )

                    for n_i, n_line in enumerate(note_lines):
                        screen.blit(
                            fonts["small"].render(n_line, True, TEXT_MUTED),
                            (t_rect.x + int(26 * scale), t_rect.y + int(30 * scale) + n_i * line_h),
                        )

                    del_rect = pygame.Rect(t_rect.right - del_sz - 6, t_rect.y + 8, del_sz, del_sz)
                    edit_rect = pygame.Rect(del_rect.x - del_sz - 4, t_rect.y + 8, del_sz, del_sz)

                    edit_hover = edit_rect.collidepoint(mouse_pos)
                    draw_rounded_rect(
                        screen,
                        MEDIA_BTN_HOVER if (edit_hover or is_editing_card) else BUTTON_BG,
                        edit_rect,
                        radius=4,
                    )
                    e_surf = fonts["small"].render("e", True, TEXT_PRIMARY)
                    screen.blit(e_surf, e_surf.get_rect(center=edit_rect.center))

                    del_hover = del_rect.collidepoint(mouse_pos)
                    draw_rounded_rect(
                        screen,
                        DELETE_BTN_HOVER if del_hover else DELETE_BTN_BG,
                        del_rect,
                        radius=4,
                    )
                    d_surf = fonts["small"].render("x", True, TEXT_PRIMARY)
                    screen.blit(d_surf, d_surf.get_rect(center=del_rect.center))

                    list_y += card_h + int(8 * scale)

        pygame.display.flip()

    pygame.quit()
    sys.exit()


if __name__ == "__main__":
    main()