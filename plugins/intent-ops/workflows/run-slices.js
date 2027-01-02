export const meta = {
  name: 'run-slices',
  description: 'Execute the remaining slices of an approved PLAN.md: implement, check, review in two stages, close each slice on disk, then verify every acceptance criterion',
  whenToUse: 'After a plan was approved and the session is on the feature branch. Pass the plan path. The run asks nothing: it stops with a reason when a decision is yours, and a new run resumes from the PLAN.md checkboxes.',
  phases: [
    { title: 'Preflight', detail: 'read the plan, the branch and what is already done' },
    { title: 'Slices', detail: 'one slice at a time: implement, check, spec compliance, code quality, close' },
    { title: 'Verify', detail: 'independent check of every acceptance criterion' },
    { title: 'Release check', detail: 'what can go wrong at release; it warns and does not block' },
    { title: 'Record', detail: 'what the run measured, written to a local file outside the repository' },
  ],
}

// The script reads no file and asks the user nothing. State lives in PLAN.md checkboxes,
// HANDOFF.md and commits, so a new run picks up where the last one stopped.
// LIMITATION: the script cannot see whether a test was written before its code. The red check shows
// only that each added test fails against the code from before its commit, and it only warns.
const ROUND_CAP = 3 // failed rounds per slice (check or review), and verifications that still report gaps

const planPath = typeof args === 'string' ? args.trim() : args && args.plan
// Model of the steps that run commands and copy text without judging: preflight, checks, slice close.
// Empty means the session model, like every other step.
const mechanical = (args && typeof args === 'object' && args.mechanical_model) || undefined
const STEP = 'intent-ops:step-runner' // those steps run in an agent with a short prompt and few tools
const resolved = (args && typeof args === 'object' && args.assumptions) || '' // facts that close the plan's assumptions, given by the user
// Where the delivery record goes. Never inside the repository: the default is under the user's home.
const recordsDir = (args && typeof args === 'object' && args.records_dir) || '~/.claude/intent-ops/deliveries'
if (!planPath) {
  return { status: 'STOPPED', reason: 'NO_PLAN_PATH', detail: 'Pass the plan path, for example: /intent-ops:run-slices docs/plans/<file>.md' }
}

const stop = (reason, detail, extra) => ({ status: 'STOPPED', reason, detail, ...extra })
const bullets = (items) => (items && items.length ? items.map((i) => `- ${i}`).join('\n') : 'none')

const STR = { type: 'string' }
const BOOL = { type: 'boolean' }
const LIST = { type: 'array', items: STR }

// What the run measured and what its agents said, for the trace written at the end.
// Keep HARNESS_VERSION equal to the plugin version: a trace is compared with the ones of the same version.
const HARNESS_VERSION = '4.8.0'
const stats = { pre: null, failed_rounds: { check: 0, 'spec compliance': 0, 'code quality': 0 }, verifications: 0, events: [], notes: null, red: null }

