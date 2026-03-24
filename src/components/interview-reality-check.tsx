"use client";

import { useEffect, useMemo, useState } from "react";
import type { AgentMode } from "@/lib/agent-config";
import { analyzeCandidate, type AnalysisResult } from "@/lib/analyzer";
import { LOCAL_REPORTS_STORAGE_KEY } from "@/lib/constants";
import type { IngestedJob } from "@/lib/job-ingestion-types";
import { extractTextFromUploadedFile } from "@/lib/pdf";
import type {
  AnalyzeApiResponse,
  SaveAnalysisApiResponse,
  SavedAnalysis,
} from "@/lib/report-types";

const sampleJob = `Senior Product Engineer

We are hiring a product-minded engineer to build customer-facing features with React, Next.js, TypeScript, Node, SQL, and analytics. You should be comfortable shipping experiments, working with stakeholders, and using data to make roadmap decisions. Strong communication and ownership are required.`;

const sampleResume = `Built React and Next.js features for a SaaS dashboard used by 18k monthly users. Improved onboarding conversion by 24% through experimentation and better analytics instrumentation. Partnered with product and design, wrote TypeScript and Node APIs, and worked with SQL dashboards to track retention.`;
const focusOptions = [
  { id: "ats-optimization", label: "ATS optimization" },
  { id: "interview-conversion", label: "Interview conversion" },
  { id: "salary-positioning", label: "Salary positioning" },
  { id: "leadership-signal", label: "Leadership signal" },
];

function scoreTone(score: number) {
  if (score >= 78) return "bg-emerald-400/20 text-emerald-200 border-emerald-400/25";
  if (score >= 62) return "bg-cyan-400/20 text-cyan-100 border-cyan-400/25";
  if (score >= 42) return "bg-amber-300/20 text-amber-100 border-amber-300/25";
  return "bg-rose-400/20 text-rose-100 border-rose-400/25";
}

function sourceTone(source: IngestedJob["source"]) {
  if (source === "adzuna") {
    return "border-cyan-300/40 bg-cyan-300/15 text-cyan-100";
  }

  return "border-violet-300/40 bg-violet-300/15 text-violet-100";
}

