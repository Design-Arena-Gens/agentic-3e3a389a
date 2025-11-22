"use client";

import { useEffect, useMemo, useState } from "react";
import ThumbnailDesigner from "@/components/ThumbnailDesigner";

type SearchItem = {
  id: string;
  title: string;
  author: string;
  published: string;
  link: string;
  thumbnail: string;
};

function dedupe<T>(arr: T[]): T[] {
  return Array.from(new Set(arr));
}

function topKeywords(input: string[], topic: string): string[] {
  const text = (input.join(" ") + " " + topic).toLowerCase();
  const words = text
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stopWords.has(w));
  const freq: Record<string, number> = {};
  for (const w of words) freq[w] = (freq[w] || 0) + 1;
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([w]) => w);
}

const stopWords = new Set(
  [
    "the","and","you","for","with","that","this","from","your","about","have","are","was","what","when","where","will","they","their","them","how","can","why","but","not","all","any","out","get","one","just","like","now","new","use","using","into","more","most","make","made","over","into","than","then","too","very","got"
  ]
);

function buildTitleIdeas(topic: string, suggestions: string[], competitors: SearchItem[]): string[] {
  const kws = topKeywords([...suggestions, ...competitors.map(c => c.title)], topic);
  const main = topic.trim();
  const hook = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
  const k = (i: number, fallback: string) => (kws[i] ? hook(kws[i]) : fallback);

  const templates = [
    `${main}: ${k(0, "Pro Tips")} You Need to Know`,
    `I Tried ${main} for 30 Days ? Here's What Happened`,
    `${k(1, "Ultimate")} ${main} Guide (${new Date().getFullYear()})`,
    `${main} Mistakes to Avoid (${k(2, "Beginner")} to ${k(3, "Pro")})`,
    `7 ${hook(main)} Hacks That Actually Work`,
    `${main} on a Budget: ${k(4, "Save Time & Money")}`,
    `${main}: Before You Start, Watch This`,
    `${k(5, "Secret")} ${main} Settings No One Talks About`,
  ];

  return dedupe(templates).slice(0, 10);
}

function buildDescription(topic: string, suggestions: string[], competitors: SearchItem[], chosenTitle: string): string {
  const kws = topKeywords([...suggestions, ...competitors.map(c => c.title)], topic).slice(0, 10);
  const bullets = kws.map(k => `- ${k.charAt(0).toUpperCase() + k.slice(1)}`);
  return [
    `${chosenTitle || topic} ? Practical walkthrough with tips, pitfalls, and examples.`,
    "\nIn this video you'll learn:",
    ...bullets,
    "\nChapters:",
    "00:00 Intro",
    "00:45 Key concepts",
    "04:10 Demo",
    "08:30 Best practices",
    "11:15 Pitfalls & fixes",
    "13:40 Q&A",
    "\nResources:",
    "? Links will go here",
  ].join("\n");
}

function buildTags(topic: string, suggestions: string[]): string[] {
  const kws = topKeywords(suggestions, topic).slice(0, 20);
  return dedupe([topic, ...kws]).map(t => t.replace(/\s+/g, " ").trim()).slice(0, 20);
}

function parseChaptersFromTranscript(transcript: string): { time: string; title: string }[] {
  const lines = transcript.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const chapters: { time: string; title: string }[] = [];
  const tsRe = /\b(\d{1,2}:\d{2})(?::\d{2})?\b/;
  for (const line of lines) {
    const m = line.match(tsRe);
    if (m) {
      const time = m[0].length === 4 ? `0${m[0]}` : m[0];
      const title = line.replace(tsRe, "").replace(/[\-??]+/g, "").trim() || "Section";
      chapters.push({ time, title });
    }
  }
  if (chapters.length >= 3) return chapters;

  // Fallback: heuristic split by paragraphs
  const text = lines.join(" ");
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const target = Math.max(4, Math.min(10, Math.floor(sentences.length / 2)));
  const step = Math.max(1, Math.floor(sentences.length / target));
  let cursor = 0;
  let minute = 0;
  while (cursor < sentences.length && chapters.length < target) {
    const title = sentences[cursor].replace(/[^a-zA-Z0-9\s]/g, "").trim().slice(0, 48);
    const mm = String(minute).padStart(2, "0");
    chapters.push({ time: `${mm}:00`, title: title || "Topic" });
    cursor += step;
    minute += 2;
  }
  return chapters;
}