// The run itself. Its body is not indented, so the prompts inside keep their text.
const run = async () => {
phase('Preflight')
const pre = await agent(
  `Read the plan at \`${planPath}\` and the state of this git working tree. Change nothing.

Report:
- plan_found: whether the file exists. If it does not, fill every other field with an empty value.
- branch (\`git rev-parse --abbrev-ref HEAD\`), default_branch (the first of main, master, origin/main, origin/master that \`git rev-parse --verify\` accepts; empty when none does), head_sha, and base_sha (\`git merge-base HEAD <default_branch>\`; empty when there is no default branch).
- tracked_changes: the lines of \`git status --porcelain\` that do not start with \`??\`.
- spec_path as the plan header states it, made absolute (empty when absent).
- test_command: the command that runs the full test suite, as the plan states it; when the plan states none, the one the project's CLAUDE.md or build files give (empty when neither does).
- context: the plan's goal, tech stack, file structure and architecture decisions, as text an implementer needs.
- handoff: if HANDOFF.md exists at the root of the working tree and names this plan, its Invariants, Decisions and Lessons sections verbatim; otherwise an empty string.
- jira: the story key and the task-to-subtask mapping when the plan or HANDOFF.md states one; otherwise an empty string.
- open_assumptions: every row of the plan's \`## Assumptions\` table whose Affects column names a task that is not ticked, as "<id>: <assumption> (affects: <tasks>)".
- slices: every \`## Slice N\` section in plan order with number, name, done (its "Slice N done" box is ticked), text (the whole section verbatim: Delivers line, Definition of Done and every task), dod_command (the command of its Definition of Done) and tasks (number, title, done).
- started_slice_base: when the first slice that is not ticked already has commits for its tasks (work that stopped before the slice was closed), the sha of the commit just before the first of them; otherwise an empty string.
- discrepancies: one entry per ticked task that has no matching commit in \`git log\`, and nothing else. Commits of a task that is not ticked are not a discrepancy. When no task is ticked, or every ticked task has its commit, this list is empty: put no note, doubt or observation about anything else in it.`,
  {
    agentType: STEP, model: mechanical, label: 'preflight',
    schema: {
      type: 'object',
      properties: {
        plan_found: BOOL, plan_path: STR, branch: STR, default_branch: STR, head_sha: STR, base_sha: STR,
        tracked_changes: LIST, spec_path: STR, test_command: STR, context: STR, handoff: STR, jira: STR,
        open_assumptions: LIST, discrepancies: LIST, started_slice_base: STR,
        slices: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              number: { type: 'integer' }, name: STR, done: BOOL, text: STR, dod_command: STR,
              tasks: { type: 'array', items: { type: 'object', properties: { number: { type: 'integer' }, title: STR, done: BOOL }, required: ['number', 'title', 'done'] } },
            },
            required: ['number', 'name', 'done', 'text', 'dod_command', 'tasks'],
          },
        },
      },
      required: ['plan_found', 'plan_path', 'branch', 'default_branch', 'head_sha', 'base_sha', 'tracked_changes', 'spec_path', 'test_command', 'context', 'handoff', 'jira', 'open_assumptions', 'discrepancies', 'started_slice_base', 'slices'],
    },
  },
)
if (!pre) return stop('PREFLIGHT_FAILED', 'The preflight agent returned nothing.')
if (!pre.plan_found) return stop('PLAN_NOT_FOUND', `No plan at ${planPath}.`)
if (!pre.base_sha) return stop('NO_BASE_COMMIT', 'No main or master branch was found, locally or on origin, so the commit this branch started from is unknown. Fetch or create the default branch, then run again.')
if (pre.branch === pre.default_branch || pre.branch === 'main' || pre.branch === 'master') {
  return stop('ON_DEFAULT_BRANCH', `The session is on ${pre.branch}. Create the feature branch or worktree first (intent-ops:worktree-setup), then run again.`)
}
if (pre.tracked_changes.length) return stop('DIRTY_TREE', 'Tracked files have uncommitted changes. Commit or stash them, then run again.', { tracked_changes: pre.tracked_changes })
if (!pre.slices.length) return stop('NO_SLICES', 'The plan has no "## Slice N" section. Group its tasks into slices with a Definition of Done (intent-ops:plan-writer) or use intent-ops:plan-executor.')
if (pre.discrepancies.length) return stop('PLAN_AND_COMMITS_DISAGREE', 'Checkboxes and commits disagree. Decide which is right, fix the plan, then run again.', { discrepancies: pre.discrepancies })
if (pre.open_assumptions.length && !resolved) {
  return stop('OPEN_ASSUMPTIONS', 'The plan lists assumptions that tasks still to run depend on. Find the fact that closes each one, then run again with {"plan": "<path>", "assumptions": "A1: <fact>; A2: <fact>"}.', { open_assumptions: pre.open_assumptions })
}

const remaining = pre.slices.filter((s) => !s.done)
stats.pre = pre // from here on the run leaves a record
log(`${pre.slices.length - remaining.length} of ${pre.slices.length} slices already done on ${pre.branch}`)