export function InterviewRealityCheck() {
  const [candidateName, setCandidateName] = useState("Bhunesh");
  const [targetRole, setTargetRole] = useState("Product Engineer");
  const [resumeText, setResumeText] = useState(sampleResume);
  const [jobDescription, setJobDescription] = useState(sampleJob);
  const [jobUrl, setJobUrl] = useState("");
  const [jobSearchQuery, setJobSearchQuery] = useState("product engineer");
  const [jobSearchLocation, setJobSearchLocation] = useState("remote");
  const [jobSearchStatus, setJobSearchStatus] = useState(
    "Discover live jobs from integrated APIs (Adzuna + The Muse).",
  );
  const [jobSearchWarnings, setJobSearchWarnings] = useState<string[]>([]);
  const [discoveredJobs, setDiscoveredJobs] = useState<IngestedJob[]>([]);
  const [resumeFileName, setResumeFileName] = useState("");
  const [copied, setCopied] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("PDF and TXT uploads supported.");
  const [jobImportStatus, setJobImportStatus] = useState(
    "Paste a job URL to auto-import role text when supported.",
  );
  const [analysisStatus, setAnalysisStatus] = useState(
    "Run a full analysis to generate AI-backed reasoning when configured.",
  );
  const [isParsing, setIsParsing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isImportingJob, setIsImportingJob] = useState(false);
  const [isSearchingJobs, setIsSearchingJobs] = useState(false);
  const [saveStatus, setSaveStatus] = useState("Not saved yet.");
  const [latestShareUrl, setLatestShareUrl] = useState("");
  const [agentMode, setAgentMode] = useState<AgentMode>("balanced");
  const [focusAreas, setFocusAreas] = useState<string[]>([
    "ats-optimization",
    "interview-conversion",
  ]);
  const [analysisLatency, setAnalysisLatency] = useState<number | null>(null);
  const [analysisCache, setAnalysisCache] = useState<"hit" | "miss" | null>(null);
  const [analysisSource, setAnalysisSource] = useState<"deterministic" | "ai">(
    "deterministic",
  );
  const [serverResult, setServerResult] = useState<AnalysisResult | null>(null);
  const [savedReports, setSavedReports] = useState<SavedAnalysis[]>([]);
  const [copiedShareId, setCopiedShareId] = useState("");

  const previewResult = useMemo(
    () =>
      analyzeCandidate({
        candidateName,
        targetRole,
        resumeText,
        jobDescription,
        agentMode,
        focusAreas,
      }),
    [candidateName, targetRole, resumeText, jobDescription, agentMode, focusAreas],
  );
  const result = serverResult ?? previewResult;

  useEffect(() => {
    setServerResult(null);
    setAnalysisSource("deterministic");
    setAnalysisLatency(null);
    setAnalysisCache(null);
  }, [candidateName, targetRole, resumeText, jobDescription, agentMode, focusAreas]);

  useEffect(() => {
    const raw = window.localStorage.getItem(LOCAL_REPORTS_STORAGE_KEY);

    if (!raw) {
      return;
    }

    try {
      const parsed = JSON.parse(raw) as SavedAnalysis[];
      setSavedReports(parsed);
    } catch {
      window.localStorage.removeItem(LOCAL_REPORTS_STORAGE_KEY);
    }
  }, []);

  async function copyShareCard() {
    await navigator.clipboard.writeText(result.shareText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function copyShareUrl(reportId: string) {
    const url = `${window.location.origin}/share/${reportId}`;
    await navigator.clipboard.writeText(url);
    setCopiedShareId(reportId);
    window.setTimeout(() => setCopiedShareId(""), 1800);
  }

  async function handleResumeUpload(file: File | undefined) {
    if (!file) {
      return;
    }

    try {
      setIsParsing(true);
      setResumeFileName(file.name);
      setUploadStatus(`Reading ${file.name}...`);
      const extractedText = await extractTextFromUploadedFile(file);
      setResumeText(extractedText);
      setUploadStatus(`Loaded ${file.name}. Resume text extracted successfully.`);
    } catch (error) {
      setUploadStatus(
        error instanceof Error ? error.message : "Could not parse that file.",
      );
    } finally {
      setIsParsing(false);
    }
  }

  async function handleAnalyze() {
    try {
      setIsAnalyzing(true);
      setAnalysisStatus("Analyzing role fit...");

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          candidateName,
          targetRole,
          resumeText,
          jobDescription,
          agentMode,
          focusAreas,
        }),
      });

      const data = (await response.json()) as
        | AnalyzeApiResponse
        | { ok: false; error?: string };

      if (!response.ok || !data.ok) {
        throw new Error(data.ok ? "Analysis failed." : data.error);
      }

      setServerResult(data.result);
      setAnalysisSource(data.source);
      setAnalysisLatency(data.latencyMs ?? null);
      setAnalysisCache(data.cache ?? null);
      setAnalysisStatus(
        data.source === "ai"
          ? "AI reasoning applied to the analysis with startup-tuned guardrails."
          : "Deterministic analysis completed. Add OPENAI_API_KEY for deeper AI reasoning.",
      );
    } catch (error) {
      setServerResult(null);
      setAnalysisSource("deterministic");
      setAnalysisLatency(null);
      setAnalysisCache(null);
      setAnalysisStatus(
        error instanceof Error ? error.message : "Analysis failed unexpectedly.",
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  function toggleFocus(id: string) {
    setFocusAreas((current) => {
      if (current.includes(id)) {
        return current.filter((item) => item !== id);
      }

      return [...current, id].slice(0, 4);
    });
  }

  async function handleImportJobFromUrl() {
    if (!jobUrl.trim()) {
      setJobImportStatus("Enter a job URL first.");
      return;
    }

    try {
      setIsImportingJob(true);
      setJobImportStatus("Importing job details...");

      const response = await fetch("/api/job-from-url", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: jobUrl.trim() }),
      });
      const data = (await response.json()) as
        | { ok: true; title: string; jobDescription: string }
        | { ok: false; error?: string };

      if (!response.ok || !data.ok) {
        throw new Error(data.ok ? "Could not import job." : data.error);
      }

      if (data.title) {
        setTargetRole(data.title);
      }

      setJobDescription(data.jobDescription);
      setJobImportStatus("Job description imported from URL.");
    } catch (error) {
      setJobImportStatus(
        error instanceof Error ? error.message : "Job import failed.",
      );
    } finally {
      setIsImportingJob(false);
    }
  }

  async function handleDiscoverJobs() {
    try {
      setIsSearchingJobs(true);
      setJobSearchStatus("Searching integrated job APIs...");
      setJobSearchWarnings([]);

      const query = jobSearchQuery.trim() || targetRole.trim();
      const response = await fetch("/api/jobs/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query,
          location: jobSearchLocation.trim(),
          limit: 10,
        }),
      });

      const data = (await response.json()) as
        | {
            ok: true;
            jobs: IngestedJob[];
            warnings: string[];
            configuredProviders?: { adzuna: boolean; themuse: boolean };
          }
        | { ok: false; error?: string };

      if (!response.ok || !data.ok) {
        throw new Error(data.ok ? "Job discovery failed." : data.error);
      }

      setDiscoveredJobs(data.jobs || []);
      setJobSearchWarnings(data.warnings || []);

      if (!data.jobs.length) {
        setJobSearchStatus(
          "No jobs found. Try a broader role query or different location.",
        );
      } else {
        setJobSearchStatus(`Found ${data.jobs.length} jobs across connected providers.`);
      }
    } catch (error) {
      setDiscoveredJobs([]);
      setJobSearchWarnings([]);
      setJobSearchStatus(
        error instanceof Error ? error.message : "Job discovery failed unexpectedly.",
      );
    } finally {
      setIsSearchingJobs(false);
    }
  }

  function importDiscoveredJob(job: IngestedJob) {
    setTargetRole(job.title);
    setJobDescription(
      [
        `${job.title} at ${job.company}`,
        `Location: ${job.location}`,
        job.salaryLabel ? `Compensation: ${job.salaryLabel}` : "",
        "",
        job.fullDescription || job.descriptionSnippet,
        "",
        `Source URL: ${job.url}`,
      ]
        .filter(Boolean)
        .join("\n"),
    );
    setJobImportStatus(`Imported job from ${job.source}.`);
    setJobUrl(job.url);
  }

  async function handleSave() {
    const record: SavedAnalysis = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      input: {
        candidateName,
        targetRole,
        resumeText,
        jobDescription,
      },
      result,
      source: analysisSource,
      storage: "local",
    };
    const shareUrl = `${window.location.origin}/share/${record.id}`;
    setLatestShareUrl(shareUrl);

    const nextReports = [record, ...savedReports].slice(0, 8);
    setSavedReports(nextReports);
    window.localStorage.setItem(
      LOCAL_REPORTS_STORAGE_KEY,
      JSON.stringify(nextReports),
    );

    try {
      const response = await fetch("/api/save-analysis", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(record),
      });
      const data = (await response.json()) as SaveAnalysisApiResponse;

      if (response.ok && data.ok && data.storage !== "local") {
        const syncedReports = nextReports.map((item) =>
          item.id === record.id ? { ...item, storage: data.storage } : item,
        );
        setSavedReports(syncedReports);
        window.localStorage.setItem(
          LOCAL_REPORTS_STORAGE_KEY,
          JSON.stringify(syncedReports),
        );
        setSaveStatus(
          `Saved locally and synced to ${data.storage}. Public link ready.`,
        );
      } else {
        setSaveStatus(
          "Saved locally. Add DATABASE_URL or Supabase credentials to enable cloud sync for public sharing.",
        );
      }
    } catch {
      setSaveStatus("Saved locally. Cloud sync is not available yet.");
    }
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-10 px-6 py-8 text-white sm:px-10 lg:px-12">
      <section className="grid gap-6 rounded-[32px] border border-white/10 bg-white/6 p-8 shadow-2xl backdrop-blur sm:p-10 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-6">
          <div className="inline-flex items-center rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1 text-xs font-semibold tracking-[0.24em] text-cyan-100 uppercase">
            Interview Reality Check
          </div>
          <div className="space-y-4">
            <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Stop wasting 100 applications. Find the few you can actually win.
            </h1>
            <p className="max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
              A viral first cut of InterviewOS for tech job seekers: upload a resume,
              paste a job, and get shortlist probability, rejection reasons, and exact
              improvements before you apply.
            </p>
          </div>
          <div className="grid gap-3 text-sm text-slate-300 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
              <p className="text-2xl font-semibold text-white">3-5%</p>
              <p className="mt-1">Typical response reality on giant boards</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
              <p className="text-2xl font-semibold text-white">1.6x</p>
              <p className="mt-1">Tailored resumes outperform untailored ones</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
              <p className="text-2xl font-semibold text-white">1 click</p>
              <p className="mt-1">to generate a shareable result card</p>
            </div>
          </div>
        </div>

        <div className="rounded-[28px] border border-white/10 bg-slate-950/60 p-6">
          <p className="text-sm font-medium text-slate-300">Live preview</p>
          <div className="mt-4 rounded-[28px] border border-white/10 bg-[radial-gradient(circle_at_top,_rgba(68,140,255,0.24),_transparent_46%),linear-gradient(180deg,_rgba(10,22,41,0.96),_rgba(5,12,23,0.98))] p-6 shadow-lg">
            <p className="text-xs uppercase tracking-[0.22em] text-slate-400">
              {result.confidenceLabel}
            </p>
            <div className="mt-4 flex items-end justify-between gap-4">
              <div>
                <p className="text-5xl font-semibold">{result.score}</p>
                <p className="mt-1 text-sm text-slate-300">{result.band} probability band</p>
              </div>
              <div className={`rounded-2xl border px-3 py-2 text-sm ${scoreTone(result.score)}`}>
                {result.action}
              </div>
            </div>
            <div className="mt-5 grid gap-3 text-sm text-slate-200">
              <p>
                Best match:{" "}
                <span className="font-medium text-white">
                  {result.matchingSkills.slice(0, 3).join(", ") || "Needs stronger alignment"}
                </span>
              </p>
              <p>
                Biggest gap:{" "}
                <span className="font-medium text-white">
                  {result.missingSkills[0] || "No major hard-skill gap detected"}
                </span>
              </p>
              <p>
                Suggested next move:{" "}
                <span className="font-medium text-white">{result.improvements[0]}</span>
              </p>
              <p>
                Engine:{" "}
                <span className="font-medium text-white">
                  {analysisSource === "ai" ? "AI-enhanced analysis" : "Deterministic baseline"}
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <div className="rounded-[30px] border border-white/10 bg-[var(--card)] p-6 shadow-xl backdrop-blur">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-semibold text-white">Analyze a role</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Upload a resume, parse it, and run the API-backed role analysis.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setTargetRole("Product Engineer");
                setResumeText(sampleResume);
                setJobDescription(sampleJob);
                setResumeFileName("");
                setUploadStatus("Sample loaded.");
                setJobImportStatus("Sample loaded.");
              }}
              className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/8"
            >
              Load sample
            </button>
          </div>

          <div className="space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-200">Your name</span>
              <input
                value={candidateName}
                onChange={(event) => setCandidateName(event.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm outline-none ring-0 placeholder:text-slate-500 focus:border-cyan-300/40"
                placeholder="Aanya Sharma"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-200">Target role</span>
              <input
                value={targetRole}
                onChange={(event) => setTargetRole(event.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm outline-none placeholder:text-slate-500 focus:border-cyan-300/40"
                placeholder="Senior Product Engineer"
              />
            </label>

            <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
              <p className="text-sm font-medium text-slate-200">AI agent mode</p>
              <p className="mt-1 text-xs text-slate-400">
                Choose how strict the reasoning engine should be.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(["conservative", "balanced", "aggressive"] as AgentMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setAgentMode(mode)}
                    className={`rounded-full border px-3 py-1.5 text-xs capitalize transition ${
                      agentMode === mode
                        ? "border-cyan-300/60 bg-cyan-300/20 text-cyan-100"
                        : "border-white/10 text-slate-300 hover:bg-white/8"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
              <p className="text-sm font-medium text-slate-200">Optimization focus</p>
              <p className="mt-1 text-xs text-slate-400">
                These priorities guide recommendation quality.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {focusOptions.map((option) => {
                  const active = focusAreas.includes(option.id);

                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => toggleFocus(option.id)}
                      className={`rounded-full border px-3 py-1.5 text-xs transition ${
                        active
                          ? "border-violet-300/60 bg-violet-300/20 text-violet-100"
                          : "border-white/10 text-slate-300 hover:bg-white/8"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-200">Resume file</span>
              <div className="rounded-2xl border border-dashed border-white/15 bg-slate-950/40 p-4">
                <input
                  type="file"
                  accept=".pdf,.txt"
                  onChange={(event) => handleResumeUpload(event.target.files?.[0])}
                  className="block w-full text-sm text-slate-300 file:mr-4 file:rounded-full file:border-0 file:bg-cyan-300/15 file:px-4 file:py-2 file:text-sm file:font-medium file:text-cyan-100 hover:file:bg-cyan-300/20"
                />
                <p className="mt-3 text-xs text-slate-400">
                  {resumeFileName
                    ? `Selected: ${resumeFileName}`
                    : "Choose a PDF or TXT file to extract resume text."}
                </p>
                <p className="mt-2 text-xs text-cyan-100/80">
                  {isParsing ? "Parsing file..." : uploadStatus}
                </p>
              </div>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-200">
                Resume evidence
              </span>
              <textarea
                value={resumeText}
                onChange={(event) => setResumeText(event.target.value)}
                className="min-h-48 w-full rounded-3xl border border-white/10 bg-slate-950/70 px-4 py-4 text-sm leading-7 outline-none placeholder:text-slate-500 focus:border-cyan-300/40"
                placeholder="Paste resume bullets, summary, or project experience..."
              />
            </label>

            <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
              <p className="text-sm font-medium text-slate-200">Discover live jobs</p>
              <p className="mt-1 text-xs text-slate-400">
                Pull jobs from Adzuna and The Muse, then import one click into analysis.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <input
                  value={jobSearchQuery}
                  onChange={(event) => setJobSearchQuery(event.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm outline-none placeholder:text-slate-500 focus:border-cyan-300/40"
                  placeholder="Role keywords, e.g. product engineer"
                />
                <input
                  value={jobSearchLocation}
                  onChange={(event) => setJobSearchLocation(event.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm outline-none placeholder:text-slate-500 focus:border-cyan-300/40"
                  placeholder="Location, e.g. remote or New York"
                />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleDiscoverJobs}
                  disabled={isSearchingJobs}
                  className="rounded-full border border-white/10 px-4 py-2 text-xs text-slate-100 transition hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSearchingJobs ? "Searching..." : "Search jobs"}
                </button>
                <p className="text-xs text-slate-400">{jobSearchStatus}</p>
              </div>
              {jobSearchWarnings.length ? (
                <div className="mt-3 rounded-2xl border border-amber-300/25 bg-amber-300/10 px-3 py-3 text-xs text-amber-100">
                  {jobSearchWarnings.join(" ")}
                </div>
              ) : null}

              {discoveredJobs.length ? (
                <div className="mt-4 space-y-3">
                  {discoveredJobs.map((job) => (
                    <div
                      key={job.id}
                      className="rounded-2xl border border-white/10 bg-slate-950/55 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-white">{job.title}</p>
                          <p className="mt-1 text-xs text-slate-400">
                            {job.company} · {job.location}
                          </p>
                        </div>
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] ${sourceTone(job.source)}`}
                        >
                          {job.source}
                        </span>
                      </div>
                      <p className="mt-3 text-xs leading-6 text-slate-300">
                        {job.descriptionSnippet || "No description snippet available."}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => importDiscoveredJob(job)}
                          className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-slate-100 transition hover:bg-white/8"
                        >
                          Use this job
                        </button>
                        <a
                          href={job.url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-slate-100 transition hover:bg-white/8"
                        >
                          Open source
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-200">
                Job description
              </span>
              <div className="mb-3 space-y-3 rounded-2xl border border-white/10 bg-slate-950/45 p-4">
                <input
                  value={jobUrl}
                  onChange={(event) => setJobUrl(event.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm outline-none placeholder:text-slate-500 focus:border-cyan-300/40"
                  placeholder="https://company.com/careers/product-engineer"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleImportJobFromUrl}
                    disabled={isImportingJob}
                    className="rounded-full border border-white/10 px-4 py-2 text-xs text-slate-100 transition hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isImportingJob ? "Importing..." : "Import from URL"}
                  </button>
                  <p className="text-xs text-slate-400">{jobImportStatus}</p>
                </div>
              </div>
              <textarea
                value={jobDescription}
                onChange={(event) => setJobDescription(event.target.value)}
                className="min-h-56 w-full rounded-3xl border border-white/10 bg-slate-950/70 px-4 py-4 text-sm leading-7 outline-none placeholder:text-slate-500 focus:border-cyan-300/40"
                placeholder="Paste the JD here..."
              />
            </label>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={isAnalyzing || !resumeText.trim() || !jobDescription.trim()}
                className="rounded-full bg-white px-5 py-3 text-sm font-medium text-slate-950 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:bg-slate-500"
              >
                {isAnalyzing ? "Analyzing..." : "Run full analysis"}
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="rounded-full border border-white/10 px-5 py-3 text-sm text-slate-100 transition hover:bg-white/8"
              >
                Save report
              </button>
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-950/45 px-4 py-4 text-sm text-slate-300">
              <p>{analysisStatus}</p>
              <p className="mt-2 text-slate-400">{saveStatus}</p>
              <p className="mt-2 text-xs text-slate-500">
                {analysisLatency !== null
                  ? `Latency: ${analysisLatency}ms`
                  : "Latency: run analysis to measure"}
                {" · "}
                {analysisCache ? `Cache: ${analysisCache}` : "Cache: not used yet"}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-[30px] border border-white/10 bg-[var(--card)] p-6 shadow-xl backdrop-blur">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm uppercase tracking-[0.24em] text-slate-400">
                  Shortlist probability
                </p>
                <div className="mt-3 flex items-end gap-3">
                  <span className="text-6xl font-semibold text-white">{result.score}</span>
                  <span className="pb-2 text-slate-400">/ 100</span>
                </div>
              </div>
              <div className={`rounded-2xl border px-4 py-2 text-sm font-medium ${scoreTone(result.score)}`}>
                {result.action}
              </div>
            </div>

            <div className="mt-5 overflow-hidden rounded-full bg-white/8">
              <div
                className="h-3 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500"
                style={{ width: `${result.score}%` }}
              />
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <StatCard label="Band" value={result.band} />
              <StatCard label="Confidence" value={result.confidenceLabel} />
              <StatCard
                label="Detected strengths"
                value={`${result.matchingSkills.length} aligned keywords`}
              />
              <StatCard
                label="Visible gaps"
                value={`${result.missingSkills.length} missing keywords`}
              />
              <StatCard
                label="Analysis source"
                value={analysisSource === "ai" ? "AI + rules" : "Rules only"}
              />
              <StatCard label="Agent mode" value={agentMode} />
              <StatCard
                label="Focus profile"
                value={focusAreas.length ? focusAreas.join(", ") : "No focus selected"}
              />
              <StatCard label="Persistence" value="Local-first, Postgres-ready" />
            </div>
          </div>

          {result.fitBreakdown ? (
            <div className="rounded-[30px] border border-white/10 bg-[var(--card)] p-6 shadow-xl backdrop-blur">
              <h3 className="text-xl font-semibold text-white">Fit breakdown</h3>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <ProgressStat label="Skill coverage" value={result.fitBreakdown.skillCoverage} />
                <ProgressStat
                  label="Evidence strength"
                  value={result.fitBreakdown.evidenceStrength}
                />
                <ProgressStat
                  label="Seniority alignment"
                  value={result.fitBreakdown.seniorityAlignment}
                />
                <ProgressStat label="Role alignment" value={result.fitBreakdown.roleAlignment} />
              </div>
              {result.caution ? (
                <p className="mt-4 text-xs leading-6 text-slate-400">{result.caution}</p>
              ) : null}
            </div>
          ) : null}

          <InsightPanel title="Why you may get shortlisted" items={result.strengths} />
          <InsightPanel title="Why you may get rejected" items={result.risks} />
          <InsightPanel title="Exact fixes to raise your odds" items={result.improvements} />

          {result.nextBestRoles?.length ? (
            <div className="rounded-[30px] border border-white/10 bg-[var(--card)] p-6 shadow-xl backdrop-blur">
              <h3 className="text-xl font-semibold text-white">Next-best roles to target</h3>
              <div className="mt-4 flex flex-wrap gap-2">
                {result.nextBestRoles.map((role) => (
                  <span
                    key={role}
                    className="rounded-full border border-white/10 bg-slate-950/45 px-3 py-1.5 text-sm text-slate-200"
                  >
                    {role}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div className="rounded-[30px] border border-white/10 bg-[var(--card)] p-6 shadow-xl backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-semibold text-white">Shareable score card</h3>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Turn the analysis into a one-line post or demo artifact.
                </p>
              </div>
              <button
                type="button"
                onClick={copyShareCard}
                className="rounded-full bg-white px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-slate-200"
              >
                {copied ? "Copied" : "Copy share text"}
              </button>
            </div>
            <div className="mt-4 rounded-3xl border border-white/10 bg-slate-950/70 p-5">
              <p className="text-sm leading-7 text-slate-200">{result.shareText}</p>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-300">
              <span className="rounded-full border border-white/10 px-3 py-1">
                Latest share URL:
              </span>
              <code className="rounded-full border border-white/10 bg-slate-950/50 px-3 py-1 text-slate-200">
                {latestShareUrl || "Save report to generate link"}
              </code>
            </div>
            {latestShareUrl ? (
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(latestShareUrl)}
                className="mt-3 rounded-full border border-white/10 px-4 py-2 text-sm text-slate-100 transition hover:bg-white/8"
              >
                Copy latest share URL
              </button>
            ) : null}
          </div>

          <div className="rounded-[30px] border border-white/10 bg-[var(--card)] p-6 shadow-xl backdrop-blur">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-semibold text-white">Saved reports</h3>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Recent analyses stay on-device now and can sync to Postgres or Supabase.
                </p>
              </div>
              <span className="rounded-full border border-white/10 px-3 py-1 text-xs uppercase tracking-[0.18em] text-slate-300">
                {savedReports.length} stored
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {savedReports.length ? (
                savedReports.map((report) => (
                  <div
                    key={report.id}
                    className="flex w-full flex-col rounded-2xl border border-white/10 bg-slate-950/45 px-4 py-4 text-left transition hover:bg-slate-950/65"
                  >
                    <span className="text-sm font-medium text-white">
                      {report.input.targetRole}
                    </span>
                    <span className="mt-1 text-xs text-slate-400">
                      {new Date(report.createdAt).toLocaleString()} · {report.result.score}/100 ·{" "}
                      {report.source === "ai" ? "AI" : "Deterministic"}
                    </span>
                    <span className="mt-2 text-sm text-slate-300">
                      {report.result.improvements[0]}
                    </span>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCandidateName(report.input.candidateName);
                          setTargetRole(report.input.targetRole);
                          setResumeText(report.input.resumeText);
                          setJobDescription(report.input.jobDescription);
                          setServerResult(report.result);
                          setAnalysisSource(report.source);
                          setAnalysisStatus("Loaded a saved report.");
                        }}
                        className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-200 transition hover:bg-white/8"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        onClick={() => copyShareUrl(report.id)}
                        className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-200 transition hover:bg-white/8"
                      >
                        {copiedShareId === report.id ? "Copied URL" : "Copy share URL"}
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-white/10 px-4 py-5 text-sm text-slate-400">
                  Save a report and it will appear here.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
      <p className="text-xs uppercase tracking-[0.18em] text-slate-400">{label}</p>
      <p className="mt-2 text-sm font-medium text-slate-100">{value}</p>
    </div>
  );
}

function ProgressStat({ label, value }: { label: string; value: number }) {
  const width = `${Math.max(0, Math.min(100, value))}%`;

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
      <div className="flex items-center justify-between text-xs uppercase tracking-[0.16em] text-slate-400">
        <span>{label}</span>
        <span>{value}</span>
      </div>
      <div className="mt-3 overflow-hidden rounded-full bg-white/8">
        <div
          className="h-2 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500"
          style={{ width }}
        />
      </div>
    </div>
  );
}

function InsightPanel({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-[30px] border border-white/10 bg-[var(--card)] p-6 shadow-xl backdrop-blur">
      <h3 className="text-xl font-semibold text-white">{title}</h3>
      <div className="mt-4 space-y-3">
        {items.map((item) => (
          <div
            key={item}
            className="rounded-2xl border border-white/10 bg-slate-950/45 px-4 py-4 text-sm leading-7 text-slate-200"
          >
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}
