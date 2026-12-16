// The exam blueprints: for each exam, its sections with their exam weights, and the topics in each section.
// Adding another exam means adding another blueprint to EXAMS at the bottom of this file.
import type { Exam, Section, Topic } from "../types";

const CDL_SECTIONS: Section[] = [
  {
    id: "digital-transformation",
    name: "Digital Transformation",
    weight: 17,
  },
  {
    id: "data-transformation",
    name: "Data Transformation",
    weight: 16,
  },
  {
    id: "artificial-intelligence",
    name: "Artificial Intelligence",
    weight: 16,
  },
  {
    id: "infrastructure-and-app-modernization",
    name: "Infrastructure and App Modernization",
    weight: 17,
  },
  {
    id: "trust-and-security",
    name: "Trust and Security",
    weight: 17,
  },
  {
    id: "cloud-operations",
    name: "Cloud Operations",
    weight: 17,
  },
];

const CDL_TOPICS: Topic[] = [
  {
    id: "cloud-value-and-models",
    name: "Cloud value and models",
    sectionId: "digital-transformation",
  },
  {
    id: "shared-responsibility",
    name: "Shared responsibility",
    sectionId: "digital-transformation",
  },
  {
    id: "data-types-and-lakes",
    name: "Data types and lakes",
    sectionId: "data-transformation",
  },
  {
    id: "bigquery-and-analytics",
    name: "BigQuery and analytics",
    sectionId: "data-transformation",
  },
  {
    id: "databases-pick-the-right-one",
    name: "Databases: pick the right one",
    sectionId: "data-transformation",
  },
  {
    id: "looker-and-bi",
    name: "Looker and BI",
    sectionId: "data-transformation",
  },
  {
    id: "ml-vs-generative-ai",
    name: "ML vs generative AI",
    sectionId: "artificial-intelligence",
  },
  {
    id: "vertex-ai-and-gemini",
    name: "Vertex AI and Gemini",
    sectionId: "artificial-intelligence",
  },
  {
    id: "prebuilt-ai-apis",
    name: "Prebuilt AI APIs",
    sectionId: "artificial-intelligence",
  },
  {
    id: "compute-options",
    name: "Compute options",
    sectionId: "infrastructure-and-app-modernization",
  },
  {
    id: "containers-and-gke",
    name: "Containers and GKE",
    sectionId: "infrastructure-and-app-modernization",
  },
  {
    id: "serverless-and-apis",
    name: "Serverless and APIs",
    sectionId: "infrastructure-and-app-modernization",
  },
  {
    id: "iam-and-access",
    name: "IAM and access",
    sectionId: "trust-and-security",
  },
  {
    id: "encryption-and-compliance",
    name: "Encryption and compliance",
    sectionId: "trust-and-security",
  },
  {
    id: "zero-trust-and-threats",
    name: "Zero trust and threats",
    sectionId: "trust-and-security",
  },
  {
    id: "cost-management",
    name: "Cost management",
    sectionId: "cloud-operations",
  },
  {
    id: "sre-and-reliability",
    name: "SRE and reliability",
    sectionId: "cloud-operations",
  },
  {
    id: "support-and-sustainability",
    name: "Support and sustainability",
    sectionId: "cloud-operations",
  },
];

// ---------- AWS Certified Cloud Practitioner (CLF-C02) ----------

const AWS_CLF_SECTIONS: Section[] = [
  { id: "aws-cloud-concepts", name: "Cloud Concepts", weight: 24 },
  { id: "aws-security-and-compliance", name: "Security and Compliance", weight: 30 },
  { id: "aws-technology-and-services", name: "Cloud Technology and Services", weight: 34 },
  { id: "aws-billing-pricing-and-support", name: "Billing, Pricing, and Support", weight: 12 },
];