const IMPLEMENTER_SCHEMA = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['DONE', 'DONE_WITH_CONCERNS', 'BLOCKED', 'NEEDS_CONTEXT'] },
    report: { type: 'string', description: 'The full report in the Report Format of your instructions' },
    assumptions: LIST, decisions: LIST, lessons: LIST, concerns: LIST,
    red_runs: { type: 'array', items: STR, description: 'The Red runs lines of the report, one per behavior' },
  },
  required: ['status', 'report', 'assumptions', 'decisions', 'lessons', 'concerns', 'red_runs'],
}
const CHECK_SCHEMA = {
  type: 'object',
  properties: {
    dod_passed: BOOL, dod_summary: { type: 'string', description: 'The summary line the command printed' },
    commits: LIST, problems: LIST, head_sha: STR,
  },
  required: ['dod_passed', 'dod_summary', 'commits', 'problems', 'head_sha'],
}
const FINDINGS = { type: 'array', items: { type: 'object', properties: { severity: { type: 'string', enum: ['Critical', 'Important', 'Minor'], description: 'Minor only for a note that must not block' }, finding: STR, location: STR }, required: ['severity', 'finding', 'location'] } }

const record = { decisions: [], lessons: [], assumptions: [], concerns: [] }
stats.notes = record
let head = pre.head_sha
const closed = []
const redWarnings = [] // tests that did not fail against the code from before their commit
stats.red = redWarnings

