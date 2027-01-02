export const meta = {
  name: 'analyze-traces',
  description: 'Read the traces run-slices wrote for this repository, find the failures that repeat across runs, and propose changes to the project rules or the plugin. Changes nothing',
  whenToUse: 'After several run-slices runs in a repository, to learn from what went wrong in them. It stops when there are too few traces for a fair reading. Every proposal needs the user\'s approval before anything is edited.',
  phases: [
    { title: 'Inventory', detail: 'list the traces of this repository and check there are enough' },
    { title: 'Analysis', detail: 'one reader per kind of failure, in parallel' },
    { title: 'Proposals', detail: 'changes backed by the patterns that repeat' },
  ],
}

// The script reads no file, asks the user nothing and edits nothing: it returns proposals.
const opts = args && typeof args === 'object' ? args : {}
const recordsDir = opts.records_dir || '~/.claude/intent-ops/deliveries' // where run-slices writes
// Fewer traces than this and a pattern is more likely chance than habit.
// LIMITATION: the default of 10 is a judgment, not a measured threshold — revisit with real traces.
const MIN_TRACES = Number.isInteger(opts.min_traces) && opts.min_traces > 0 ? opts.min_traces : 10
// A pattern counts only when it shows in this many traces of this many plans, so one odd plan
// does not become a rule for every delivery.
const MIN_SUPPORT = 3
const MIN_PLANS = 2

const stop = (reason, detail, extra) => ({ status: 'STOPPED', reason, detail, ...extra })
const STR = { type: 'string' }
const LIST = { type: 'array', items: STR }

phase('Inventory')
const inventory = await agent(
  `List the traces the run-slices workflow wrote for this repository. Change nothing.

1. \`git rev-parse --show-toplevel\`: the repository name is the last component of the path it prints.
2. List the files \`${recordsDir}/<repository name>/*.json\`. No directory or no file is an empty list, not an error.
3. Read each file. Report one entry per file: file (its name), path (absolute), valid (it parses as JSON and its "schema" is 1), and, when valid, copied from the file: plan, harness_version, status, stop_reason (empty when null), failed_rounds (the sum of the three numbers under "failed_rounds"), events (how many entries "events" has).

Report repository, directory (absolute) and traces.`,
  {
    agentType: 'intent-ops:step-runner', label: 'inventory',
    schema: {
      type: 'object',
      properties: {
        repository: STR,
        directory: STR,
        traces: { type: 'array', items: { type: 'object', properties: { file: STR, path: STR, valid: { type: 'boolean' }, plan: STR, harness_version: STR, status: STR, stop_reason: STR, failed_rounds: { type: 'number' }, events: { type: 'number' } }, required: ['file', 'path', 'valid'] } },
      },
      required: ['repository', 'directory', 'traces'],
    },
  },
)
if (!inventory) return stop('INVENTORY_FAILED', 'The inventory agent returned nothing.')
const traces = inventory.traces.filter((t) => t.valid)
const plans = [...new Set(traces.map((t) => t.plan))]
const counts = { traces: traces.length, plans: plans.length, invalid: inventory.traces.length - traces.length, directory: inventory.directory }
if (traces.length < MIN_TRACES) {
  return stop('NOT_ENOUGH_TRACES', `${traces.length} trace(s) of ${inventory.repository}, ${MIN_TRACES} needed for a fair reading. Run more deliveries with /intent-ops:run-slices; ${MIN_TRACES - traces.length} to go.`, counts)
}
if (plans.length < MIN_PLANS) {
  return stop('ONE_PLAN_ONLY', `Every trace comes from the same plan, so what repeats may belong to that plan and not to how the team works. Traces of ${MIN_PLANS} plans are needed.`, counts)
}
const withEvents = traces.filter((t) => t.events > 0)
const versions = {}
for (const t of traces) versions[t.harness_version] = (versions[t.harness_version] || 0) + 1
if (withEvents.length < MIN_SUPPORT) {
  return { status: 'COMPLETE', ...counts, versions, patterns: [], proposals: [], next: `Fewer than ${MIN_SUPPORT} runs recorded any finding, so nothing can repeat. Nothing to propose.` }
}

