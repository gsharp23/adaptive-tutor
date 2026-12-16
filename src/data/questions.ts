// Sample questions copied from the design file.
// Exam level questions have IDs like Q-0142. Step-down questions have IDs like S-0142a
// and point back to the exam question that triggered them through parentId.
import type { Question } from "../types";

export const QUESTIONS: Question[] = [
  {
    id: "Q-0142",
    type: "exam",
    sectionId: "infrastructure-and-app-modernization",
    topicId: "compute-options",
    difficulty: 2,
    parentId: null,
    text: "A retailer wants to move a legacy inventory app to Google Cloud quickly. The app needs a specific operating system version and full control of the server, and the team cannot change the code. Which service fits best?",
    options: [
      {
        text: "Cloud Run",
        why: "Cloud Run runs containers. The app would need to be containerized, and you do not control the operating system.",
      },
      {
        text: "App Engine",
        why: "App Engine is a managed platform that chooses the runtime for you, so it does not give full server control.",
      },
      {
        text: "Compute Engine",
        why: "Compute Engine provides virtual machines where you choose and manage the operating system, so the app can move as is.",
      },
      {
        text: "Cloud Functions",
        why: "Cloud Functions runs small event-driven pieces of code, not a full legacy application.",
      },
    ],
    correct: [2],
    source: {
      title: "Compute Engine overview",
      url: "https://cloud.google.com/compute/docs/overview",
    },
    tutorHint:
      'Look at the control the scenario asks for. "Full control of the server" and "cannot change the code" both point to moving the app onto virtual machines as is.',
    status: "active",
  },
  {
    id: "S-0142a",
    type: "stepdown",
    sectionId: "infrastructure-and-app-modernization",
    topicId: "compute-options",
    difficulty: 1,
    parentId: "Q-0142",
    text: "Which option lets you choose and manage the operating system?",
    options: [
      {
        text: "Compute Engine",
        why: "Compute Engine is the only option here where you manage the OS.",
      },
      {
        text: "Cloud Functions",
        why: "",
      },
    ],
    correct: [0],
    source: null,
    tutorHint: "",
    status: "active",
  },
  {
    id: "S-0142b",
    type: "stepdown",
    sectionId: "infrastructure-and-app-modernization",
    topicId: "compute-options",
    difficulty: 1,
    parentId: "Q-0142",
    text: "What do you give Cloud Run to run?",
    options: [
      {
        text: "A container",
        why: "Cloud Run takes a container and runs it without servers for you to manage.",
      },
      {
        text: "A virtual machine image",
        why: "",
      },
      {
        text: "A physical server",
        why: "",
      },
    ],
    correct: [0],
    source: null,
    tutorHint: "",
    status: "active",
  },
  {
    id: "S-0142c",
    type: "stepdown",
    sectionId: "infrastructure-and-app-modernization",
    topicId: "compute-options",
    difficulty: 1,
    parentId: "Q-0142",
    text: "Which option asks the least management from you?",
    options: [
      {
        text: "Compute Engine",
        why: "",
      },
      {
        text: "Google Kubernetes Engine",
        why: "",
      },
      {
        text: "Cloud Functions",
        why: "Cloud Functions runs one function per event. Google manages everything else.",
      },
    ],
    correct: [2],
    source: null,
    tutorHint: "",
    status: "active",
  },
  {
    id: "Q-0187",
    type: "exam",
    sectionId: "data-transformation",
    topicId: "databases-pick-the-right-one",
    difficulty: 2,
    parentId: null,
    text: "A global bank is building a payments ledger. It needs a relational database with strong consistency across several regions and room to grow without limits. Which product should it choose?",
    options: [
      {
        text: "Cloud SQL",
        why: "Cloud SQL is relational but built for regional workloads, not unlimited global scale.",
      },
      {
        text: "Bigtable",
        why: "Bigtable scales well but is a NoSQL wide-column database, not relational.",
      },
      {
        text: "Spanner",
        why: "Spanner is relational, strongly consistent across regions, and scales horizontally.",
      },
      {
        text: "Firestore",
        why: "Firestore is a NoSQL document database for app data.",
      },
    ],
    correct: [2],
    source: {
      title: "Spanner overview",
      url: "https://cloud.google.com/spanner/docs/overview",
    },
    tutorHint:
      "Split it into two checks. First: relational or not? Then: one region or many? Only one relational product is built for many regions.",
    status: "active",
  },
  {
    id: "Q-0209",
    type: "exam",
    sectionId: "cloud-operations",
    topicId: "cost-management",
    difficulty: 2,
    parentId: null,
    text: "A media company runs the same set of virtual machines all day, every day. Finance asks for lower monthly costs without hurting performance. Which two actions help most?",
    options: [
      {
        text: "Buy committed use discounts",
        why: "Committing to steady usage for one or three years lowers the price of predictable workloads.",
      },
      {
        text: "Apply rightsizing recommendations",
        why: "Rightsizing finds machines that are larger than needed, so you pay only for what you use.",
      },
      {
        text: "Move all storage to multi-region buckets",
        why: "Multi-region storage improves availability but usually costs more.",
      },
      {
        text: "Upgrade every VM to a larger machine type",
        why: "Larger machines raise costs and do not answer the request.",
      },
    ],
    correct: [0, 1],
    source: {
      title: "Committed use discounts",
      url: "https://cloud.google.com/docs/cuds",
    },
    tutorHint:
      'The key words are "same set" and "all day, every day". Predictable usage is what discounts reward. Then ask which option removes waste.',
    status: "active",
  },
  {
    id: "Q-0031",
    type: "exam",
    sectionId: "digital-transformation",
    topicId: "shared-responsibility",
    difficulty: 1,
    parentId: null,
    text: "A healthcare startup runs its patient portal on Compute Engine. An auditor asks who is responsible for installing security patches on the guest operating system.",
    options: [
      {
        text: "Google",
        why: "Google secures the physical infrastructure and the hypervisor, not the guest OS on your VMs.",
      },
      {
        text: "The startup",
        why: "With infrastructure as a service, the customer manages the guest operating system, including patches.",
      },
      {
        text: "Google and the startup equally",
        why: "Responsibility is shared overall, but each layer has one owner. The guest OS belongs to the customer.",
      },
      {
        text: "The internet service provider",
        why: "The internet provider has no role in managing your virtual machines.",
      },
    ],
    correct: [1],
    source: {
      title: "Shared responsibility and shared fate",
      url: "https://cloud.google.com/architecture/framework/security/shared-responsibility-shared-fate",
    },
    tutorHint:
      "The more managed the service, the more Google handles. Compute Engine is the least managed option, so the customer owns the OS.",
    status: "active",
  },
  {
    id: "Q-0166",
    type: "exam",
    sectionId: "artificial-intelligence",
    topicId: "prebuilt-ai-apis",
    difficulty: 1,
    parentId: null,
    text: "An insurance firm receives thousands of scanned claim forms each week and wants to pull out names, dates, and amounts automatically. It has no machine learning team. What should it use?",
    options: [
      {
        text: "Train a custom model in Vertex AI",
        why: "Custom training needs ML skills and labeled data the firm does not have.",
      },
      {
        text: "Document AI",
        why: "Document AI is a prebuilt service that extracts structured fields from documents.",
      },
      {
        text: "BigQuery ML",
        why: "BigQuery ML builds models on data already in tables, not on scanned images.",
      },
      {
        text: "Looker",
        why: "Looker is for dashboards and reporting, not document extraction.",
      },
    ],
    correct: [1],
    source: {
      title: "Document AI overview",
      url: "https://cloud.google.com/document-ai/docs/overview",
    },
    tutorHint:
      '"No machine learning team" is the clue. Look for a prebuilt option that already understands documents.',
    status: "active",
  },
];
