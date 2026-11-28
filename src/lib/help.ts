// Help articles, shown at /help and linked from the help menu in the app.
// Each one describes the product as it is: check docs/CHANGELOG.md before
// changing a claim, and update the article when a feature changes.

export type HelpBlock =
  | { p: string }
  | { steps: string[] }
  | { list: string[] }
  | { h: string }
  | { note: string };

export type HelpArticle = {
  slug: string;
  title: string;
  summary: string;
  group: "Getting started" | "Daily work" | "Registers" | "Account";
  body: HelpBlock[];
};

export const HELP_ARTICLES: HelpArticle[] = [
  {
    slug: "set-up-your-workspace",
    title: "Set up your workspace",
    summary: "Sign up, start your first project and find your way around.",
    group: "Getting started",
    body: [
      { p: "A workspace holds your firm's projects, people and billing. Everyone you invite joins the same workspace." },
      { h: "Your first ten minutes" },
      {
        steps: [
          "Sign up with your work email and confirm it from the email we send.",
          "Name your workspace. Most firms use the company name.",
          "Start a first project. Pick Sample project to explore one that's already filled in, Template for a ready-made structure, or describe the project and let AI draft a plan you can edit.",
          "Invite your team, or skip this step and do it later from Members.",
        ],
      },
      { p: "Every new workspace gets a 14-day trial of every feature. No credit card is needed to start." },
      { h: "Finding your way around" },
      {
        list: [
          "The sidebar lists Home, My work, Inbox, Workload, Ask Forgeboard, Members, Billing and Settings, then your projects.",
          "Press Ctrl K (⌘ K on a Mac) to search tasks, comments, RFIs, submittals and documents across every project you can see.",
          "The bell in the top bar shows your notifications. Inbox lists all of them.",
          "If you belong to more than one workspace, switch between them at the top of the sidebar. You can create another workspace there too.",
        ],
      },
      { note: "Admins see a setup checklist on the workspace home until every step is done or it's dismissed." },
    ],
  },
  {
    slug: "invite-your-team",
    title: "Invite your team and outside guests",
    summary: "Roles, seats, and sharing a single project with a client or contractor.",
    group: "Getting started",
    body: [
      { h: "Invite people to the workspace" },
      {
        steps: [
          "Open Members in the sidebar and choose Invite people.",
          "Enter one or more email addresses, separated by commas.",
          "Pick the role for new people, then choose Send invites.",
        ],
      },
      { p: "Each invite is a single-use link that lasts 7 days. You can resend or cancel pending invites from the Members page. If email isn't set up for your workspace, the link is shown for you to copy and send yourself." },
      { h: "Roles" },
      {
        list: [
          "Owner: one per workspace. Handles billing and can delete the workspace.",
          "Admin: manages members and guests and can see usage. Only the owner can make someone an admin.",
          "Member: works on every project in the workspace.",
          "Guest: sees only the projects shared with them and can comment. Guests are free and don't take a seat.",
        ],
      },
      { h: "Seats" },
      { p: "The trial and Starter include 5 seats, Team 15 and Business 50. Pending invites hold a seat until they're accepted or canceled." },
      { h: "Share one project with a client or contractor" },
      {
        steps: [
          "Open the project and choose Share.",
          "Invite the guest by email, or add someone who's already a guest in the workspace.",
        ],
      },
      { note: "Only the project's manager (PM) or a workspace admin can share a project. The PM is the person who created it unless an admin picks someone else." },
    ],
  },
  {
    slug: "projects-views-and-templates",
    title: "Projects, views and templates",
    summary: "Plan work as a table, board, calendar or timeline, and save the filters you use.",
    group: "Daily work",
    body: [
      { p: "Create a project with New project in the sidebar. Start blank, from a template, or by describing the project for AI to draft." },
      { h: "Four ways to see the same tasks" },
      {
        list: [
          "Table: every task with its owner, status, priority and dates. Edit in place.",
          "Board: columns by status. Drag a card to move it.",
          "Calendar: tasks on their due dates.",
          "Timeline: bars from start to due date, with milestones and dependency arrows.",
        ],
      },
      { h: "Filters and saved views" },
      { p: "Filter by owner, status, priority, due date or section, search by text, hide done tasks, and sort by any column. Filters are kept in the page address, so a copied link opens the same view." },
      { p: "To keep a view, open the Views menu and save it. A view can be private or shared with everyone on the project." },
      { h: "Templates" },
      { p: "Built-in templates cover MEP design, structural design, site and civil, and new product introduction. On Business and during the trial you can also save any project as a template from the project menu. Dates are stored relative to the start, so a new project gets a sensible schedule." },
    ],
  },
  {
    slug: "dependencies-and-conflicts",
    title: "Dependencies, milestones and schedule conflicts",
    summary: "Link tasks that wait on each other and see when a date change breaks something.",
    group: "Daily work",
    body: [
      { p: "A dependency says one task can't start until another is finished. For example, installing the pumps waits on the purchase order for them." },
      { h: "Link two tasks" },
      {
        steps: [
          "Open the task that has to wait.",
          "Under Waits on, add the task it depends on. (Needed by shows the other direction.)",
        ],
      },
      { p: "Forgeboard refuses links that would make a loop, such as A waiting on B while B waits on A." },
      { h: "When a date moves" },
      { p: "If a task is set to start before a task it waits on is due, it's flagged as a conflict straight away. You'll see ⚠ Conflict in the table, an amber dashed arrow on the timeline, and a banner above the project views listing each one." },
      { note: "Conflicts are flagged, not fixed for you. Forgeboard doesn't move dates on its own. Dependencies are finish-to-start only, with no lag days." },
      { h: "Milestones" },
      { p: "Add milestones on the Milestones & Reviews tab. They show as diamonds on the timeline. Milestones are on every plan; dependencies are on Team, Business and the trial." },
    ],
  },
  {
    slug: "turn-minutes-into-tasks",
    title: "Turn meeting minutes into tasks",
    summary: "Have Forgeboard read minutes and propose tasks, decisions, risks and questions for you to approve.",
    group: "Daily work",
    body: [
      { p: "On a project's AI Notes tab, Forgeboard reads meeting notes and proposes the action items, decisions, risks and open questions it finds. Nothing is added until you approve it." },
      { h: "Read a document" },
      {
        steps: [
          "Open the project and go to the AI Notes tab.",
          "Choose Paste text and paste your notes, or choose From a file and drop in a PDF, Word document, saved email (.eml) or transcript (.txt, .vtt, .srt) up to 25 MB.",
          "Choose Extract with AI.",
          "Review the list. Untick anything you don't want, and fix owners or dates. Items that look like an existing task start unticked.",
          "Choose Save to project.",
        ],
      },
      { p: "Each task keeps the sentence it came from and the page number. From the task you can open the file at that page." },
      { h: "Plans and limits" },
      {
        list: [
          "Pasting text works on every plan. Reading files and email is on Team, Business and the trial.",
          "Each read counts as one AI run against your plan's monthly limit. Runs that fail or find nothing are given back.",
          "Scanned PDFs without a text layer can be read up to 100 pages and 20 MB.",
        ],
      },
      { note: "The reading is done by an AI model from Anthropic. Your text is used to answer your request and isn't used to train models." },
    ],
  },
  {
    slug: "rfi-log",
    title: "Keep an RFI log",
    summary: "Number, track and close requests for information, with days open recorded for you.",
    group: "Registers",
    body: [
      { p: "An RFI (request for information) is a formal question to the designer, the client or another party. The RFIs tab keeps every RFI on the project in one numbered log." },
      { h: "Create an RFI" },
      {
        steps: [
          "Open the project's RFIs tab and choose New RFI.",
          "Write the subject and question, set who has the ball in court (a teammate or a named outside party, such as the utility) and the date you need an answer by.",
          "Save. The RFI gets the next number for the project: RFI-001, RFI-002 and so on.",
        ],
      },
      { p: "Open questions from your meeting notes that don't have an RFI yet are listed at the top of the RFIs tab. Choose Create RFI on one to turn it into an RFI." },
      { h: "Status and days open" },
      { p: "An RFI moves from draft to open, answered and closed. Forgeboard records when each step happened. Days open counts from the day it leaves draft until it's answered or closed. RFIs past their required date are marked overdue." },
      { h: "In the side panel" },
      {
        list: [
          "Record the response.",
          "Attach drawings or sketches.",
          "Choose Add a follow-up task for work the answer creates. Linked tasks are listed on the RFI.",
        ],
      },
      { h: "Draft an RFI with AI" },
      { p: "Highlight a question in a document's text and choose Draft RFI from selection, or paste a passage into the New RFI form. AI fills in the subject, question, a suggested answer and references, and you edit before saving. This counts as one AI run." },
      { note: "RFIs are on Team, Business and the trial. Export the log from the RFIs tab as CSV or PDF." },
    ],
  },
  {
    slug: "submittal-log",
    title: "Track submittals and revisions",
    summary: "Log submittals, record the review action and keep every revision.",
    group: "Registers",
    body: [
      { p: "A submittal is a document a contractor or supplier sends for approval, such as shop drawings or equipment data. The Submittals tab keeps them in a numbered log." },
      { h: "Log a submittal" },
      {
        steps: [
          "Open the project's Submittals tab and choose New submittal.",
          "Fill in the spec section, who submitted it, the reviewer, and the received and due dates.",
          "Attach the submittal file.",
        ],
      },
      { h: "Review actions" },
      { p: "Record one of: approved, approved as noted, revise and resubmit, or rejected. After revise and resubmit or rejected, choose Log revision to start the next revision. The old revision is kept in the history." },
      { h: "Check a submittal against the spec with AI" },
      {
        steps: [
          "Attach the submittal as a PDF or Word file.",
          "Paste the spec section it should meet.",
          "AI lists each deviation (what's required, what was submitted, how serious, and the page) and anything missing.",
          "Tick the ones you agree with and add them to the review notes.",
        ],
      },
      { note: "Submittals are on Team, Business and the trial; the AI check needs Team or Business. Export the log from the Submittals tab as CSV or PDF." },
    ],
  },
  {
    slug: "design-reviews",
    title: "Run a design review",
    summary: "Log review comments, decide on each one, and close the review cleanly.",
    group: "Registers",
    body: [
      { p: "Use a design review for comments from a milestone review, such as the client's 60% comments." },
      {
        steps: [
          "Open the Milestones & Reviews tab and choose New review. Link it to a milestone if you like.",
          "Add each comment with Add a review comment, and give it an owner.",
          "Set each comment's disposition: incorporate, no change, rejected or deferred.",
          "Choose Close review once every comment has a disposition and every comment marked incorporate is done.",
        ],
      },
      { p: "Close review stays greyed out until the review is ready, and the review tells you what's left. A comment marked incorporate becomes a real task in the project views and in Workload. Until then, comments stay out of your task lists." },
      { h: "Decisions and risks" },
      { p: "The Decisions & Risks tab keeps what was agreed and why, risks with a severity, and open questions with an owner." },
      { note: "Milestones and design reviews are on every plan." },
    ],
  },
  {
    slug: "plans-and-billing",
    title: "Plans, billing and the trial",
    summary: "What each plan includes, what happens when a trial ends, and how to pay.",
    group: "Account",
    body: [
      { p: "Billing belongs to the workspace, and only its owner can pay or change the plan. Admins can see usage on the Billing page." },
      { h: "Plans" },
      {
        list: [
          "Starter, $79 a month: 5 seats, 300 AI runs a month, 5 GB of files.",
          "Team, $199 a month: 15 seats, 1,500 AI runs, 50 GB, plus RFIs, submittals, dependencies and reading files with AI.",
          "Business, $499 a month: 50 seats, 5,000 AI runs, 250 GB, plus Workload and custom templates.",
          "Paying yearly costs 10 times the monthly price, so two months are free.",
        ],
      },
      { h: "The trial" },
      { p: "New workspaces get 14 days with every feature, at Starter's limits (5 seats, 50 AI runs, 1 GB). The sidebar shows how many days are left." },
      { h: "Paying" },
      {
        steps: [
          "Open Billing in the sidebar.",
          "Pick a plan and monthly or yearly, then pay on Stripe's checkout page.",
          "Use Manage billing to update your card or download invoices.",
        ],
      },
      { h: "If a trial ends or a payment fails" },
      { p: "After a failed payment everything keeps working for a 7-day grace period. When a trial ends, a subscription is canceled, or the grace period runs out, the workspace becomes read-only: everyone can still see and export everything, but nothing can be changed until a plan is paid. Nothing is deleted." },
    ],
  },
  {
    slug: "export-your-data",
    title: "Export your data",
    summary: "Download a project, the whole workspace or a register, any time.",
    group: "Account",
    body: [
      { p: "Your data is yours. Exports work on every plan, including when a workspace is read-only." },
      {
        list: [
          "One project: on the project's Overview, choose Export this project as CSV.",
          "The whole workspace: in Settings, owners and admins can choose Export workspace (ZIP of CSV files). It includes tasks, comments, RFIs, submittals, milestones, reviews and dependencies.",
          "An RFI or submittal log: on the RFIs or Submittals tab, export the log as CSV for a spreadsheet or as PDF for the project file.",
        ],
      },
      { h: "Deleting a workspace" },
      { p: "The owner can delete a workspace from Settings by typing its name to confirm. Cancel the subscription first. Deleting can't be undone, so export first if you might need anything." },
    ],
  },
];

export function helpArticle(slug: string) {
  return HELP_ARTICLES.find((a) => a.slug === slug) ?? null;
}