const AWS_CLF_TOPICS: Topic[] = [
  { id: "aws-cloud-benefits", name: "Benefits of the AWS Cloud", sectionId: "aws-cloud-concepts" },
  { id: "aws-well-architected", name: "Well-Architected design principles", sectionId: "aws-cloud-concepts" },
  { id: "aws-migration-and-adoption", name: "Migration and the Cloud Adoption Framework", sectionId: "aws-cloud-concepts" },
  { id: "aws-cloud-economics", name: "Cloud economics", sectionId: "aws-cloud-concepts" },
  { id: "aws-shared-responsibility", name: "Shared responsibility model", sectionId: "aws-security-and-compliance" },
  { id: "aws-security-governance-compliance", name: "Security, governance and compliance", sectionId: "aws-security-and-compliance" },
  { id: "aws-iam-and-access", name: "IAM and access management", sectionId: "aws-security-and-compliance" },
  { id: "aws-security-services", name: "Security services and resources", sectionId: "aws-security-and-compliance" },
  { id: "aws-deployment-and-operations", name: "Deploying and operating in AWS", sectionId: "aws-technology-and-services" },
  { id: "aws-global-infrastructure", name: "Global infrastructure", sectionId: "aws-technology-and-services" },
  { id: "aws-compute", name: "Compute services", sectionId: "aws-technology-and-services" },
  { id: "aws-databases", name: "Database services", sectionId: "aws-technology-and-services" },
  { id: "aws-networking", name: "Networking services", sectionId: "aws-technology-and-services" },
  { id: "aws-storage", name: "Storage services", sectionId: "aws-technology-and-services" },
  { id: "aws-ai-ml-analytics", name: "AI, machine learning and analytics", sectionId: "aws-technology-and-services" },
  { id: "aws-other-services", name: "Integration, developer and other services", sectionId: "aws-technology-and-services" },
  { id: "aws-pricing-models", name: "Pricing models", sectionId: "aws-billing-pricing-and-support" },
  { id: "aws-billing-and-cost-tools", name: "Billing, budgets and cost tools", sectionId: "aws-billing-pricing-and-support" },
  { id: "aws-support-and-resources", name: "Support plans and technical resources", sectionId: "aws-billing-pricing-and-support" },
];

// ---------- All exams ----------

export interface ExamBlueprint {
  exam: Exam;
  sections: Section[];
  topics: Topic[];
}

/** Every exam the app knows, in the order they appear in the Exam menu. */
export const EXAMS: ExamBlueprint[] = [
  {
    exam: {
      id: "cdl",
      name: "Google Cloud Digital Leader",
      vendor: "Google Cloud",
      passNote: "Google does not publish a passing score. This estimate treats 80% as a safe target.",
    },
    sections: CDL_SECTIONS,
    topics: CDL_TOPICS,
  },
  {
    exam: {
      id: "aws-clf",
      name: "AWS Cloud Practitioner",
      vendor: "AWS",
      passNote:
        "The real exam has 65 questions in 90 minutes and needs a scaled score of 700 out of 1000. This estimate treats 80% as a safe target.",
    },
    sections: AWS_CLF_SECTIONS,
    topics: AWS_CLF_TOPICS,
  },
];

/** Questions saved before the app had more than one exam belong to this one. */
export const DEFAULT_EXAM_ID = EXAMS[0].exam.id;

const EXAM_KEY = "tutor.examId";

function activeBlueprint(): ExamBlueprint {
  let saved: string | null = null;
  try {
    saved = globalThis.localStorage?.getItem(EXAM_KEY) ?? null;
  } catch {
    // No saved choice available: use the first exam.
  }
  return EXAMS.find((entry) => entry.exam.id === saved) ?? EXAMS[0];
}

const active = activeBlueprint();

/** The exam chosen in the Exam menu. Everything on screen is about this exam only. */
export const EXAM: Exam = active.exam;
export const SECTIONS: Section[] = active.sections;
export const TOPICS: Topic[] = active.topics;

/** Switches to another exam. The page reloads so every screen starts fresh on that exam. */
export function switchExam(examId: string): void {
  if (examId === EXAM.id || !EXAMS.some((entry) => entry.exam.id === examId)) return;
  try {
    globalThis.localStorage?.setItem(EXAM_KEY, examId);
  } catch {
    return;
  }
  globalThis.location?.reload();
}

/** Which exam a question belongs to. */
export function examOf(question: { examId?: string; drill?: { examId: string } }): string {
  return question.examId ?? question.drill?.examId ?? DEFAULT_EXAM_ID;
}
