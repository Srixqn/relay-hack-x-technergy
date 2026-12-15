
import React, { useEffect, useRef, useState } from "react";
import "./MediaStudio.css";

export default function MediaStudio() {
  const canvasRef = useRef(null);
  const [campaign, setCampaign] = useState("Cyber Magic");
  const [tagline, setTagline] = useState(
    "Transforming ideas into digital impact."
  );
  const [status, setStatus] = useState("");
  const [recording, setRecording] = useState(false);

  function drawScene(time = 0) {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;

    const gradient = ctx.createLinearGradient(0, 0, w, h);
    gradient.addColorStop(0, "#090d2b");
    gradient.addColorStop(0.5, "#25206c");
    gradient.addColorStop(1, "#080b20");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);

    // Animated glowing circles
    for (let i = 0; i < 18; i++) {
      const x = (i * 173 + time * (0.015 + i * 0.0002)) % w;
      const y = (i * 97) % h;
      const radius = 3 + (i % 4) * 3;

      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(112, 190, 255, 0.55)";
      ctx.fill();
    }

    // Central glow
    const glow = ctx.createRadialGradient(
      w / 2, h / 2, 20, w / 2, h / 2, 430
    );
    glow.addColorStop(0, "rgba(113, 83, 255, 0.38)");
    glow.addColorStop(1, "rgba(113, 83, 255, 0)");

    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = "center";

    ctx.fillStyle = "#9cbcff";
    ctx.font = "bold 28px Arial";
    ctx.fillText("TECHNERGY PRESENTS", w / 2, 190);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 86px Arial";
    ctx.fillText(campaign.slice(0, 24), w / 2, 330);

    ctx.fillStyle = "#c8d5ff";
    ctx.font = "30px Arial";
    ctx.fillText(tagline.slice(0, 65), w / 2, 410);

    ctx.fillStyle = "#8c83ff";
    ctx.fillRect(w / 2 - 95, 465, 190, 5);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 25px Arial";
    ctx.fillText("IDEAS  •  INNOVATION  •  DIGITAL", w / 2, 540);

    ctx.fillStyle = "#9ca8d4";
    ctx.font = "20px Arial";
    ctx.fillText("NEXORA | TECHNERGY INTELLIGENCE", w / 2, 660);
  }

  useEffect(() => {
    let frame;
    const animate = (time) => {
      drawScene(time);
      frame = requestAnimationFrame(animate);
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [campaign, tagline]);

  function downloadImage() {
    const canvas = canvasRef.current;

    canvas.toBlob((blob) => {
      if (!blob) {
        setStatus("Could not create the image.");
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "nexora-campaign.png";
      link.click();
      URL.revokeObjectURL(url);

      setStatus("Campaign image downloaded.");
    }, "image/png");
  }

  function createVideo() {
    const canvas = canvasRef.current;

    if (!canvas.captureStream || !window.MediaRecorder) {
      setStatus("Video recording is not supported in this browser.");
      return;
    }

    const stream = canvas.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : "video/webm";

    const recorder = new MediaRecorder(stream, { mimeType });
    const chunks = [];

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "nexora-campaign-video.webm";
      link.click();

      setStatus("20-second campaign video downloaded.");
      setRecording(false);
      stream.getTracks().forEach((track) => track.stop());
    };

    recorder.start();
    setRecording(true);
    setStatus("Creating your 20-second video...");

    window.setTimeout(() => {
      if (recorder.state === "recording") recorder.stop();
    }, 20000);
  }

  return (
    <section className="content-card media-studio">
      <span className="eyebrow">CREATIVE AUTOMATION WORKSPACE</span>
      <h2>Media Studio</h2>
      <p>
        Create branded campaign artwork and a short animated video
        for your Technergy marketing campaigns.
      </p>

      <div className="media-studio-grid">
        <div className="media-controls">
          <label>Campaign title</label>
          <input
            value={campaign}
            onChange={(e) => setCampaign(e.target.value)}
            maxLength={24}
            placeholder="Enter campaign title"
          />

          <label>Campaign tagline</label>
          <textarea
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            maxLength={65}
            rows={3}
            placeholder="Enter campaign tagline"
          />

          <button type="button" onClick={downloadImage}>
            Download Campaign Image
          </button>

          <button
            type="button"
            onClick={createVideo}
            disabled={recording}
          >
            {recording ? "Recording 20-second video..." : "Generate 20-second Video"}
          </button>

          {status && <p className="notice">{status}</p>}
        </div>

        <div className="media-canvas-wrap">
          <canvas
            ref={canvasRef}
            width={1280}
            height={720}
            aria-label="Animated Technergy campaign preview"
          />
          <p className="notice">Live campaign preview</p>
        </div>
      </div>

      <p className="notice">
        Demo mode: artwork and video are generated locally in your browser.
        Video format: WebM. No paid API or subscription is used.
      </p>
    </section>
  );
}
