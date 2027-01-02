// Stable section order. Append experiments so existing progress bits retain their meaning.
export const decks = {
  wire: [
    "API connections",
    {
      request: [
        "Ask for a release",
        "Which reply can populate the page?",
        "No song|Missing ID|404 error",
        "Song 7|GET /7|Title received",
        "Song 8|GET /8|New title",
      ],
      database: [
        "Database records",
        "Can two deliveries leave one row?",
        "First order|Insert|1 row",
        "Repeat|Insert|2 rows",
        "Repeat|Match ID|1 row",
      ],
      auth: [
        "Sign-in and access",
        "Who should be allowed to edit?",
        "Guest|Sign in|Blocked",
        "Member|Read only|Blocked",
        "Owner|Edit role|Saved",
      ],
      payments: [
        "Payment confirmation",
        "When can the studio begin work?",
        "Cart|Open form|Pending",
        "Return|Check status|Pending",
        "Paid event|Verify order|Confirmed",
      ],
    },
  ],
  flow: [
    "Automation",
    {
      automation: [
        "Automatic handoffs",
        "Remove a duplicate reminder.",
        "2 events|Send both|2 messages",
        "2 events|Match ID|1 message",
        "2 events|Pause|0 messages",
      ],
      deploy: [
        "Publish an update",
        "How do you recover a broken page?",
        "Test build|Preview|Old live site",
        "Publish|Bad link|Broken site",
        "Roll back|Prior build|Restored",
      ],
      research: [
        "Check a claim",
        "Which evidence supports a decision about mobile speed?",
        "Opinion|Untested|Unknown",
        "Laptop|Fast|Phone unclear",
        "Phone|3 trials|Times logged",
      ],
    },
  ],
  machine: [
    "AI tools",
    {
      mcp: [
        "Connect an AI tool",
        "MCP gives an assistant a shared way to find and call tools. Which permission is enough to check a time?",
        "No tools|Ask for time|No access",
        "Calendar|Read slots|3 pm open",
        "Calendar|Write access|Extra risk",
      ],
      agent: [
        "Review an AI action",
        "Where would you put a human check?",
        "Brief|Draft reply|Private",
        "Draft|Ask owner|Waiting",
        "Approved|Send once|Delivered",
      ],
      local: [
        "Local AI",
        "What leaves the computer in each setup?",
        "Cloud|Send prompt|Remote reply",
        "Local|Offline model|Local reply",
        "Local|Web search|Query sent",
      ],
    },
  ],
  screen: [
    "Web design",
    {
      bug: [
        "Repair a button",
        "Can a visitor reach the song?",
        "Broken link|404",
        "Wrong link|Bio",
        "Fixed link|Play song",
      ],
      mobile: [
        "Fit a phone",
        "Keep the action visible as the screen narrows.",
        "Desktop|Listen",
        "Fixed width|Listen",
        "Flexible|Listen",
      ],
      speed: [
        "Page speed",
        "At 1 MB per second, how long until the cover loads?",
        "6 MB|6 seconds",
        "2 MB|2 seconds",
        "0.5 MB|0.5 seconds",
      ],
      seo: [
        "Search previews",
        "Which title tells you who released the track?",
        "Untitled|Page",
        "Home|Artist site",
        "Artist name|New single",
      ],
      artist: [
        "Artist homepage",
        "Give a new listener a clear first move.",
        "Biography|Read more",
        "Single|Stream",
        "Tour|Get tickets",
      ],
      dns: [
        "Point a domain",
        "Which destination should your address open?",
        "No record|Unavailable",
        "Old host|Old site",
        "New host|New site",
      ],
      checkout: [
        "Finish a sale",
        "Where did the buyer stop?",
        "Cart|Pay",
        "Payment|Confirm",
        "Receipt|Download",
      ],
      access: [
        "Keyboard access",
        "Can you see which control has focus?",
        "Hidden|Play",
        "Outline|Play",
        "Next|Buy",
      ],
    },
  ],
  studio: [
    "Audio production",
    {
      record: [
        "Recording level",
        "Leave room for the loudest phrase.",
        "Quiet",
        "Headroom",
        "Overloaded",
      ],
      mix: [
        "Mix balance",
        "Where does the lead sit against a steady backing?",
        "Behind",
        "Even",
        "Forward",
      ],
      master: [
        "Master output",
        "Can you raise the level without flattening peaks?",
        "Low",
        "Raised",
        "Clipped",
      ],
      eq: [
        "Equalization",
        "Which setting pulls the bass back?",
        "Flat",
        "Bass cut",
        "Bass lift",
      ],
      compress: [
        "Compression",
        "Compare the loud hits with the quiet ones.",
        "Bypass",
        "Gentle",
        "Heavy",
      ],
      pitch: [
        "Pitch and speed",
        "Hear how playback speed changes pitch.",
        "Original",
        "Slower",
        "Faster",
      ],
      layers: [
        "Layer a voice",
        "How does a delayed copy affect the lead?",
        "Single",
        "Double",
        "Echo",
      ],
      arrange: [
        "Arrange a section",
        "Where should the full rhythm enter?",
        "Intro",
        "Halfway",
        "Final hit",
      ],
      sound: [
        "Sound design",
        "Which filter leaves the top end darkest?",
        "Open",
        "Soft",
        "Dark",
      ],
    },
  ],
  frame: [
    "Visual direction",
    {
      grade: [
        "Color grade",
        "How does the same shot feel in a different palette?",
        "Neutral",
        "Cool",
        "Warm",
      ],
      cover: [
        "Cover layers",
        "Find a legible title against the photo.",
        "Photo",
        "Title",
        "Shadow",
      ],
      edit: [
        "Edit timeline",
        "Which cut reveals the face first?",
        "Wide",
        "Detail",
        "Reveal",
      ],
      motion: [
        "Motion frames",
        "Scrub through a title entrance.",
        "Start",
        "Middle",
        "End",
      ],
      light: [
        "Light and shadow",
        "Where do the highlights lose detail?",
        "Natural",
        "Low key",
        "Bright",
      ],
      retouch: [
        "Skin texture",
        "Look closely at detail as smoothing increases.",
        "Original",
        "Subtle",
        "Soft",
      ],
      compose: [
        "Composition",
        "Where does your eye land after a crop?",
        "Wide",
        "Center",
        "Close",
      ],
      brand: [
        "Type direction",
        "Which treatment fits a quiet release?",
        "Photo",
        "Editorial",
        "Bold",
      ],
    },
  ],
  plan: [
    "Creative business",
    {
      scope: [
        "Price the work",
        "At a sample $50 per hour, what does another revision cost?",
        "2 hours|1 pass|$100",
        "3 hours|2 passes|$150",
        "4 hours|3 passes|$200",
      ],
      handoff: [
        "Deliver a project",
        "Can another person reopen the work?",
        "Export|One file|View only",
        "Sources|No assets|Files missing",
        "Archive|Test reopen|Editable",
      ],
    },
  ],
} as const;
export type Lab = keyof typeof decks;
export const labs = Object.entries(decks).map(([id, [title, items]]) => ({
  id,
  title,
  sections: Object.values(items).map((v) => v[0]),
}));
export function scenes(id: Lab) {
  return Object.entries(decks[id][1]) as [string, readonly string[]][];
}
export const allScenes = labs.flatMap((l) =>
  scenes(l.id as Lab).map(([key, info], index) => ({
    key,
    info,
    index,
    id: l.id as Lab,
  })),
);
export type Scene = (typeof allScenes)[number];

