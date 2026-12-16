// The exam blueprint: sections with their exam weights, and the topics in each section.
// Adding another exam later means adding another blueprint like this one.
import type { Exam, Section, Topic } from "../types";

export const EXAM: Exam = {
  id: "cdl",
  name: "Google Cloud Digital Leader",
  vendor: "Google Cloud",
};

export const SECTIONS: Section[] = [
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

export const TOPICS: Topic[] = [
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
