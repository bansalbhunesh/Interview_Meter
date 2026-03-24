export type JobSource = "adzuna" | "themuse";

export type IngestedJob = {
  id: string;
  source: JobSource;
  title: string;
  company: string;
  location: string;
  url: string;
  descriptionSnippet: string;
  fullDescription: string;
  salaryLabel?: string;
  postedAt?: string;
};
