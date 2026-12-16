// Plain-language explanations shown in step 1 of a step-down, by topic.
export const TOPIC_EXPLANATIONS: Record<string, string[]> = {
  "compute-options": [
    "Each compute option is a different answer to one question: how much of the server do you want to manage?",
    "Compute Engine gives you virtual machines. You pick and manage the operating system. Google Kubernetes Engine runs groups of containers. Cloud Run runs a single container for you with no servers to manage. Cloud Functions runs one small function when an event happens.",
    'On the exam, words like "full control" or "no code changes" point to Compute Engine. Words like "no servers to manage" point to Cloud Run or Cloud Functions.',
  ],
};