phase('Slices')
for (const slice of remaining) {
  const id = `slice ${slice.number}`
  const resumed = slice === remaining[0] && pre.started_slice_base ? pre.started_slice_base : ''
  const sliceBase = resumed || head
  if (resumed) log(`${id} already has commits since ${resumed}: going to its check and reviews without a new implementation`)
  const lessons = [pre.handoff, bullets(record.decisions.concat(record.lessons))].filter((t) => t && t !== 'none').join('\n\n') || 'none yet'
  const dispatch = (fix) => `## Slice Description

${slice.text}

## Context

### Global Context (architectural invariants)
${pre.context}

### Slice Context (this specific delivery)
Slice ${slice.number} of ${pre.slices.length} in ${pre.plan_path}. Earlier slices delivered: ${bullets(pre.slices.filter((s) => s.number < slice.number).map((s) => `Slice ${s.number}: ${s.name}`))}
The spec is at ${pre.spec_path || '(no spec path in the plan)'}: read it for the business rules and acceptance criteria this slice maps to.

### Lessons and Decisions So Far
${lessons}
${resolved ? `\n### Assumptions of the plan, resolved by the user\n${resolved}\n` : ''}${pre.jira ? `\n## Jira Context\n\n${pre.jira}\n` : ''}${fix ? `\n## Fix Instructions\n\n${fix}\n` : ''}`

  let rounds = 0
  let fix = null
  let specPrevious = null // spec compliance findings the last fix answers
  let qualityPrevious = null // code quality findings the last fix answers
  let qualityBase = sliceBase
  let done = false
  while (!done) {
    const attempt = rounds + 1
    const impl = resumed && !fix
      ? { status: 'DONE', report: 'No implementer report: these commits come from a run that stopped before the slice was closed. Read the code.', assumptions: [], decisions: [], lessons: [], concerns: [], red_runs: [] }
      : await agent(dispatch(fix), { label: `${id}: implement (${attempt})`, agentType: 'intent-ops:slice-implementer', schema: IMPLEMENTER_SCHEMA })
    if (!impl) return stop('IMPLEMENTER_FAILED', `The implementer of ${id} returned nothing.`, { slice: slice.number, closed })
    for (const key of ['decisions', 'lessons', 'assumptions', 'concerns']) record[key].push(...impl[key].map((t) => `Slice ${slice.number}: ${t}`))
    if (impl.status === 'BLOCKED' || impl.status === 'NEEDS_CONTEXT') {
      return stop(impl.status, `The implementer of ${id} stopped. Give it what it asks for (in the plan, the spec or HANDOFF.md), or split the slice, then run again.`, { slice: slice.number, report: impl.report, closed })
    }

    const check = await agent(
      `Check ${id} of ${pre.plan_path} after its implementer reported. Change no file and make no commit.

1. Run the slice's Definition of Done command and read the output: \`${slice.dod_command}\`${pre.test_command && pre.test_command !== slice.dod_command ? `\n   Then run the full suite, which must still pass: \`${pre.test_command}\`` : ''}
2. List the commits of \`git log --oneline ${sliceBase}..HEAD\`.
3. Run \`git status --porcelain\`.

Report dod_passed (every command above exited 0 and its tests passed), dod_summary (the summary line each one printed, verbatim), commits ("<sha> <message>" each), head_sha (\`git rev-parse HEAD\`), and problems. A problem is one of these four and nothing else: a command above failing, a task of the slice with no commit of its own, uncommitted changes in tracked files, or source files left untracked. Boxes not yet ticked in the plan are expected at this point and are not a problem. When none of the four applies the list is empty: put no note, doubt or thing you did not check in it. The tasks of the slice: ${slice.tasks.map((t) => `Task ${t.number} (${t.title})`).join('; ')}.`,
      { agentType: STEP, model: mechanical, label: `${id}: check (${attempt})`, schema: CHECK_SCHEMA },
    )
    if (!check) return stop('CHECK_FAILED', `The check of ${id} returned nothing.`, { slice: slice.number, closed })
    const fail = (stage, text) => {
      rounds += 1
      stats.failed_rounds[stage] += 1
      stats.events.push({ kind: 'failed_round', slice: slice.number, round: rounds, stage, text })
      log(`${id}: ${stage} failed, round ${rounds} of ${ROUND_CAP}`)
      fix = text
    }
    if (!check.dod_passed || check.problems.length) {
      fail('check', `The slice check failed.\nDefinition of Done \`${slice.dod_command}\` → ${check.dod_summary}\nProblems:\n${bullets(check.problems)}`)
      if (rounds >= ROUND_CAP) return stop('ROUND_CAP', `${id} still fails its check after ${ROUND_CAP} rounds. Fix further, or revise the plan.`, { slice: slice.number, stage: 'check', findings: check.problems, dod: check.dod_summary, closed })
      continue
    }
    head = check.head_sha

    const unconfirmed = impl.assumptions.concat(impl.concerns)
    const spec = await agent(
      `## What Was Requested

${slice.text}

## What the Implementer Reports

${impl.report}
${unconfirmed.length ? `\nNobody confirmed these assumptions and concerns of the implementer. Treat each as a claim to check against the spec at ${pre.spec_path}:\n${bullets(unconfirmed)}\n` : ''}${specPrevious ? `\n## Previous Findings (re-review)\n\n${specPrevious}\n\nThis is a re-review. Check that each finding above is resolved and that the lines the fix changed did not regress. Do not start a fresh full review.\n` : ''}`,
      {
        label: `${id}: spec compliance (${attempt})`,
        agentType: 'intent-ops:spec-compliance-reviewer',
        schema: { type: 'object', properties: { compliant: BOOL, issues: FINDINGS }, required: ['compliant', 'issues'] },
      },
    )
    if (!spec) return stop('REVIEW_FAILED', `The spec compliance review of ${id} returned nothing.`, { slice: slice.number, closed })
    const specBlocking = spec.compliant ? spec.issues.filter((i) => i.severity !== 'Minor') : spec.issues
    if (!spec.compliant || specBlocking.length) {
      const text = bullets(specBlocking.map((i) => `${i.finding} — ${i.location}`))
      fail('spec compliance', `Spec compliance review found:\n${text}`)
      specPrevious = text
      qualityPrevious = null
      if (rounds >= ROUND_CAP) return stop('ROUND_CAP', `${id} still has spec compliance findings after ${ROUND_CAP} rounds. Fix further, accept them as deviations recorded in SPEC §12, or revise the plan.`, { slice: slice.number, stage: 'spec compliance', findings: specBlocking, closed })
      continue
    }
    specPrevious = null
    record.concerns.push(...spec.issues.map((i) => `Slice ${slice.number}, spec compliance note: ${i.finding} — ${i.location}`))

    const quality = await agent(
      `DESCRIPTION: ${slice.name}
PLAN_OR_REQUIREMENTS: Slice ${slice.number} from ${pre.plan_path}
BASE_SHA: ${qualityPrevious ? qualityBase : sliceBase}
HEAD_SHA: ${head}

ADDITIONAL_CHECKS:
- Does each file have one clear responsibility with a well-defined interface?
- Are units decomposed so they can be understood and tested independently?
- Does the implementation follow the file structure from the plan?
- Did this change create new files that are already large, or significantly grow existing files? (Do not flag pre-existing file sizes — focus on what this slice contributed.)
- Do tests verify real behavior, not mock behavior?
${qualityPrevious ? `\n## Previous Findings (re-review)\n\n${qualityPrevious}\n\nThis is a re-review. Check that each finding above is resolved and that the lines the fix changed did not regress. Do not start a fresh full review.\n` : ''}`,
      {
        label: `${id}: code quality (${attempt})`,
        agentType: 'intent-ops:change-reviewer',
        schema: { type: 'object', properties: { ready_to_merge: { type: 'string', enum: ['Yes', 'No', 'With fixes'] }, issues: FINDINGS }, required: ['ready_to_merge', 'issues'] },
      },
    )
    if (!quality) return stop('REVIEW_FAILED', `The code quality review of ${id} returned nothing.`, { slice: slice.number, closed })
    const serious = quality.issues.filter((i) => i.severity !== 'Minor')
    // A "No" with nothing but minor notes still blocks, with every note as a finding.
    const blocking = serious.length ? serious : quality.ready_to_merge === 'No' ? quality.issues : []
    if (blocking.length || quality.ready_to_merge === 'No') {
      const text = bullets(blocking.map((i) => `[${i.severity}] ${i.finding} — ${i.location}`))
      fail('code quality', `Code quality review found:\n${text}`)
      qualityPrevious = text
      qualityBase = head // the commit before the fix
      if (rounds >= ROUND_CAP) return stop('ROUND_CAP', `${id} still has code quality findings after ${ROUND_CAP} rounds. Fix further, accept them, or revise the plan.`, { slice: slice.number, stage: 'code quality', findings: blocking, closed })
      continue
    }
    record.concerns.push(...quality.issues.map((i) => `Slice ${slice.number}, minor review note: ${i.finding} — ${i.location}`))


    // Warning only: the result is reported and does not fail the slice.
    // LIMITATION: in a compiled language a test of a method that did not exist yet does not compile
    // against the older code, so it is reported as COULD_NOT_RUN. Revisit before making this check block.
    const red = await agent(
      `Check whether the tests that ${id} of ${pre.plan_path} added can fail. Leave this working tree and its branch exactly as they are: work only in a temporary git worktree and remove it at the end.

For each commit of \`git log --reverse --format=%H ${sliceBase}..HEAD\` that adds or changes test files:
1. \`git worktree add --detach <a new temporary directory outside this repository> <commit>^\`
2. In that directory, \`git checkout <commit> -- <the test files the commit added or changed>\`, so it holds the tests of the commit with the production code from before it.
3. Run only the tests the commit added and read the output.
4. \`git worktree remove --force <the directory>\`

Report one entry per added test: commit (short sha), test (its name), result, and detail (the failure line, or why it could not run). The result is FAILS_WITHOUT_CODE when the test runs and fails because the behavior is missing (a failed assertion, or the method or class it exercises does not exist yet), PASSES_WITHOUT_CODE when the test passes against the older code, and COULD_NOT_RUN when the test could not be run at all, such as a build that does not compile or a broken setup.`,
      {
        agentType: STEP, model: mechanical, label: `${id}: red check`,
        schema: {
          type: 'object',
          properties: { tests: { type: 'array', items: { type: 'object', properties: { commit: STR, test: STR, result: { type: 'string', enum: ['FAILS_WITHOUT_CODE', 'PASSES_WITHOUT_CODE', 'COULD_NOT_RUN'] }, detail: STR }, required: ['commit', 'test', 'result', 'detail'] } } },
          required: ['tests'],
        },
      },
    )
    const notRed = red ? red.tests.filter((t) => t.result !== 'FAILS_WITHOUT_CODE').map((t) => `Slice ${slice.number}, red check: ${t.test} (${t.commit}) ${t.result} — ${t.detail}`) : [`Slice ${slice.number}, red check: the check returned nothing`]
    const notObserved = impl.red_runs.filter((r) => /NOT OBSERVED/i.test(r)).map((r) => `Slice ${slice.number}, implementer reports no observed red: ${r}`)
    redWarnings.push(...notRed, ...notObserved)
    if (notRed.length + notObserved.length) log(`${id}: ${notRed.length + notObserved.length} test-first warning(s)`)

    const next = remaining[remaining.indexOf(slice) + 1]
    const close = await agent(
      `Close ${id} of ${pre.plan_path}. Its Definition of Done passed and both reviews approved it. Touch no source or test file.

1. In the plan, tick "Slice ${slice.number} done" and the "Task N done" box of each of its tasks: ${slice.tasks.map((t) => t.number).join(', ')}. If the plan file is tracked by git, commit only that file with the message \`docs: mark Slice ${slice.number} done\`.
2. Rewrite HANDOFF.md at the root of the working tree (create it when absent; never commit it). Keep it short: replace stale lines, do not append a log. Sections:
   - "## Active work": Plan \`${pre.plan_path}\`, Spec \`${pre.spec_path}\`, Executor: run-slices workflow, Branch \`${pre.branch}\`, Jira: ${pre.jira || 'none'}
   - "## Position": Current: ${next ? `Slice ${next.number}` : 'all slices closed, acceptance criteria not verified yet'}; Last commit; Last slice DoD run: \`${slice.dod_command}\` → ${check.dod_summary}
   - "## Invariants (do not break)": keep what is there
   - "## Decisions taken during execution": keep what is there and add:\n${bullets(impl.decisions)}
   - "## Lessons": keep what is there and add:\n${bullets(impl.lessons)}
   - "## Unconfirmed assumptions and concerns": keep what is there and add:\n${bullets(unconfirmed.concat(notRed, notObserved))}
   - "## Next step": ${next ? `run the workflow again or let it continue with Slice ${next.number}` : 'independent verification of the acceptance criteria'}

Report head_sha (\`git rev-parse HEAD\`) and ticked (whether every box above is now ticked in the file).`,
      { agentType: STEP, model: mechanical, label: `${id}: close`, schema: { type: 'object', properties: { head_sha: STR, ticked: BOOL }, required: ['head_sha', 'ticked'] } },
    )
    if (!close || !close.ticked) return stop('CLOSE_FAILED', `${id} passed its reviews but its boxes were not ticked in the plan. Tick them by hand, then run again.`, { slice: slice.number, closed })
    head = close.head_sha
    closed.push({ slice: slice.number, name: slice.name, failed_rounds: rounds, dod: check.dod_summary, head_sha: head })
    log(`${id} closed after ${rounds} failed round(s): ${check.dod_summary}`)
    done = true
  }
}

