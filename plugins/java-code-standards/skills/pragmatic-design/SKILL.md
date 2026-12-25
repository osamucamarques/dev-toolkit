---
name: pragmatic-design
description: 'Use this skill when adding or editing code in any feature, bug fix, refactor, or review, even a small one and even when the user does not mention design. Mandatory design check for every code change: decides where knowledge lives (DRY), how deep a module is, what stays hidden, whether a decision is reversible, and which named refactoring fits a smell, without breaking surgical scope. Also use for "refactor this", "clean this up", "code smell", "extract method", "is this abstraction worth it", "too many small classes", "duplicated logic", "technical debt". Use with coding-guidelines, cognitive-driven-development and coupling-analysis.'
license: MIT
metadata:
  author: Samuel Marques
  version: 1.2.1
  derived_from: 'wondelai/skills — pragmatic-programmer, software-design-philosophy, refactoring-patterns, clean-code, domain-driven-design'
  source_url: 'https://github.com/wondelai/skills'
---

# Pragmatic Design

> **Attribution.** Adapted from five skills in the [wondelai/skills](https://github.com/wondelai/skills) catalog, licensed under MIT: [`pragmatic-programmer`](https://github.com/wondelai/skills/tree/main/pragmatic-programmer), [`software-design-philosophy`](https://github.com/wondelai/skills/tree/main/software-design-philosophy), [`refactoring-patterns`](https://github.com/wondelai/skills/tree/main/refactoring-patterns) [`clean-code`](https://github.com/wondelai/skills/tree/main/clean-code) and [`domain-driven-design`](https://github.com/wondelai/skills/tree/main/domain-driven-design). The ideas come from *The Pragmatic Programmer* (Hunt, Thomas), *A Philosophy of Software Design* (Ousterhout), *Refactoring* (Fowler), *Clean Code* (Martin) and *Domain-Driven Design* (Evans).
> **Changes made:** merged the first three into one per-change flow, rewrote the text, resolved the points where the sources contradict each other or the `code-standard.md` rules, and dropped scoring, estimation, knowledge-portfolio and team-process material. From `clean-code`, only command-query separation, side-effect naming, null handling, caller-oriented exceptions, and one word per concept were taken. From `domain-driven-design`, only the anemic-model check and the entity versus value object distinction.

Design judgment applied to the change in front of you. The other skills in this plugin measure (ICP, coupling, coverage); this one decides: where a piece of knowledge lives, what a module hides, whether a step can be undone, and which transformation fixes a smell.

> This skill is part of the **code-standard.md** set. When writing or changing Java code, combine it with `coding-guidelines`, `cognitive-driven-development` and `coupling-analysis`. After writing, run `coverage-driven-test-generation`.

Scale the effort to the change. A one-line fix needs the three questions of step 1 answered in your head and no output. A new class or a restructuring needs the whole flow.

## Precedence

The source books disagree with each other, and some of their advice contradicts rules this plugin already enforces. When two principles pull in opposite directions, the higher line wins:

1. The user's request and its scope (`coding-guidelines` §2 Simplicity First, §3 Surgical Changes).
2. The `code-standard.md` rule and the conventions already present in the surrounding code.
3. The Abstraction Gate and the ICP tiers (`cognitive-driven-development`).
4. The coupling balance (`coupling-analysis`).
5. The principles in this skill.

| Tension | Resolution |
|---------|------------|
| "Extract small methods" vs. "deep modules" | `code-standard.md` asks for short, focused methods and for nested logic to be extracted into well-named methods. Follow it, and let the name decide where to cut: extract a block when its name lets the reader skip the body and the caller becomes simpler. A line count alone does not say where the seam is. Extracting a class goes through the Abstraction Gate. |
| "Leave code better than you found it" vs. surgical changes | Improve the lines your change touches. Report every other smell in the Design notes; do not fix it. A reviewer must be able to trace each changed line to the request. |
| "Keep decisions reversible" vs. simplicity first | Put an interface in front of a dependency when a second implementation exists today, or when the decision is expensive to undo and the dependency is volatile. Otherwise call it directly. |
| "General-purpose interface" vs. no speculation | Choose the simplest interface that covers the callers that exist. General means fewer special cases, not more parameters. |
| "Extract instead of commenting" vs. "comments carry the design" | A name carries *what*. A comment carries *why*, invariants, units, and links to a decision made elsewhere. Use each for its job. |
| "Remove duplication" vs. coincidental similarity | Merge two pieces of code when they encode the same rule and must change together. Two blocks that look alike but answer to different rules stay separate. |

## 1. Before editing

Answer three questions. They take seconds on a small change and prevent most rework on a large one.

**Where does this knowledge already live?** A business rule, a limit, a format, or a mapping has one authoritative home. Search for it before writing it (`grep -rn` for the constant, the field, the message). If it exists, use it, and use its word: when the codebase says `find`, a new `fetch` or `retrieve` for the same idea reads as a different concept and hides the next search. If your change would create a second copy, either reuse the first or, when the copies must diverge, say why in the Design notes. Tolerate a second textual copy; consolidate when a third appears (Rule of Three), because two occurrences rarely show which abstraction is right.

**Is this a behavior change or a structure change?** Never do both in one step, because when a test fails you cannot tell which one broke it. If the existing structure makes the requested change hard, restructure first (preparatory refactoring), verify the tests still pass, then make the behavior change. A preparatory refactoring is in scope only when the request needs it; say so in the Design notes.

**Can this be undone cheaply?** Most code can. A database schema, a persisted data format, an event payload, a public API, or a new framework cannot. For those, stop and state the decision, the cost of reversing it, and the alternative, then ask before implementing. `code-standard.md` (Contracts & Compatibility) holds the compatibility rules.

When the change opens a new path through several layers and the design is uncertain, build a tracer bullet first: the thinnest real implementation that runs end to end (entry point → logic → storage → response) with production-quality code. Integration problems surface on day one instead of at the end. A prototype answers one risky question and is thrown away; label it as such and never promote it.

## 2. While editing

**Make modules deep.** The interface is what a module costs its callers; the implementation is what it gives them. Prefer a small interface over a lot of functionality. Signs of a shallow design:

- A method that only forwards to another method with the same signature (pass-through).
- A class whose interface is as complicated as its body.
- A parameter or configuration option the module could have decided itself. Each one moves a decision to every caller.
- A boolean parameter added to handle one special case.
- Callers that must invoke methods in a fixed order for the module to work.
- A method that both changes state and returns an answer. Keep commands and queries apart, so a caller can ask a question without triggering anything.

When a hard case exists, handle it inside the module so callers stay simple.

**Hide decisions.** Each module owns the decisions callers do not need: a format, a protocol, a storage layout, an algorithm. If changing one decision would force edits in two modules, the knowledge has leaked. Typical leaks are a class that reads a format and another that writes it, steps split by execution order ("read, then validate, then save" as three classes that all know the record layout), and getters that expose the internal collection. A hidden side effect is the same problem in reverse: if `checkPassword()` also starts a session, the caller triggers something its name does not announce. Name the effect or separate it.

A business rule belongs to the object whose data it reads. When a service pulls fields out of an entity through getters, decides, and writes them back through setters, the rule is hidden from the type it constrains and tends to be copied into the next service. Put the rule on the entity or value object; the service coordinates the use case (load, call, save) and decides nothing about the domain.

**Keep changes orthogonal.** Ask how many modules must change if the requirement behind this code changes. The answer should be one. Shared mutable state, static singletons, and framework types in domain signatures raise that number.

**Make contracts explicit and fail fast.** Validate input where it crosses a trust boundary (controller, consumer, external response) and establish invariants in constructors, so an invalid object cannot exist. Inside the boundary, trust the types; do not re-validate what a caller already guaranteed, and do not write handlers for states the types rule out. When an invariant is violated, throw with a message that names the operation, the violation, and the identifying values. Continuing with corrupt state costs more than stopping.

Keep null out of contracts: return an empty collection or an `Optional` when there is nothing to return, and reject a null argument at the boundary. One null return turns into a check in every caller, and the missing check fails far from its cause. Shape exceptions around what the caller can do about them, and translate a third-party exception where its client is wrapped, so the vendor's types stay hidden with the rest of the vendor.

**Name the smell, then the transformation.** When structure has to change, identify the smell and apply the named refactoring that answers it. A name makes the step mechanical and reviewable. Read [references/smell-map.md](references/smell-map.md) for the smell → refactoring table and the guard that applies to each one.

## 3. Changing structure safely

Refactoring preserves behavior; the tests are the proof.

1. Run the tests. If the code has none, write characterization tests that pin the current behavior first. If that is not feasible, do not refactor; report it.
2. Apply one transformation.
3. Run the tests. If they fail, revert the step and take a smaller one. Debugging a failed refactoring mixes two problems.
4. Repeat. Keep structure commits separate from behavior commits.

Before renaming or moving anything, find every caller (`grep -rn`, including tests, configuration, and serialized names). For a public contract, change in parallel: add the new form, migrate callers, deprecate the old form, remove it in a later release.

Do not refactor code that is about to be deleted, and do not optimize while refactoring. Make it clear first; measure before tuning.

## 4. Before declaring done

Check the change, then write the notes.

- No new second home for a rule, limit, or format.
- No new pass-through method, parameter without a current caller, or interface with a single implementation. An interface with one implementation is fine when it is a contract across a deployment boundary, a test seam for infrastructure, or the convention the surrounding code already follows.
- No class created only to lower a number (Abstraction Gate).
- Behavior and structure changes are separable in the diff.
- Hard-to-reverse decisions were stated and approved.
- No new method returns null where an empty collection or an `Optional` fits, and none changes state behind a query name.
- Comments added say why, not what.

### Design notes

End the report with this block when there is something to say. Omit the lines that are empty; when all are empty, write `Design notes: nothing to report.`

```
Design notes
- Applied: <smell> → <refactoring> at <File.java:line>, needed because <reason tied to the request>
- Out of scope: <smell> at <File.java:line>; suggested <refactoring>
- Hard to reverse: <decision>, <how it was kept reversible, or who approved it>
- Duplicated on purpose: <rule> at <File.java:line> and <File.java:line>, because <reason>
```

"Out of scope" is how neglect gets fixed without widening the diff: the user sees the smell and decides when to pay for it.

## Rationalizations to resist

| Thought | What to do |
|---------|------------|
| "While I am here, I will clean this method up." | Report it under Out of scope. |
| "This method is long, so I will split it." | Split where a name removes the need to read the body. If no such name exists, the block is not a unit yet. |
| "An interface will make this easier to swap later." | Add it when the second implementation arrives. |
| "These two blocks look the same, so I will merge them." | Check that they encode the same rule first. |
| "The tests are missing, but the refactoring is obviously safe." | Pin the behavior with a test, or do not refactor. |
| "I will fix the bug and tidy the structure in one pass." | Two steps, two verifications. |

## Examples

### Example 1: Bug fix next to smelly code

User says: "Orders with a 100% coupon show a negative total."
Actions: find the rule (`grep -rn "coupon"`), fix the clamp in `OrderTotalCalculator.total()`, add the test that reproduces it. The method is 80 lines with duplicated tax logic; neither is touched.
Result:

```
Design notes
- Out of scope: Duplicate Code (tax rounding) at OrderTotalCalculator.java:41 and :67; suggested Extract Method
- Out of scope: Long Method at OrderTotalCalculator.java:22; suggested Decompose Conditional on the shipping branch
```

### Example 2: Feature that the structure resists

User says: "Add a boleto payment method."
Actions: `PaymentService.pay()` switches on a type code in three places. Step 1, structure: Replace Conditional with Polymorphism for the existing types, tests green, commit. Step 2, behavior: add `BoletoPayment` with its test. The Abstraction Gate passes because each payment type is a domain concept.
Result:

```
Design notes
- Applied: Switch on type code → Replace Conditional with Polymorphism at PaymentService.java:58, needed because the new method would have added a fourth branch in three places
```

### Example 3: Abstraction that is not worth it

User says: "Send an email when the invoice is paid."
Actions: call the existing `EmailClient` from `InvoiceService`. No `Notifier` interface, no `NotificationFactory`: one implementation exists and the call is cheap to change later.
Result: `Design notes: nothing to report.`
