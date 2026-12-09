'use strict';

// Rule-based engine. Used when no API key is set, or as a fallback if the AI service is down.
// It follows the same three-agent interface so the rest of the app does not care which one runs.

const { addDays } = require('./dates');
const { fmtINR } = require('./format');
const { normalizeBudget } = require('./budget');
const { percentOf } = require('./sanitize');

function profileOf(eventType) {
  const t = eventType.toLowerCase();
  if (/wedding|engagement|reception|sangeet|mehendi|marriage/.test(t)) return 'wedding';
  if (/conference|corporate|seminar|workshop|meetup|hackathon|launch|summit|offsite|training/.test(t)) return 'corporate';
  if (/birthday|bday|anniversary|baby shower|party|farewell|reunion/.test(t)) return 'party';
  return 'general';
}

// [category, percent of budget, note]. Each list adds up to 100.
const BUDGET_WEIGHTS = {
  wedding: [
    ['Venue', 25, 'Hall or lawn, including setup time'],
    ['Catering', 30, 'Meals, snacks and beverages'],
    ['Decor & Flowers', 12, 'Stage, entrance and table decor'],
    ['Photography & Video', 10, 'Photographer, videographer and album'],
    ['Entertainment & Music', 8, 'DJ, band or live performers'],
    ['Attire & Styling', 5, 'Outfits, makeup and styling'],
    ['Invitations & Logistics', 3, 'Cards, transport and signage'],
    ['Contingency', 7, 'Reserve for surprises'],
  ],
  party: [
    ['Venue', 20, 'Space rental and setup'],
    ['Food & Beverages', 35, 'Meals, snacks and drinks'],
    ['Decor & Balloons', 10, 'Theme decor and lighting'],
    ['Entertainment', 12, 'Music, games or performers'],
    ['Cake & Desserts', 8, 'Cake and sweets'],
    ['Invitations & Favours', 5, 'Invites and return gifts'],
    ['Contingency', 10, 'Reserve for surprises'],
  ],
  corporate: [
    ['Venue & AV', 30, 'Hall, projector, sound and Wi-Fi'],
    ['Catering', 25, 'Meals, tea and coffee breaks'],
    ['Speakers & Content', 15, 'Speaker fees and travel'],
    ['Marketing & Registration', 10, 'Promotion and registration tooling'],
    ['Staffing & Security', 7, 'Event staff, security and first aid'],
    ['Printing & Swag', 5, 'Badges, signage and giveaways'],
    ['Contingency', 8, 'Reserve for surprises'],
  ],
  general: [
    ['Venue', 25, 'Space rental and setup'],
    ['Catering', 30, 'Food and beverages'],
    ['Decor', 12, 'Decor and lighting'],
    ['Entertainment', 10, 'Music and activities'],
    ['Logistics & Staff', 10, 'Transport, helpers and supplies'],
    ['Invitations & Marketing', 5, 'Invites and promotion'],
    ['Contingency', 8, 'Reserve for surprises'],
  ],
};

