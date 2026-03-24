"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { GetAnalysisApiResponse, SavedAnalysis } from "@/lib/report-types";
import { LOCAL_REPORTS_STORAGE_KEY } from "@/lib/constants";

function scoreTone(score: number) {
  if (score >= 78) return "bg-emerald-400/20 text-emerald-200 border-emerald-400/25";
  if (score >= 62) return "bg-cyan-400/20 text-cyan-100 border-cyan-400/25";
  if (score >= 42) return "bg-amber-300/20 text-amber-100 border-amber-300/25";
  return "bg-rose-400/20 text-rose-100 border-rose-400/25";
}

export function SharedReportView({ reportId }: { reportId: string }) {
  const [report, setReport] = useState<SavedAnalysis | null>(null);
  const [status, setStatus] = useState("Loading shared report...");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch(`/api/report/${reportId}`);
        const data = (await response.json()) as GetAnalysisApiResponse;

        if (!cancelled && data.ok) {
          setReport(data.report);
          setStatus("Shared report loaded from cloud.");
          return;
        }
      } catch {
        // Fall back to local search below.
      }

      const localReport = loadFromLocal(reportId);

      if (!cancelled && localReport) {
        setReport(localReport);
        setStatus("Loaded from local reports on this device.");
        return;
      }

      if (!cancelled) {
        setStatus(
          "This report is not available yet. Save it with cloud storage configured to make the link public.",
        );
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [reportId]);

  const scoreWidth = useMemo(
    () => (report ? `${Math.max(0, Math.min(100, report.result.score))}%` : "0%"),
    [report],
  );

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-6 px-6 py-10 text-white sm:px-10">
      <Link
        href="/"
        className="inline-flex w-fit items-center rounded-full border border-white/15 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/8"
      >
        Back to InterviewOS
      </Link>

      <div className="rounded-[30px] border border-white/10 bg-white/6 p-7 shadow-2xl backdrop-blur">
        <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Shared report</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">
          Interview Reality Check
        </h1>
        <p className="mt-3 text-sm text-slate-300">{status}</p>
      </div>

      {report ? (
        <>
          <div className="rounded-[30px] border border-white/10 bg-[var(--card)] p-6 shadow-xl backdrop-blur">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm uppercase tracking-[0.24em] text-slate-400">
                  Shortlist probability
                </p>
                <div className="mt-3 flex items-end gap-3">
                  <span className="text-6xl font-semibold text-white">{report.result.score}</span>
                  <span className="pb-2 text-slate-400">/ 100</span>
                </div>
              </div>
              <div
                className={`rounded-2xl border px-4 py-2 text-sm font-medium ${scoreTone(report.result.score)}`}
              >
                {report.result.action}
              </div>
            </div>
            <div className="mt-4 overflow-hidden rounded-full bg-white/8">
              <div
                className="h-3 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500"
                style={{ width: scoreWidth }}
              />
            </div>
            <p className="mt-4 text-sm text-slate-300">
              Role: <span className="font-medium text-white">{report.input.targetRole}</span> ·
              Candidate:{" "}
              <span className="font-medium text-white">{report.input.candidateName}</span>
            </p>
          </div>

          <InsightPanel title="Why shortlisted" items={report.result.strengths} />
          <InsightPanel title="Why rejected" items={report.result.risks} />
          <InsightPanel title="Exact fixes" items={report.result.improvements} />
        </>
      ) : (
        <div className="rounded-[30px] border border-dashed border-white/20 bg-slate-950/30 p-7 text-sm text-slate-300">
          Save the report first, then share the generated link.
        </div>
      )}
    </div>
  );
}

function loadFromLocal(reportId: string) {
  const raw = window.localStorage.getItem(LOCAL_REPORTS_STORAGE_KEY);

  if (!raw) {
    return null;
  }

  try {
    const reports = JSON.parse(raw) as SavedAnalysis[];
    return reports.find((report) => report.id === reportId) ?? null;
  } catch {
    return null;
  }
}

function InsightPanel({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-[30px] border border-white/10 bg-[var(--card)] p-6 shadow-xl backdrop-blur">
      <h2 className="text-xl font-semibold text-white">{title}</h2>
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
