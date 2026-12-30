# Smell → Refactoring Map

> **Attribution.** Adapted from [`refactoring-patterns`](https://github.com/wondelai/skills/tree/main/refactoring-patterns), [`software-design-philosophy`](https://github.com/wondelai/skills/tree/main/software-design-philosophy) and, for a few rows, [`clean-code`](https://github.com/wondelai/skills/tree/main/clean-code) and [`domain-driven-design`](https://github.com/wondelai/skills/tree/main/domain-driven-design) in the [wondelai/skills](https://github.com/wondelai/skills) catalog, licensed under MIT. The smell and refactoring names are from *Refactoring* (Fowler) and *Clean Code* (Martin).
> **Changes made:** reduced to one table per area, added a guard column tied to the Abstraction Gate, `coupling-analysis` and `code-standard.md`, and added the "Too much structure" section.

Read this when a change needs a structural transformation, or when you list smells in the Design notes. Each row names the smell, how to recognize it, the refactoring that answers it, and the guard that stops the refactoring from making things worse.

Every transformation follows the cycle in SKILL.md §5.3: tests green, one step, tests green.

## Contents

- [Inside a method](#inside-a-method)
- [Conditionals](#conditionals)
- [Data](#data)
- [Responsibilities between classes](#responsibilities-between-classes)
- [Too much structure](#too-much-structure)
- [Changes that span the codebase](#changes-that-span-the-codebase)

## Inside a method

| Smell | Signal | Refactoring | Guard |
|-------|--------|-------------|-------|
| Long Method | The reader has to simulate the body to know what it does; blocks are introduced by "what" comments | Extract Method, one block at a time | The new name must make the body skippable. If you cannot name it without "and" or "helper", leave it inline. |
| Duplicate Code | The same rule is written in two places and both must change together | Extract Method; Move Method to the class that owns the data | Confirm it is the same rule, not the same shape. Wait for the third occurrence when unsure. |
| Temp reused for two meanings | One variable assigned twice for unrelated purposes | Split Variable | None. |
| Method tangled in locals | Extraction fails because every block reads and writes the same locals | Replace Method with Method Object | The new class is an extraction: run the Abstraction Gate. |
| Needless indirection | A method whose body is as clear as its name, used once | Inline Method | None. |
| Output argument | A method that returns its result by mutating a parameter | Return the value, or move the method to the object it mutates | None. |
| Command and query in one | A method that changes state and returns an answer about it | Separate Query from Modifier | Atomic operations whose contract is both (`Map.putIfAbsent`, `Iterator.next`) stay as they are. |

## Conditionals

| Smell | Signal | Refactoring | Guard |
|-------|--------|-------------|-------|
| Deep nesting | The main path is indented three or more levels behind edge cases | Replace Nested Conditional with Guard Clauses | Guards handle edge cases only; keep the main path as the last, unindented block. |
| Opaque condition | A boolean expression the reader must decode | Decompose Conditional (name the condition) | None. |
| Repeated switch on a type | The same `switch`/`if` chain on a type code appears in several methods | Replace Conditional with Polymorphism (interface or enum with behavior) | Each branch must be a real concept in the domain. A single switch in one place is fine as it is. |
| Scattered null checks | `if (x == null)` for the same value in many callers | Introduce Special Case, or return `Optional` at the source | Do not add null checks the types already rule out. |
| Hidden assumption | Code that only works when a condition holds, and nothing says so | Introduce a precondition check at the boundary | Inside the boundary, prefer a type that makes the invalid state impossible. |

## Data

| Smell | Signal | Refactoring | Guard |
|-------|--------|-------------|-------|
| Magic number or string | A literal whose meaning is known only from context | Replace with a named constant | Put it in the class that owns the rule, not in a shared `Constants` class. |
| Primitive Obsession | A `String` or `long` carrying a domain meaning (CPF, money, tenant id) and validated in several places | Replace Primitive with a value object (a `record` with validation in the constructor) | Worth it when the validation or behavior is repeated. One use does not justify a type. A value object is defined by its attributes and is immutable; a concept that keeps its identity while its attributes change is an entity, with an ID. |
| Data Clump | The same group of parameters travels together through several signatures | Introduce Parameter Object | The group needs a name from the domain. |
| Exposed collection | A getter returns the internal mutable list | Encapsulate Collection (return an unmodifiable view, add intent-revealing mutators) | None. |
| Long Parameter List | A caller has to supply values the method could obtain itself | Preserve Whole Object; Introduce Parameter Object | Do not hide a dependency inside a wide object just to shorten the list. |

## Responsibilities between classes

| Smell | Signal | Refactoring | Guard |
|-------|--------|-------------|-------|
| Anemic model | A service reads an entity's fields, applies a business rule, and sets the result back; the entity has only getters and setters | Move Method into the entity or value object that owns the data | Orchestration (load, call, save, publish) stays in the service. Out of scope when the rule is not part of the change: report it. |
| Feature Envy | A method uses another class's data more than its own | Move Method | Check the coupling direction with `coupling-analysis` when it crosses a package. |
| Divergent Change | One class is edited for unrelated reasons | Extract Class along the reason for change | Abstraction Gate. |
| Large Class | Fields and methods form two groups that rarely interact | Extract Class | Abstraction Gate. An ICP of 8–9 with a coherent responsibility is tolerated; do not split it. |
| Message Chain | `a.getB().getC().doIt()` in a caller | Hide Delegate | If the wrapper only forwards, you have created a Middle Man. |
| Inappropriate Intimacy | Two classes read each other's internals | Move Method / Move Field, or merge the classes | Merging is a valid result. |
| Temporal decomposition | Classes named after steps (`Reader`, `Validator`, `Writer`) that all know the same format | Merge into one module that owns the format | This lowers the class count on purpose. |

## Too much structure

These smells come from over-applying the tables above. The fix is to remove structure.

| Smell | Signal | Refactoring | Guard |
|-------|--------|-------------|-------|
| Middle Man / pass-through | A class or method that only forwards calls | Remove Middle Man; Inline Method | Keep it when it is a deliberate boundary (anti-corruption layer, published contract). |
| Shallow class | A class with one short method and no decision of its own | Inline Class | None. |
| Speculative Generality | An interface with one implementation, an unused parameter, a hook nobody calls | Collapse Hierarchy; Remove Parameter; Inline Class | Keep the interface when it is a contract across a deployment boundary or a test seam for infrastructure. |
| Dead or commented-out code | An unused method, an unreachable branch, a block left in comments | Remove Dead Code; version control keeps the history | Delete only what your change orphaned. Report the rest: reflection, configuration, or another service may still call it. |
| Lazy extraction | `XHelper`, `XProcessor`, `XPart2` that exist to lower a metric | Inline Class back into the owner | This is the Abstraction Gate applied in reverse. |

## Changes that span the codebase

| Situation | Technique | Guard |
|-----------|-----------|-------|
| Shotgun Surgery: one rule change needs edits in many classes | Move Method / Move Field until the rule has one home | Out of scope for a change that only touches one of the copies: report it. |
| Renaming or changing a public method, endpoint, or event field | Parallel Change: add the new form, migrate callers, deprecate, remove later | `code-standard.md` Backward Compatibility applies. |
| Replacing an implementation that many callers use | Branch by Abstraction: introduce the seam, move callers to it, swap behind it, remove the old path | The seam is justified because two implementations exist during the migration. |