// A short explanation to carry into a different project.
export const takeaways: Record<string, string> = {
  request:
    "An API is a set of rules for asking another app for something. A song ID tells the other app which release to send back.",
  database:
    "Give each order a unique ID. When a receipt arrives twice, matching that ID lets the system keep a single order.",
  auth: "Signing in identifies the visitor. A separate permission check decides whether they can change the page.",
  payments:
    "A buyer can return to a page before a payment settles. Check the order, amount and payment status before delivery.",
  automation:
    "Each incoming event can trigger a message. Remembering which event was handled prevents a second reminder.",
  deploy:
    "A preview lets you test the new site while visitors see the old one. Keep the last working version ready to restore.",
  research:
    "Choose a test that matches the claim. Repeat it on the target phone and record the network conditions.",
  mcp: "The Model Context Protocol lets an assistant discover and call tools. A tool that only reads openings is enough to answer a scheduling question.",
  agent:
    "An agent can act through connected tools. An approval step lets someone check the recipient and wording before a reply leaves.",
  local:
    "Running a model on your computer keeps the calculation there. A connected search tool can still send a query outside.",
  bug: "A working link needs the right destination. Follow the button all the way to playback when testing a repair.",
  mobile:
    "A fixed offset can push a button off a narrow screen. Let the layout adapt to the available width.",
  speed:
    "Divide file size by transfer speed to estimate download time. A smaller image needs less time on the same connection.",
  seo: "A descriptive page title gives search engines a useful label and helps listeners recognize the release.",
  artist:
    "The first button tells a fan what to do next. Match it to the goal of the current campaign.",
  dns: "A domain record points visitors to a host. Check where the name resolves after moving a site.",
  checkout:
    "Each screen should make the next step clear. After payment the buyer needs a receipt and access to the purchase.",
  access:
    "A visible focus outline helps someone using Tab see what Enter will activate.",
  record:
    "Leave space between your strongest peak and the maximum level. Turning down a clipped recording later cannot restore lost detail.",
  mix: "The gold bars show the lead against a steady blue backing. Moving one fader changes what draws attention.",
  master:
    "Louder peaks can hit the ceiling and flatten. Compare at matched listening levels before choosing a master.",
  eq: "An equalizer changes the balance between frequencies. The low shelf here adjusts bass around 250 Hz.",
  compress:
    "A compressor turns down peaks above a threshold. Listen for whether loud phrases still stand out from the quiet ones.",
  pitch:
    "Slower playback lowers pitch and stretches time. Independent pitch correction uses a different process.",
  layers:
    "A close copy thickens a line. A longer delay separates it into a distinct echo.",
  arrange:
    "Watch the blue part enter beneath the gold lead. Saving a layer for later can make the next section feel bigger.",
  sound:
    "A low-pass filter reduces the bright upper frequencies. Lowering the cutoff leaves a darker sound.",
  grade:
    "A color grade changes the palette across a shot. Compare skin and background before committing to the look.",
  cover:
    "The shadow sits between the photo and the title. It lets light letters read across a busy image.",
  edit: "An edit chooses what the viewer knows next. Change the order of a wide shot and a detail and the reveal changes.",
  motion:
    "Two positions define the start and end of a move. The middle frame shows where the title travels.",
  light:
    "Brightening the whole image can wash out detail. Watch the brightest areas as well as the face.",
  retouch:
    "Global smoothing softens edges everywhere. A selective retouch would preserve eyes and hair.",
  compose:
    "Cropping changes the amount of space around a subject. Check what leaves the frame as you move closer.",
  brand:
    "Letter weight and shape change how the same photo feels. Try the title at thumbnail size.",
  scope:
    "Estimate each revision in hours and multiply by the rate. These numbers are practice examples.",
  handoff:
    "An editable file may depend on external assets. Reopen the package in a clean folder to test what travels.",
};