const SCHEDULES = {
  wedding: [
    ['08:00', 'Vendor setup and decor finishing', 'Final walkthrough with the decorator and caterer'],
    ['10:00', 'Getting ready and photography begins', 'Keep a shot list handy'],
    ['12:00', 'Guest arrival and welcome drinks', 'Greeters at the entrance'],
    ['13:00', 'Ceremony and rituals', 'Officiant confirms the timing in advance'],
    ['14:30', 'Lunch service', 'Serve in waves to avoid queues'],
    ['16:00', 'Family portraits and photos', 'Assign someone to gather each group'],
    ['18:00', 'Reception and entertainment', 'Sound check beforehand'],
    ['20:30', 'Dinner', 'Confirm dietary needs with the caterer'],
    ['22:30', 'Farewell and vendor wrap-up', 'Settle balances and collect belongings'],
  ],
  party: [
    ['15:00', 'Venue setup and decor', 'Balloons, banners and seating'],
    ['17:00', 'Vendors ready and sound check', 'Test music and lighting'],
    ['17:30', 'Guest arrival and welcome', 'Welcome drinks at the entrance'],
    ['18:30', 'Games and entertainment', 'Keep activities short and varied'],
    ['19:30', 'Cake cutting and photos', 'Keep the cake and candles ready'],
    ['20:00', 'Dinner and music', 'Serve food in waves'],
    ['21:30', 'Return gifts and farewell', 'Thank each guest'],
    ['22:00', 'Clean-up and vendor payments', 'Return rented items'],
  ],
  corporate: [
    ['07:30', 'Setup and AV test', 'Check projector, microphones and Wi-Fi'],
    ['08:30', 'Registration and breakfast', 'Badges and a clear sign-in desk'],
    ['09:30', 'Welcome and keynote', 'Start on time'],
    ['11:00', 'Sessions, block 1', 'Keep a buffer between sessions'],
    ['13:00', 'Lunch and networking', 'Separate stations for dietary needs'],
    ['14:00', 'Sessions or workshops, block 2', 'Room signage for each track'],
    ['16:00', 'Panel and Q&A', 'Moderator briefed in advance'],
    ['17:00', 'Closing remarks and feedback form', 'Share a feedback link or QR code'],
    ['17:30', 'Teardown', 'Collect equipment and signage'],
  ],
  general: [
    ['10:00', 'Venue setup', 'Layout, signage and decor'],
    ['12:00', 'Final checks with vendors', 'Confirm arrival times and contacts'],
    ['13:00', 'Guest arrival', 'Greeters and a clear entrance'],
    ['14:00', 'Main programme', 'Keep to the agreed order'],
    ['15:30', 'Food service', 'Serve in waves'],
    ['17:00', 'Entertainment', 'Sound check beforehand'],
    ['18:30', 'Closing and thanks', 'Thank guests and share next steps'],
    ['19:00', 'Wrap-up and clean-up', 'Settle vendor balances'],
  ],
};

// [days before the event, task, priority, category]
const COMMON_TASKS = [
  [60, 'Confirm the date, the total budget and who is in charge', 'high', 'Planning'],
  [55, 'Shortlist and book the venue', 'high', 'Venue'],
  [50, 'Book the caterer and finalise the menu', 'high', 'Catering'],
  [45, 'Draft and finalise the guest list', 'high', 'Guests'],
  [40, 'Book key vendors (decor, photography, entertainment, AV as needed)', 'medium', 'Vendors'],
  [30, 'Send invitations and start tracking RSVPs', 'high', 'Guests'],
  [21, 'Check permits, licences and venue insurance', 'medium', 'Compliance'],
  [14, 'Finalise the day-of schedule and share it with all vendors', 'high', 'Schedule'],
  [10, 'Confirm the final headcount with the caterer and venue', 'high', 'Catering'],
  [7, 'Arrange transport, parking and accessibility needs', 'medium', 'Logistics'],
  [3, 'Reconfirm every vendor: arrival time, balance due, contact person', 'high', 'Vendors'],
  [1, 'Stage supplies, signage and decor; charge devices', 'medium', 'Logistics'],
  [0, 'Event day: arrive early, run the schedule, keep contingency funds handy', 'high', 'Event day'],
];

const PROFILE_TASKS = {
  wedding: [
    [35, 'Book attire, makeup and mehendi artists', 'medium', 'Attire'],
    [20, 'Plan the rituals timeline with the officiant', 'high', 'Ceremony'],
  ],
  corporate: [
    [40, 'Confirm speakers and the agenda', 'high', 'Content'],
    [28, 'Open registration and set up attendee tracking', 'high', 'Registration'],
    [5, 'Test AV, Wi-Fi and the projector at the venue', 'high', 'Tech'],
  ],
  party: [[25, 'Order the cake and plan games or activities', 'medium', 'Entertainment']],
  general: [],
};