phase('Verify')
if (!pre.test_command) return stop('NO_TEST_COMMAND', 'Every slice is closed, but neither the plan nor the project names the command of the full test suite, so the verifier cannot run it. State it in the plan, then run again.', { closed })
if (!pre.spec_path) return stop('NO_SPEC_PATH', 'Every slice is closed, but the plan header names no spec, so the acceptance criteria cannot be verified.', { closed })
const treeState = (label) =>
  agent('Run `git rev-parse HEAD` and `git diff HEAD | git hash-object --stdin`. Report both outputs. Change nothing.', {
    agentType: STEP, model: mechanical, label, effort: 'low', schema: { type: 'object', properties: { head: STR, diff_hash: STR }, required: ['head', 'diff_hash'] },
  })
let previousGaps = 'None'
let verdict = null
for (let round = 1; round <= ROUND_CAP; round += 1) {
  stats.verifications = round
  const before = await treeState(`tree before verification ${round}`)
  verdict = await agent(
    `SPEC_PATH: ${pre.spec_path}
PLAN_PATH: ${pre.plan_path}
BASE_SHA: ${pre.base_sha}
HEAD_SHA: ${before ? before.head : head}
TEST_COMMAND: ${pre.test_command}
PREVIOUS_GAPS: ${previousGaps}`,
    {
      label: `verify acceptance criteria (${round})`,
      agentType: 'intent-ops:ac-verifier',
      schema: {
        type: 'object',
        properties: {
          verdict: { type: 'string', enum: ['ALL PROVEN', 'GAPS FOUND'] },
          test_summary: { type: 'string', description: 'The summary line the test command printed' },
          criteria: { type: 'array', items: { type: 'object', properties: { ac: STR, verdict: { type: 'string', enum: ['PROVEN', 'GAP', 'UNVERIFIABLE'] }, detail: STR }, required: ['ac', 'verdict', 'detail'] } },
        },
        required: ['verdict', 'test_summary', 'criteria'],
      },
    },
  )
  if (!verdict) return stop('VERIFIER_FAILED', 'The verifier returned nothing.', { closed })
  const after = await treeState(`tree after verification ${round}`)
  if (before && after && (before.head !== after.head || before.diff_hash !== after.diff_hash)) {
    return stop('VERIFIER_CHANGED_THE_TREE', 'The working tree differs from before the verification. Look at `git status` and `git diff` and decide what to keep; nothing was discarded.', { closed, verdict })
  }
  const unverifiable = verdict.criteria.filter((c) => c.verdict === 'UNVERIFIABLE')
  if (unverifiable.length) return stop('UNVERIFIABLE_AC', 'These acceptance criteria cannot be checked as written. That is a problem of the spec, not of the code.', { criteria: unverifiable, closed, verdict })
  const gaps = verdict.criteria.filter((c) => c.verdict === 'GAP')
  if (verdict.verdict === 'ALL PROVEN' && !gaps.length) break
  previousGaps = bullets(gaps.map((g) => `${g.ac}: ${g.detail}`))
  stats.events.push({ kind: 'verification_gaps', round, stage: 'verification', text: previousGaps })
  if (round === ROUND_CAP) return stop('ROUND_CAP', `The verification still reports gaps after ${ROUND_CAP} rounds. Fix further, accept the gaps as deviations recorded in SPEC §12, or revise the plan.`, { stage: 'verification', gaps, closed })
  log(`verification ${round}: ${gaps.length} gap(s), dispatching a fix`)
  const fixer = await agent(
    `## Slice Description

No new slice: every slice of ${pre.plan_path} is closed, and the independent verifier found acceptance criteria of ${pre.spec_path} that the branch does not prove. Read the plan to see which slice each one belongs to.

## Context

### Global Context (architectural invariants)
${pre.context}

### Lessons and Decisions So Far
${bullets(record.decisions.concat(record.lessons))}

## Fix Instructions

Close only these gaps, one commit for the fix:
${previousGaps}`,
    { label: `fix gaps (${round})`, agentType: 'intent-ops:slice-implementer', schema: IMPLEMENTER_SCHEMA },
  )
  if (!fixer || fixer.status === 'BLOCKED' || fixer.status === 'NEEDS_CONTEXT') return stop(fixer ? fixer.status : 'IMPLEMENTER_FAILED', 'The implementer could not close the gaps.', { gaps, report: fixer && fixer.report, closed })
}

