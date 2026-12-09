'use strict';

const { SECTIONS, sanitizeSection } = require('./sanitize');
const { autoChecks, repair } = require('./checks');
const { daysBetween } = require('./dates');

const MAX_ROUNDS = 2; // revision rounds after the first review
const MASTERMIND = 'Mastermind';
const WORKHORSE = 'Workhorse';
const ADVOCATE = "Devil's Advocate";
const SYSTEM = 'System';

const issueKey = (i) => i.code || `${i.section}|${i.problem.toLowerCase()}`;

function dedupe(issues) {
  const seen = new Set();
  return issues.filter((i) => {
    const k = issueKey(i);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function buildContext(input, today) {
  return {
    eventType: input.eventType,
    date: input.date,
    budget: input.budget,
    guests: input.guests,
    today,
    daysUntil: daysBetween(today, input.date),
    budgetPerGuest: Math.round(input.budget / input.guests),
    currency: 'INR',
  };
}

/**
 * Run the three-agent loop.
 *
 * engine = {
 *   mode,
 *   assign(ctx)                              -> { summary, tasks: [{ section, instruction }] }   (Mastermind)
 *   draft(ctx, task, feedback?, previous?)   -> section data                                    (Workhorse)
 *   review(ctx, sections, autoIssues)        -> { issues: [{ section, problem, fix }] }         (Devil's Advocate)
 * }
 */
async function runPipeline({ input, engine, today, maxRounds = MAX_ROUNDS }) {
  const ctx = buildContext(input, today);
  const log = [];
  const say = (agent, round, text) => log.push({ agent, round, text });

  // 1. Mastermind breaks the work down and assigns it.
  const assignment = await engine.assign(ctx);
  say(MASTERMIND, 0, assignment.summary);
  for (const t of assignment.tasks) say(MASTERMIND, 0, `Assigned "${t.section}" to the Workhorse: ${t.instruction}`);

  // 2. Workhorse completes each task (in parallel, the tasks are independent).
  const sections = {};
  const drafts = await Promise.all(assignment.tasks.map((t) => engine.draft(ctx, t)));
  assignment.tasks.forEach((t, i) => {
    sections[t.section] = sanitizeSection(t.section, drafts[i], ctx);
    say(WORKHORSE, 0, `Finished the ${t.section}: ${sections[t.section].length} items.`);
  });

  // 3. Devil's Advocate reviews; Workhorse revises; repeat.
  const everFound = new Set();
  let round = 0;
  let issues = [];

  for (;;) {
    const auto = autoChecks(sections, ctx);
    const reviewed = await engine.review(ctx, sections, auto);
    issues = dedupe([...auto, ...(reviewed.issues || [])]);
    issues.forEach((i) => everFound.add(issueKey(i)));

    if (issues.length === 0) {
      say(ADVOCATE, round, round === 0 ? 'Checked everything. No problems found, plan approved.' : 'All problems are fixed. Plan approved.');
      break;
    }

    say(
      ADVOCATE,
      round,
      round >= maxRounds
        ? `Found ${issues.length} problem(s) still open after ${maxRounds} revision rounds.`
        : `Found ${issues.length} problem(s) and sent the work back.`,
    );
    issues.forEach((i) => say(ADVOCATE, round, `[${i.section}] ${i.problem}`));

    if (round >= maxRounds) break;
    round += 1;

    const bySection = {};
    for (const i of issues) (bySection[i.section] = bySection[i.section] || []).push(i);
    const targets = Object.keys(bySection).filter((s) => SECTIONS.includes(s));
    if (targets.length === 0) break;

    targets.forEach((s) => say(WORKHORSE, round, `Revising the ${s} to fix ${bySection[s].length} problem(s).`));
    const revised = await Promise.all(
      targets.map((s) => {
        const task = assignment.tasks.find((t) => t.section === s);
        return engine.draft(ctx, task, bySection[s], sections[s]);
      }),
    );
    targets.forEach((s, i) => {
      sections[s] = sanitizeSection(s, revised[i], ctx);
    });
  }

  // 4. Anything still wrong after the last round is repaired by code, or reported honestly.
  let unresolved = [];
  if (issues.length > 0) {
    const fixes = repair(sections, ctx);
    fixes.forEach((f) => say(SYSTEM, round, f));
    const stillAuto = autoChecks(sections, ctx);
    const stillAdvocate = issues.filter((i) => i.source !== 'auto');
    unresolved = dedupe([...stillAuto, ...stillAdvocate]);
    if (unresolved.length) say(SYSTEM, round, `${unresolved.length} issue(s) could not be fully resolved, listed below the plan.`);
  }

  return {
    mode: engine.mode,
    input: ctx,
    summary: assignment.summary,
    plan: { schedule: sections.schedule, budget: sections.budget, checklist: sections.checklist },
    log,
    stats: {
      issuesFound: everFound.size,
      issuesFixed: Math.max(0, everFound.size - unresolved.length),
      revisionRounds: round,
    },
    unresolved: unresolved.map(({ section, problem, fix }) => ({ section, problem, fix })),
  };
}

module.exports = { runPipeline, buildContext, MAX_ROUNDS };
