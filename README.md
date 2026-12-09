# eventmanager_promptwar
Event Manager AI  Three AI agents plan your event: a schedule, a budget split and a checklist, with built-in error checking.
Event Manager AI

Three AI agents plan your event: a schedule, a budget split and a checklist, with built-in error checking.

Live demo: <PASTE_DEPLOYED_URL>
Repository: <PASTE_GITHUB_REPO_URL>
LinkedIn post: <PASTE_LINKEDIN_POST_URL>
Built for: PromptWars x Syntax Squad (Hack2skill), 9 December 2026

Problem

Planning an event means juggling the schedule, budget and tasks, and mistakes are easy to miss.

Solution

A web app where the user enters:

Event type
Date
Budget
Number of guests

Three AI agents then collaborate to produce a complete event plan:

Agent	Role
Mastermind	Breaks the event down into tasks and assigns each one
Workhorse	Completes each assigned task (schedule, budget split, checklist)
Devil's Advocate	Reviews the work, finds mistakes and sends it back for revision
How it works
User submits the form.
Mastermind splits the work into tasks and assigns them.
Workhorse completes each task.
Devil's Advocate checks the output (budget totals, timeline conflicts, missing items, realism per guest).
If problems are found, the work goes back to Workhorse. This repeats up to <N> rounds.
The final schedule, budget and checklist are shown, along with the issues that were found and fixed.
<!-- Add an architecture diagram or screenshot here -->
Features
<FEATURE_1>
<FEATURE_2>
<FEATURE_3>
Live view of the agent conversation and the review rounds
Budget validation so the split always adds up to the total
Tech stack
Frontend: <e.g. HTML/CSS/JS, React>
Backend: <e.g. Node.js + Express, Python + Flask>
AI model / API: <e.g. Gemini, Claude>
Deployment: <e.g. Render, Vercel, Cloud Run>
How it was built

Built during the PromptWars build window using <AI_TOOL_USED>.

<Step 1: e.g. defined the three agent roles and their prompts>
<Step 2: e.g. built the form and API endpoint>
<Step 3: e.g. added the review/revision loop>
<Step 4: e.g. added budget validation and polished the UI>
<Step 5: deployed and tested>
Key prompts

The full prompts are in the prompts/ folder.

Mastermind
<PASTE PROMPT>
Workhorse
<PASTE PROMPT>
Devil's Advocate
<PASTE PROMPT>
Prompts used to build the app
<PASTE KEY BUILD PROMPTS>
Run locally
bash
# 1. Clone
git clone <REPO_URL>
cd <REPO_FOLDER>

# 2. Install
<npm install | pip install -r requirements.txt>

# 3. Set environment variables (never commit your key)
cp .env.example .env
# edit .env and add your API key

# 4. Start
<npm start | python app.py>

Then open http://localhost:<PORT>.

Environment variables
Variable	Description
<API_KEY_NAME>	API key for the AI model
Example

Input: <e.g. Birthday party, 20 Dec 2026, Rs 50,000, 40 guests>

Output: <short description or screenshot of the schedule, budget and checklist>

Challenges and learnings
<What went wrong and how you fixed it>
<What you would improve with more time>
Future improvements
<Idea 1>
<Idea 2>
Author

<YOUR NAME> | LinkedIn | GitHub

Built for PromptWars x Syntax Squad, powered by Hack2skill. #PromptWars #SyntaxSquad #VibeCoding #BuildWithAI #Hack2skill