const finish = await agent(
  `Update HANDOFF.md at the root of the working tree (never commit it): set "## Position" to "all slices closed; acceptance criteria verified: ${verdict.verdict} (${verdict.test_summary})" and "## Next step" to "the user chooses intent-ops:flow-reviewer or intent-ops:branch-shipper". Touch nothing else. Report head_sha (\`git rev-parse HEAD\`).`,
  { agentType: STEP, model: mechanical, label: 'record the verdict', effort: 'low', schema: { type: 'object', properties: { head_sha: STR }, required: ['head_sha'] } },
)
return {
  status: 'COMPLETE',
  verdict: verdict.verdict,
  test_summary: verdict.test_summary,
  criteria: verdict.criteria,
  closed,
  head_sha: finish ? finish.head_sha : head,
  unconfirmed: record.assumptions.concat(record.concerns),
  test_first_warnings: redWarnings,
  next: 'Nothing was pushed or merged. Ask the user whether to run intent-ops:flow-reviewer first or go straight to intent-ops:branch-shipper.',
}
}

const result = await run()
if (!stats.pre) return result // stopped before any slice: nothing to measure
const pre = stats.pre
const closed = result.closed || []
const headNow = result.head_sha || (closed.length ? closed[closed.length - 1].head_sha : pre.head_sha)