export default function Home() {
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [results, setResults] = useState<SearchItem[]>([]);

  const [titleIdeas, setTitleIdeas] = useState<string[]>([]);
  const [chosenTitle, setChosenTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState<string[]>([]);

  const [transcript, setTranscript] = useState("");
  const [chapters, setChapters] = useState<{ time: string; title: string }[]>([]);

  const planJson = useMemo(() => ({
    topic,
    suggestions,
    competitors: results,
    chosenTitle: chosenTitle || titleIdeas[0] || topic,
    description,
    tags,
    chapters,
  }), [topic, suggestions, results, chosenTitle, description, tags, chapters, titleIdeas]);

  const runResearch = async () => {
    if (!topic.trim()) return;
    setLoading(true);
    try {
      const [sugRes, searchRes] = await Promise.all([
        fetch(`/api/suggest?q=${encodeURIComponent(topic)}`).then(r => r.json()),
        fetch(`/api/search?q=${encodeURIComponent(topic)}`).then(r => r.json()),
      ]);
      const sugg: string[] = sugRes?.suggestions || [];
      const items: SearchItem[] = searchRes?.items || [];
      setSuggestions(sugg);
      setResults(items);

      const ideas = buildTitleIdeas(topic, sugg, items);
      setTitleIdeas(ideas);
      const bestTitle = ideas[0] || topic;
      setChosenTitle(bestTitle);
      setDescription(buildDescription(topic, sugg, items, bestTitle));
      setTags(buildTags(topic, sugg));
    } finally {
      setLoading(false);
    }
  };

  const handleExportPlan = () => {
    const blob = new Blob([JSON.stringify(planJson, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yt_plan_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <div className="mx-auto max-w-6xl px-6 py-8">
        <h1 className="text-3xl font-bold">YouTube Automation Agent</h1>
        <p className="text-zinc-600">Research, plan, and generate content assets ? no API keys required.</p>

        {/* Topic & Research */}
        <section className="mt-8 rounded-xl border border-zinc-200 p-6">
          <h2 className="mb-4 text-xl font-semibold">1) Topic & Research</h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Notion productivity, React performance, Budget travel"
              className="flex-1 rounded border border-zinc-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-zinc-800"
            />
            <button
              onClick={runResearch}
              disabled={loading || !topic.trim()}
              className="rounded bg-black px-4 py-2 font-semibold text-white disabled:opacity-50"
            >
              {loading ? "Researching..." : "Research"}
            </button>
          </div>

          {suggestions.length > 0 && (
            <div className="mt-4">
              <div className="text-sm font-medium text-zinc-700">Keyword ideas</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <span key={s} className="rounded-full border border-zinc-300 px-3 py-1 text-sm">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {results.length > 0 && (
            <div className="mt-6">
              <div className="text-sm font-medium text-zinc-700">Recent videos</div>
              <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                {results.slice(0, 8).map((r) => (
                  <a key={r.id} href={r.link} target="_blank" className="flex gap-3 rounded-lg border border-zinc-200 p-3 hover:bg-zinc-50">
                    <img src={r.thumbnail} alt="thumb" className="h-24 w-40 rounded object-cover" />
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{r.title}</div>
                      <div className="truncate text-sm text-zinc-600">{r.author}</div>
                      <div className="text-xs text-zinc-500">{new Date(r.published).toLocaleString()}</div>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Ideation */}
        <section className="mt-8 rounded-xl border border-zinc-200 p-6">
          <h2 className="mb-4 text-xl font-semibold">2) Titles, Description & Tags</h2>
          {titleIdeas.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <div className="text-sm font-medium text-zinc-700">Title ideas</div>
                <div className="mt-2 space-y-2">
                  {titleIdeas.map((t) => (
                    <label key={t} className="flex cursor-pointer items-start gap-2 rounded border border-zinc-200 p-2 hover:bg-zinc-50">
                      <input
                        type="radio"
                        name="title"
                        checked={(chosenTitle || titleIdeas[0]) === t}
                        onChange={() => setChosenTitle(t)}
                      />
                      <span>{t}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-sm font-medium text-zinc-700">Description</div>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={12}
                  className="mt-2 w-full resize-y rounded border border-zinc-300 p-3 font-mono text-sm"
                />
                <div className="mt-3 text-sm font-medium text-zinc-700">Tags</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {tags.map((t) => (
                    <span key={t} className="rounded-full bg-zinc-100 px-3 py-1 text-sm">{t}</span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-zinc-500">Run research to generate ideas.</div>
          )}
        </section>

        {/* Chapters */}
        <section className="mt-8 rounded-xl border border-zinc-200 p-6">
          <h2 className="mb-4 text-xl font-semibold">3) Chapters</h2>
          <p className="text-sm text-zinc-600">Paste transcript or outline below. If timestamps like 00:01 are detected, they'll be used.</p>
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            rows={8}
            className="mt-3 w-full resize-y rounded border border-zinc-300 p-3 font-mono text-sm"
            placeholder={`00:00 Intro\n00:45 Key concepts\n...`}
          />
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => setChapters(parseChaptersFromTranscript(transcript))}
              className="rounded bg-black px-4 py-2 text-sm font-semibold text-white"
            >
              Generate Chapters
            </button>
            <button
              onClick={() => setChapters([])}
              className="rounded border border-zinc-300 px-4 py-2 text-sm font-semibold"
            >
              Clear
            </button>
          </div>
          {chapters.length > 0 && (
            <div className="mt-4 divide-y divide-zinc-200 rounded border border-zinc-200">
              {chapters.map((c, i) => (
                <div key={i} className="flex items-center gap-3 p-2 text-sm">
                  <span className="w-16 rounded bg-zinc-100 px-2 py-1 text-center font-mono">{c.time}</span>
                  <span className="flex-1">{c.title}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Thumbnail */}
        <section className="mt-8 rounded-xl border border-zinc-200 p-6">
          <h2 className="mb-4 text-xl font-semibold">4) Thumbnail</h2>
          <div className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-4">
            <label className="text-sm font-medium text-zinc-700">Title overlay</label>
            <input
              value={chosenTitle}
              onChange={(e) => setChosenTitle(e.target.value)}
              className="col-span-3 rounded border border-zinc-300 px-3 py-2"
            />
            <label className="text-sm font-medium text-zinc-700">Subtitle</label>
            <input
              placeholder="Optional subtitle"
              className="col-span-3 rounded border border-zinc-300 px-3 py-2"
              onChange={() => {}}
            />
          </div>
          <ThumbnailDesigner title={chosenTitle || titleIdeas[0] || topic} />
        </section>

        {/* Export */}
        <section className="mb-16 mt-8 rounded-xl border border-zinc-200 p-6">
          <h2 className="mb-4 text-xl font-semibold">5) Export</h2>
          <div className="flex gap-3">
            <button
              onClick={handleExportPlan}
              className="rounded bg-black px-4 py-2 text-sm font-semibold text-white"
            >
              Download Plan JSON
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
