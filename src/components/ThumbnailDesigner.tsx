"use client";

import React, { useEffect, useRef, useState } from "react";

type Props = {
  title: string;
  subtitle?: string;
  onExport?: (blob: Blob) => void;
};

const gradients = [
  { name: "Sunset", from: "#ff7e5f", to: "#feb47b" },
  { name: "Aqua", from: "#36d1dc", to: "#5b86e5" },
  { name: "Violet", from: "#8E2DE2", to: "#4A00E0" },
  { name: "Emerald", from: "#00b09b", to: "#96c93d" },
  { name: "Carbon", from: "#232526", to: "#414345" }
];

export function ThumbnailDesigner({ title, subtitle = "", onExport }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selected, setSelected] = useState(gradients[0]);
  const [fontSize, setFontSize] = useState(72);
  const [subtitleSize, setSubtitleSize] = useState(36);
  const [padding, setPadding] = useState(64);

  const width = 1280; // YouTube thumbnail size
  const height = 720;

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, selected.from);
    grad.addColorStop(1, selected.to);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Semi-transparent overlay for contrast
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(0, 0, width, height);

    const wrapText = (
      text: string,
      x: number,
      y: number,
      maxWidth: number,
      lineHeight: number,
      font: string
    ) => {
      ctx.font = font;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#ffffff";
      const words = text.split(/\s+/);
      let line = "";
      let cursorY = y;

      for (let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + " ";
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth && n > 0) {
          ctx.fillText(line.trim(), x, cursorY);
          line = words[n] + " ";
          cursorY += lineHeight;
        } else {
          line = testLine;
        }
      }
      if (line.trim()) ctx.fillText(line.trim(), x, cursorY);
      return cursorY + lineHeight;
    };

    const safeTitle = title || "Your Video Title";
    const safeSubtitle = subtitle || "";

    // Draw title
    const titleFont = `800 ${fontSize}px Inter, ui-sans-serif, system-ui`;
    const afterTitleY = wrapText(
      safeTitle.toUpperCase(),
      padding,
      padding,
      width - padding * 2,
      fontSize * 1.2,
      titleFont
    );

    // Draw subtitle if provided
    if (safeSubtitle.trim()) {
      const subFont = `600 ${subtitleSize}px Inter, ui-sans-serif, system-ui`;
      wrapText(
        safeSubtitle,
        padding,
        afterTitleY + subtitleSize * 0.75,
        width - padding * 2,
        subtitleSize * 1.25,
        subFont
      );
    }

    // Add subtle border
    ctx.strokeStyle = "rgba(255,255,255,0.15)";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, width - 8, height - 8);
  };

  useEffect(() => {
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, subtitle, selected, fontSize, subtitleSize, padding]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      if (onExport) onExport(blob);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `thumbnail_${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
    });
  };

  return (
    <div className="w-full">
      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-4">
        <label className="text-sm font-medium text-zinc-700">Background</label>
        <div className="col-span-3 flex flex-wrap gap-2">
          {gradients.map((g) => (
            <button
              key={g.name}
              onClick={() => setSelected(g)}
              className={`h-10 rounded px-3 text-sm font-semibold text-white shadow transition hover:opacity-90 ${
                selected.name === g.name ? "ring-2 ring-white" : ""
              }`}
              style={{
                background: `linear-gradient(135deg, ${g.from}, ${g.to})`,
              }}
            >
              {g.name}
            </button>
          ))}
        </div>

        <label className="text-sm font-medium text-zinc-700">Title size</label>
        <input
          type="range"
          min={40}
          max={120}
          value={fontSize}
          onChange={(e) => setFontSize(Number(e.target.value))}
          className="col-span-3"
        />

        <label className="text-sm font-medium text-zinc-700">Subtitle size</label>
        <input
          type="range"
          min={20}
          max={72}
          value={subtitleSize}
          onChange={(e) => setSubtitleSize(Number(e.target.value))}
          className="col-span-3"
        />

        <label className="text-sm font-medium text-zinc-700">Padding</label>
        <input
          type="range"
          min={24}
          max={128}
          value={padding}
          onChange={(e) => setPadding(Number(e.target.value))}
          className="col-span-3"
        />
      </div>

      <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2">
        <canvas ref={canvasRef} width={width} height={height} className="w-full rounded" />
      </div>

      <div className="mt-3 flex justify-end">
        <button
          onClick={handleDownload}
          className="rounded bg-black px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          Download PNG
        </button>
      </div>
    </div>
  );
}

export default ThumbnailDesigner;