// Warning only: the risks are reported and the user decides. A stopped run is not checked.
let release = null
if (result.status === 'COMPLETE') {
  phase('Release check')
  release = await agent(
    `BASE_SHA: ${pre.base_sha}
HEAD_SHA: ${headNow}
PLAN_PATH: ${pre.plan_path}
SPEC_PATH: ${pre.spec_path}

Report verdict, risks (one entry per row whose result is RISK: check, what fails, evidence), not_verified (what only a person can confirm) and report (your full report).`,
    {
      agentType: 'intent-ops:release-checker', label: 'release check',
      schema: {
        type: 'object',
        properties: {
          verdict: { type: 'string', enum: ['READY', 'RISKS FOUND'] },
          risks: { type: 'array', items: { type: 'object', properties: { check: STR, what_fails: STR, evidence: STR }, required: ['check', 'what_fails', 'evidence'] } },
          not_verified: LIST,
          report: STR,
        },
        required: ['verdict', 'risks', 'not_verified', 'report'],
      },
    },
  )
  if (release) log(`release check: ${release.verdict}, ${release.risks.length} risk(s)`)
}

phase('Record')
const count = (v) => (result.criteria || []).filter((c) => c.verdict === v).length
const note = (kind) => (text) => ({ kind, text })
const trace = {
  schema: 1,
  harness_version: HARNESS_VERSION,
  plan: pre.plan_path,
  spec: pre.spec_path,
  branch: pre.branch,
  base_sha: pre.base_sha,
  head_sha: headNow,
  status: result.status,
  stop_reason: result.reason || null,
  stop_stage: result.stage || null,
  stop_detail: result.status === 'STOPPED' ? result.detail : null,
  slices_in_plan: pre.slices.length,
  slices_done_before_run: pre.slices.filter((s) => s.done).length,
  slices_closed: closed.map((c) => ({ slice: c.slice, failed_rounds: c.failed_rounds })),
  failed_rounds: stats.failed_rounds,
  verifications: stats.verifications,
  verdict: result.verdict || null,
  criteria: result.criteria ? { proven: count('PROVEN'), gap: count('GAP'), unverifiable: count('UNVERIFIABLE') } : null,
  test_first_warnings: stats.red.length,
  release_check: release ? { verdict: release.verdict, risks: release.risks.length } : null,
  mechanical_model: mechanical || null,
  // What the agents said, in the order it happened: the text an analysis needs.
  events: stats.events.concat(
    stats.red.map(note('test_first_warning')),
    stats.notes.assumptions.map(note('assumption')),
    stats.notes.concerns.map(note('concern')),
    release ? release.risks.map((r) => ({ kind: 'release_risk', text: `${r.check}: ${r.what_fails} — ${r.evidence}` })) : [],
  ),
}
// LIMITATION: the trace holds no token or cost figure and not the full transcript of each agent,
// because the script cannot read the run transcripts — revisit when a workflow can read its own usage.
const traceText = JSON.stringify(trace, null, 2)
const written = await agent(
  `Write the trace of this run to a file outside the repository. Change nothing in the repository.

1. \`git rev-parse --show-toplevel\`: the repository name is the last component of the path it prints.
2. \`date -u +%Y%m%dT%H%M%SZ\`: the stamp.
3. \`mkdir -p ${recordsDir}/<repository name>\`
4. Write \`${recordsDir}/<repository name>/<stamp>.json\` holding exactly the JSON between the two marker lines below: every character, nothing added, nothing reworded.
5. \`wc -m <the file>\`

-----BEGIN TRACE-----
${traceText}
-----END TRACE-----

Report path (the absolute path of the file) and chars (the number wc printed).`,
  { agentType: STEP, model: mechanical, label: 'delivery record', effort: 'low', schema: { type: 'object', properties: { path: STR, chars: { type: 'number' } }, required: ['path', 'chars'] } },
)
// A copy that lost or gained text is reported, not trusted: one trailing newline is the only difference allowed.
const intact = Boolean(written) && (written.chars === traceText.length || written.chars === traceText.length + 1)
if (written && !intact) log(`the trace at ${written.path} has ${written.chars} characters, ${traceText.length} expected: do not use it`)
return {
  ...result,
  release_check: release ? { verdict: release.verdict, risks: release.risks, not_verified: release.not_verified, report: release.report } : null,
  record_path: intact ? written.path : null,
  ...(release && release.risks.length ? { next: 'Nothing was pushed or merged. Show the user the release risks first; they decide what to fix. Then ask whether to run intent-ops:flow-reviewer or go straight to intent-ops:branch-shipper.' } : {}),
}
