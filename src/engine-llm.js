'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { SECTIONS, clean } = require('./sanitize');

const PROMPT_DIR = path.join(__dirname, '..', 'prompts');
const readPrompt = (name) => fs.readFileSync(path.join(PROMPT_DIR, name), 'utf8');

const DEFAULT_INSTRUCTIONS = {
  schedule: 'Create the run-of-show for the event day, from setup to wrap-up.',
  budget: 'Split the total budget across sensible categories, including a contingency reserve.',
  checklist: 'List the preparation tasks with due dates between today and the event date.',
};

/** Engine that uses an LLM for all three agents. Prompts live in /prompts. */
function createLlmEngine(llm) {
  const prompts = {
    mastermind: readPrompt('mastermind.md'),
    workhorse: readPrompt('workhorse.md'),
    advocate: readPrompt('devils-advocate.md'),
  };

  return {
    mode: 'live',

    async assign(ctx) {
      const out = await llm.generateJson({ system: prompts.mastermind, user: JSON.stringify({ event: ctx }) });
      const given = Array.isArray(out && out.tasks) ? out.tasks : [];
      const tasks = SECTIONS.map((section) => {
        const match = given.find((t) => t && t.section === section);
        return { section, instruction: clean(match && match.instruction, 300) || DEFAULT_INSTRUCTIONS[section] };
      });
      return { summary: clean(out && out.summary, 300) || 'Planning the schedule, budget and checklist.', tasks };
    },

    async draft(ctx, task, feedback = [], previous = null) {
      const payload = {
        event: ctx,
        task,
        reviewerFeedback: feedback.map(({ problem, fix }) => ({ problem, fix })),
        previousDraft: previous,
      };
      return llm.generateJson({ system: prompts.workhorse, user: JSON.stringify(payload) });
    },

    async review(ctx, sections, autoIssues) {
      const payload = {
        event: ctx,
        plan: sections,
        automatedFindings: autoIssues.map(({ section, problem }) => ({ section, problem })),
      };
      const out = await llm.generateJson({ system: prompts.advocate, user: JSON.stringify(payload) });
      const list = Array.isArray(out && out.issues) ? out.issues : [];
      const issues = list
        .map((i) => ({
          section: clean(i && i.section, 20).toLowerCase(),
          problem: clean(i && i.problem, 300),
          fix: clean(i && i.fix, 300),
          source: 'devil',
        }))
        .filter((i) => SECTIONS.includes(i.section) && i.problem)
        .slice(0, 6);
      return { issues };
    },
  };
}

module.exports = { createLlmEngine };
