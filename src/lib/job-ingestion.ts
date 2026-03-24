import type { IngestedJob } from "@/lib/job-ingestion-types";

type JobProviderResult = {
  jobs: IngestedJob[];
  warning?: string;
  configured: boolean;
};

type SearchJobsOptions = {
  query: string;
  location?: string;
  limit?: number;
};

type SearchJobsResult = {
  jobs: IngestedJob[];
  warnings: string[];
  configuredProviders: {
    adzuna: boolean;
    themuse: boolean;
  };
};

const defaultTimeoutMs = Number(process.env.JOB_INGEST_TIMEOUT_MS || 10_000);
const defaultCountry = process.env.ADZUNA_COUNTRY || "us";

export async function searchJobsAcrossProviders(
  options: SearchJobsOptions,
): Promise<SearchJobsResult> {
  const limit = clampLimit(options.limit);
  const [adzuna, theMuse] = await Promise.all([
    fetchFromAdzuna(options, limit),
    fetchFromTheMuse(options, limit),
  ]);

  const warnings = [adzuna.warning, theMuse.warning].filter(Boolean) as string[];
  const combined = [...adzuna.jobs, ...theMuse.jobs]
    .sort((a, b) => (a.postedAt && b.postedAt ? Date.parse(b.postedAt) - Date.parse(a.postedAt) : 0))
    .slice(0, limit);

  return {
    jobs: combined,
    warnings,
    configuredProviders: {
      adzuna: adzuna.configured,
      themuse: theMuse.configured,
    },
  };
}

async function fetchFromAdzuna(
  options: SearchJobsOptions,
  limit: number,
): Promise<JobProviderResult> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;

  if (!appId || !appKey) {
    return {
      jobs: [],
      configured: false,
      warning: "Adzuna credentials are missing.",
    };
  }

  try {
    const url = new URL(
      `https://api.adzuna.com/v1/api/jobs/${encodeURIComponent(defaultCountry)}/search/1`,
    );
    url.searchParams.set("app_id", appId);
    url.searchParams.set("app_key", appKey);
    url.searchParams.set("results_per_page", String(limit));
    url.searchParams.set("what", options.query);
    if (options.location) {
      url.searchParams.set("where", options.location);
    }
    url.searchParams.set("content-type", "application/json");

    const response = await fetch(url.toString(), {
      signal: AbortSignal.timeout(defaultTimeoutMs),
    });

    if (!response.ok) {
      return {
        jobs: [],
        configured: true,
        warning: `Adzuna request failed (${response.status}).`,
      };
    }

    const payload = (await response.json()) as {
      results?: Array<{
        id?: string | number;
        title?: string;
        description?: string;
        redirect_url?: string;
        created?: string;
        company?: { display_name?: string };
        location?: { display_name?: string; area?: string[] };
        salary_min?: number;
        salary_max?: number;
      }>;
    };

    const jobs = (payload.results ?? [])
      .map((item, index) => {
        const salaryLabel =
          item.salary_min || item.salary_max
            ? formatSalary(item.salary_min, item.salary_max)
            : undefined;

        return {
          id: `adzuna-${item.id ?? index}`,
          source: "adzuna" as const,
          title: item.title?.trim() || "Untitled role",
          company: item.company?.display_name?.trim() || "Unknown company",
          location:
            item.location?.display_name?.trim() ||
            item.location?.area?.filter(Boolean).join(", ") ||
            "Unknown location",
          url: item.redirect_url?.trim() || "",
          descriptionSnippet: compactText(item.description).slice(0, 320),
          fullDescription: compactText(item.description),
          salaryLabel,
          postedAt: item.created,
        } satisfies IngestedJob;
      })
      .filter((job) => Boolean(job.url));

    return {
      jobs,
      configured: true,
    };
  } catch {
    return {
      jobs: [],
      configured: true,
      warning: "Adzuna request failed due to timeout or network issue.",
    };
  }
}

async function fetchFromTheMuse(
  options: SearchJobsOptions,
  limit: number,
): Promise<JobProviderResult> {
  const apiKey = process.env.THE_MUSE_API_KEY;

  if (!apiKey) {
    return {
      jobs: [],
      configured: false,
      warning: "The Muse API key is missing.",
    };
  }

  try {
    const url = new URL("https://www.themuse.com/api/public/jobs");
    url.searchParams.set("api_key", apiKey);
    url.searchParams.set("page", "1");
    url.searchParams.set("descending", "true");
    url.searchParams.set("category", options.query);
    if (options.location) {
      url.searchParams.set("location", options.location);
    }

    const response = await fetch(url.toString(), {
      signal: AbortSignal.timeout(defaultTimeoutMs),
    });

    if (!response.ok) {
      return {
        jobs: [],
        configured: true,
        warning: `The Muse request failed (${response.status}).`,
      };
    }

    const payload = (await response.json()) as {
      results?: Array<{
        id?: number | string;
        name?: string;
        contents?: string;
        publication_date?: string;
        company?: { name?: string };
        locations?: Array<{ name?: string }>;
        refs?: { landing_page?: string };
      }>;
    };

    const jobs = (payload.results ?? [])
      .map((item, index) => {
        const cleanedDescription = stripHtml(item.contents || "");

        return {
          id: `themuse-${item.id ?? index}`,
          source: "themuse" as const,
          title: item.name?.trim() || "Untitled role",
          company: item.company?.name?.trim() || "Unknown company",
          location:
            item.locations?.map((entry) => entry.name).filter(Boolean).join(", ") ||
            "Unknown location",
          url: item.refs?.landing_page?.trim() || "",
          descriptionSnippet: cleanedDescription.slice(0, 320),
          fullDescription: cleanedDescription,
          postedAt: item.publication_date,
        } satisfies IngestedJob;
      })
      .filter((job) => Boolean(job.url))
      .slice(0, limit);

    return {
      jobs,
      configured: true,
    };
  } catch {
    return {
      jobs: [],
      configured: true,
      warning: "The Muse request failed due to timeout or network issue.",
    };
  }
}

function stripHtml(input: string) {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function compactText(input: string | undefined) {
  if (!input) return "";
  return input.replace(/\s+/g, " ").trim();
}

function formatSalary(min?: number, max?: number) {
  if (min && max) {
    return `${Math.round(min).toLocaleString()} - ${Math.round(max).toLocaleString()}`;
  }
  if (min) {
    return `From ${Math.round(min).toLocaleString()}`;
  }
  if (max) {
    return `Up to ${Math.round(max).toLocaleString()}`;
  }
  return undefined;
}

function clampLimit(limit: number | undefined) {
  if (!limit || Number.isNaN(limit)) return 10;
  return Math.max(3, Math.min(20, Math.floor(limit)));
}
