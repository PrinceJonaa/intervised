// The directory and checkout use the same slugs and authoritative catalog rates.
export const outcomes: Record<string, string[]> = {
  "Release music": [
    "recording-session",
    "mixing-and-mastering",
    "complete-song",
    "artwork",
    "music-video",
  ],
  "Build a website": [
    "artist-website",
    "landing-page",
    "dns-email-configuration",
    "website-maintenance",
  ],
  "Fix my website": [
    "website-bug-fix",
    "dns-email-configuration",
    "website-maintenance",
  ],
  "Sell online": ["api-integration", "artist-website", "website-bug-fix"],
  "Save time": [
    "ai-workflow-setup",
    "api-integration",
    "ai-agent-mcp-integration",
    "local-ai-setup",
  ],
  "Create photos or videos": [
    "portrait-photography",
    "short-form-video-editing",
    "on-location-filming",
    "music-video",
    "youtube-episode-editing",
    "ai-video-enhancement",
    "artwork",
  ],
  "Learn a skill": ["lessons", "technical-research"],
  "Help me decide": [
    "technical-research",
    "computer-troubleshooting",
    "lessons",
  ],
};
export const titles: Record<string, string> = {
  "api-integration": "Connect your apps",
  "ai-agent-mcp-integration": "Give AI access to tools",
  "ai-workflow-setup": "Automate a task",
  "technical-research": "Compare your options",
  "local-ai-setup": "Run AI on your computer",
  "dns-email-configuration": "Connect your domain and email",
  "landing-page": "Promote a launch",
  "computer-troubleshooting": "Fix my computer",
  "ai-video-enhancement": "Improve video quality",
};
export const packages: Record<string, string> = {
  commerce: "Build an artist store",
  checkout: "Fix my checkout",
  api: "Connect your apps",
  database: "Organize your information",
  auth: "Add accounts and sign-in",
  payments: "Accept online payments",
  automation: "Automate a task",
  "workspace-ai": "Set up an AI workspace",
  git: "Publish your website",
  dev: "Set up coding tools",
  mcp: "Connect AI to a tool",
  tool: "Build a custom AI tool",
  assistant: "Search your documents with AI",
  agent: "Automate work with AI",
  agents: "Test a team of AI assistants",
};
export const examples: Record<string, string> = {
  commerce: "Sell up to ten products from your artist website.",
  checkout: "Repair and test an existing payment connection.",
  api: "Let your website ask a music platform for your latest release and display the answer.",
  database:
    "Keep information like customer records or products in one searchable place.",
  auth: "Let visitors sign in to reach a private page.",
  payments: "Let people pay online and receive a payment update in your app.",
  mcp: "Let an assistant use a tool you approve, like a calendar.",
  automation: "When a form arrives, save the entry and alert your team.",
};