phase('Analysis')
const FOCI = [
  { key: 'spec compliance', text: 'What the spec compliance review rejected: events of kind failed_round with stage "spec compliance".' },
  { key: 'code quality', text: 'What the code quality review rejected: events of kind failed_round with stage "code quality", and the minor notes in events of kind concern.' },
  { key: 'check and verification', text: 'Slices that failed their own check and acceptance criteria left unproven: events of kind failed_round with stage "check", and events of kind verification_gaps.' },
  { key: 'tests and release', text: 'Tests that could not fail and risks found at release: events of kind test_first_warning and release_risk.' },
  { key: 'stops and assumptions', text: 'Why runs stopped and what the implementer had to assume: the stop_reason and stop_detail of stopped traces, and events of kind assumption.' },
]
const PATTERNS = {
  type: 'object',
  properties: { patterns: { type: 'array', items: { type: 'object', properties: { pattern: STR, cause: STR, traces: LIST, quotes: LIST }, required: ['pattern', 'cause', 'traces', 'quotes'] } } },
  required: ['patterns'],
}
const found = await parallel(FOCI.map((focus) => () =>
  agent(`TRACES:\n${withEvents.map((t) => t.path).join('\n')}\n\nFOCUS: ${focus.text}`, { agentType: 'intent-ops:trace-analyst', label: `analysis: ${focus.key}`, schema: PATTERNS })
    .then((r) => (r ? r.patterns.map((p) => ({ ...p, focus: focus.key })) : null))))
const unread = FOCI.filter((_, i) => !found[i]).map((f) => f.key)
const planOf = Object.fromEntries(traces.map((t) => [t.file, t.plan]))
// The support of a pattern is counted here, from the inventory, not taken from the reader.
const all = found.filter(Boolean).flat().map((p) => {
  const files = [...new Set(p.traces.map((f) => f.split('/').pop()))].filter((f) => f in planOf)
  return { ...p, traces: files, plans: [...new Set(files.map((f) => planOf[f]))] }
})
const patterns = all.filter((p) => p.traces.length >= MIN_SUPPORT && p.plans.length >= MIN_PLANS)
const dropped = all.length - patterns.length
log(`${all.length} pattern(s) reported, ${patterns.length} in at least ${MIN_SUPPORT} traces of ${MIN_PLANS} plans`)
if (unread.length) log(`not analysed (the reader returned nothing): ${unread.join(', ')}`)
if (!patterns.length) {
  return { status: 'COMPLETE', ...counts, versions, patterns: [], dropped, unread, proposals: [], next: 'No failure repeats in enough runs. Nothing to propose.' }
}

phase('Proposals')
const proposed = await agent(
  `These failures repeat across runs of the run-slices workflow in this repository. For each one, propose the smallest change that would have prevented it. Edit nothing: you only propose.

${patterns.map((p, i) => `### Pattern ${i + 1} (${p.focus}; ${p.traces.length} traces of ${p.plans.length} plans)\n${p.pattern}\nCause reported: ${p.cause}\nQuotes:\n${p.quotes.map((q) => `- ${q}`).join('\n')}`).join('\n\n')}

The repository has ${traces.length} traces of ${plans.length} plans; ${withEvents.length} of them recorded a finding. Count a pattern against all ${traces.length}.
Traces by plugin version: ${Object.entries(versions).map(([v, n]) => `${v}: ${n}`).join(', ')}.

Rules:
- Read the project CLAUDE.md and .claude/rules/ first. If a rule already covers the pattern, the proposal is about why it is not followed (wording, place, an example), not a second rule.
- The target is one of: "project rules" (CLAUDE.md or a file under .claude/rules/ of this repository), "specs and plans" (how this team writes them), or "plugin" (an agent or skill of intent-ops; name it). Prefer the project when the failure is about this codebase, the plugin when it would happen in any codebase.
- One proposal may answer several patterns. A pattern with no honest fix gets no proposal: say why in skipped.
- Write the change as the text to add or replace, ready to paste, not as advice.
- Say which number of the traces should move if the change works (for example: failed rounds of code quality).

Report proposals (title, target, where, change, patterns: the pattern numbers it answers, expected_effect) and skipped.`,
  {
    label: 'proposals',
    schema: {
      type: 'object',
      properties: {
        proposals: { type: 'array', items: { type: 'object', properties: { title: STR, target: { type: 'string', enum: ['project rules', 'specs and plans', 'plugin'] }, where: STR, change: STR, patterns: { type: 'array', items: { type: 'number' } }, expected_effect: STR }, required: ['title', 'target', 'where', 'change', 'patterns', 'expected_effect'] } },
        skipped: LIST,
      },
      required: ['proposals', 'skipped'],
    },
  },
)
if (!proposed) return stop('PROPOSALS_FAILED', 'The patterns were found but the agent that writes the proposals returned nothing.', { ...counts, patterns })
// A proposal that answers no pattern of the list is an opinion: it is dropped.
const proposals = proposed.proposals
  .map((p) => ({ ...p, patterns: p.patterns.filter((n) => Number.isInteger(n) && n >= 1 && n <= patterns.length) }))
  .filter((p) => p.patterns.length)
return {
  status: 'COMPLETE',
  ...counts,
  versions,
  patterns,
  dropped,
  unread,
  proposals,
  skipped: proposed.skipped,
  next: 'Nothing was changed. Show the user each proposal with the patterns and trace files behind it. Apply only what they approve, one proposal at a time. A proposal whose target is the plugin is a suggestion for the plugin maintainers: do not edit installed plugin files.',
}