function shift(weights, from, to, points) {
  const a = weights.find((w) => w[0].startsWith(from));
  const b = weights.find((w) => w[0].startsWith(to));
  if (a && b && a[1] > points) {
    a[1] -= points;
    b[1] += points;
  }
}

function buildBudget(ctx) {
  const profile = profileOf(ctx.eventType);
  const weights = BUDGET_WEIGHTS[profile].map((w) => [...w]);

  if (ctx.budgetPerGuest < 500) {
    shift(weights, 'Decor', 'Catering', 3);
    shift(weights, 'Entertainment', 'Catering', 2);
    shift(weights, 'Decor', 'Food', 3);
    shift(weights, 'Entertainment', 'Food', 2);
  }

  const items = weights.map(([category, pct, note]) => {
    const amount = Math.round((ctx.budget * pct) / 100);
    const isFood = /catering|food/i.test(category);
    return {
      category,
      amount,
      note: isFood ? `About ${fmtINR(Math.round(amount / ctx.guests))} per guest. ${note}` : note,
      percent: percentOf(amount, ctx.budget),
    };
  });
  return normalizeBudget(items, ctx.budget);
}

function buildChecklist(ctx) {
  const profile = profileOf(ctx.eventType);
  const tasks = [...COMMON_TASKS, ...PROFILE_TASKS[profile]];
  if (ctx.guests > 100) tasks.push([30, `Confirm venue capacity and seating layout for ${ctx.guests} guests`, 'high', 'Venue']);
  if (ctx.guests > 150) tasks.push([12, 'Plan crowd flow, security and first-aid support', 'high', 'Safety']);

  const maxOffset = Math.max(...tasks.map((t) => t[0]));
  return tasks.map(([offset, task, priority, category]) => {
    // Plenty of time: count back from the event. Short notice: squeeze the same order into the days left.
    const due =
      ctx.daysUntil >= maxOffset
        ? addDays(ctx.date, -offset)
        : addDays(ctx.today, Math.floor(ctx.daysUntil * (1 - offset / maxOffset)));
    return { task, due, priority, category };
  });
}

function buildSchedule(ctx) {
  const rows = SCHEDULES[profileOf(ctx.eventType)];
  return rows.map(([time, activity, notes], idx) => {
    let extra = notes;
    if (idx === 2 && ctx.guests > 150) extra = `${notes}. Stagger arrivals and use more than one entry point`;
    return { time, activity, notes: extra };
  });
}

function createDemoEngine() {
  return {
    mode: 'demo',

    async assign(ctx) {
      const urgency =
        ctx.daysUntil <= 7
          ? `Only ${ctx.daysUntil} day(s) remain, so booking tasks come first.`
          : `${ctx.daysUntil} days remain, which leaves room for a normal planning timeline.`;
      const spend =
        ctx.budgetPerGuest < 500
          ? 'The budget per guest is tight, so food gets the largest protected share.'
          : `The budget works out to about ${fmtINR(ctx.budgetPerGuest)} per guest.`;
      return {
        summary: `${urgency} ${spend}`,
        tasks: [
          { section: 'schedule', instruction: `Build the run-of-show for a ${ctx.eventType} with ${ctx.guests} guests.` },
          { section: 'budget', instruction: `Split ${fmtINR(ctx.budget)} across categories that suit a ${ctx.eventType}, with a contingency reserve.` },
          { section: 'checklist', instruction: `List preparation tasks due between ${ctx.today} and ${ctx.date}, most urgent first.` },
        ],
      };
    },

    async draft(ctx, task) {
      if (task.section === 'schedule') return { items: buildSchedule(ctx) };
      if (task.section === 'budget') return { items: buildBudget(ctx) };
      return { items: buildChecklist(ctx) };
    },

    async review() {
      return { issues: [] }; // the deterministic checks in checks.js still run in the pipeline
    },
  };
}

module.exports = { createDemoEngine, profileOf };
