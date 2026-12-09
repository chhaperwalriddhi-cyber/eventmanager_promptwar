Event Manager AI

Three AI agents plan your event: a schedule, a budget split and a checklist, with built-in error checking.

Live demo: <PASTE_DEPLOYED_URL>
Repository: <PASTE_GITHUB_REPO_URL>
LinkedIn post: <PASTE_LINKEDIN_POST_URL>
Built for: PromptWars x Syntax Squad (Hack2skill), 9 December 2026

Chosen vertical

<PASTE THE EXACT VERTICAL / PERSONA FROM THE CHALLENGE PAGE>

<One or two sentences on who this persona is and what they need, e.g. a busy organiser who needs a reliable event plan quickly.>

Problem

Planning an event means juggling the schedule, budget and tasks, and mistakes are easy to miss.

Solution overview

A web app where the user enters the event type, date, budget and number of guests. Three AI agents then collaborate to produce a schedule, a budget split and a checklist.

Agent	Role
Mastermind	Breaks the event down into tasks and assigns each one
Workhorse	Completes each assigned task (schedule, budget split, checklist)
Devil's Advocate	Reviews the work, finds mistakes and sends it back for revision
Approach and logic
The user submits the form. Input is validated (see Security).
Mastermind splits the work into tasks using the user's context (event type, days until the event, budget per guest, guest count).
Workhorse completes each task.
Devil's Advocate checks for: budget not adding up to the total, timeline conflicts, tasks scheduled after the event date, missing essentials for the event type, and unrealistic per-guest costs.
If problems are found, the work is sent back to Workhorse. This repeats up to <N> rounds, then the best result is returned.
The final plan is shown with the issues that were found and fixed.

Decision logic based on user context:

<e.g. Fewer than 7 days to the event leads to a compressed checklist with urgent items first>
<e.g. Low budget per guest leads to cost-saving suggestions and a smaller catering share>
<e.g. Large guest count adds venue capacity, safety and staffing items>
<e.g. Event type changes the budget categories and checklist items>
<!-- Add an architecture diagram or screenshots here -->
How the solution works
Frontend form posts to <ENDPOINT, e.g. POST /api/plan>.
The backend runs the agent loop and calls the AI model.
The backend validates the result (budget sums exactly to the total, dates are valid).
The response is rendered as a schedule, a budget table and a checklist, plus the agent review log.
Assumptions
<e.g. Budget is in INR and is the total, not per guest>
<e.g. Event date must be today or later>
<e.g. Plans are suggestions; real vendor prices vary>
<e.g. Single-day event unless stated otherwise>
Tech stack
Frontend: <e.g. HTML/CSS/JS, React>
Backend: <e.g. Node.js + Express, Python + Flask>
AI model / API: <e.g. Gemini, Claude>
Deployment: <e.g. Render, Vercel, Cloud Run>
Code quality
<e.g. Separate modules for agents, validation and routes>
<e.g. Prompts kept in the prompts/ folder, not hard-coded>
<e.g. Small, single-purpose functions with comments where logic is not obvious>
Security
API key is read from an environment variable and never committed (.env is in .gitignore; .env.example has placeholders only).
Server-side validation of all inputs (type, range, length, date format).
<e.g. Rate limiting on the API endpoint>
<e.g. Model output is escaped before being rendered, to prevent XSS>
<e.g. Errors do not leak internal details>
Efficiency
<e.g. Capped number of review rounds to limit API calls>
<e.g. Structured JSON output to reduce tokens>
<e.g. Calls run in parallel where tasks are independent>
Testing
<e.g. Unit tests for budget validation and date logic>
<e.g. Tests for input validation edge cases (0 guests, negative budget, past date)>
Run tests with: <npm test | pytest>
Manual test cases: <list 2 to 3 example inputs and the expected behaviour>
Accessibility
<e.g. Semantic HTML with labelled form fields>
<e.g. Keyboard navigable, visible focus states>
<e.g. Sufficient colour contrast, responsive layout>
<e.g. ARIA live region for loading and agent progress updates>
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

Challenges and future improvements
<What went wrong and how you fixed it>
<What you would add with more time>
Author

<riddhi chhaperwal> | LinkedIn https://www.linkedin.com/in/riddhi-chhaparwal-a40668390/ | GitHub https://github.com/chhaperwalriddhi-cyber/eventmanager_promptwar

Built for PromptWars x Syntax Squad, powered by Hack2skill. #PromptWars #SyntaxSquad #VibeCoding #BuildWithAI #Hack2skill



