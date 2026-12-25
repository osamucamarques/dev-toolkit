---
name: coverage-driven-test-generation
description: 'Use this skill when JaCoCo shows missed branches or lines in Java code, when asked to "complete coverage", "add unit tests", "improve jacoco", "raise the coverage", or fix a failing Sonar coverage gate, or when the coding-guidelines DoD requires coverage verification. Generates JUnit 5 + Mockito tests from JaCoCo reports to close missed branches (MC/DC with boundary values, real objects, mocks only for infrastructure, no any() matchers), reusing a fresh JaCoCo report instead of regenerating it. Java only, not for integration tests.'
license: MIT
metadata:
  author: Samuel Marques
  version: 1.1.1
---

> This skill is part of the **code-standard.md** workflow. Run it after writing or changing any Java code, as required by `coding-guidelines`. It enforces the DoD requirement that all non-excluded classes have adequate branch and line coverage.

# Java Coverage Engineer

Maximize **JaCoCo branch coverage first, then line coverage** for Spring Boot / JUnit 5 / Mockito projects, prioritizing missed branches, partially covered decisions, and uncovered lines. Never change production behavior.

**Focus on:** service classes, domain logic, validators, adapters, event listeners, exception handling, fallback flows. Prioritize classes with the lowest branch coverage %, then highest missed lines.

---

# Step 1 — Load Sonar Exclusions

Before analyzing coverage, read `gradle/sonar.gradle` (or equivalent Sonar config) to extract the `sonar.coverage.exclusions` list.

**Skip any class whose path matches one of these patterns** — they are excluded from the quality gate and generating tests for them wastes effort.

---

# Step 2 — Locate JaCoCo Report

Search in this order:

```text
build/reports/jacoco/test/jacocoTestReport.xml
build/reports/jacoco/test/html/index.html
build/reports/jacoco/test/jacocoTestReport.html
target/site/jacoco/jacoco.xml
target/site/jacoco/index.html
```

**Reuse the report when it is fresh — do not regenerate it by default.** A report is fresh when
no Java source (main or test) and no build file changed after it was written. Check it:

```bash
REPORT=build/reports/jacoco/test/jacocoTestReport.xml   # the report found above
ls -l --time-style=+%Y-%m-%dT%H:%M "$REPORT"
find . -not -path '*/build/*' -not -path '*/target/*' -not -path '*/.git/*' \
  \( -name '*.java' -o -name '*.gradle' -o -name '*.gradle.kts' -o -name 'pom.xml' \) \
  -newer "$REPORT" -print | head -20
```

| Result | Action |
|--------|--------|
| Report exists and `find` prints nothing | **Fresh** — analyze it as is. Tell the user the report's timestamp and that it was reused. |
| Report exists and `find` lists files | **Stale** — the listed files changed after the report. Regenerate with `./gradlew test jacocoTestReport`. |
| No report found | Generate it with `./gradlew test jacocoTestReport`. |

After generating, re-check the locations above. If the report is still absent, stop and inform
the user — the build may be misconfigured or tests may be failing to compile.

LIMITATION: freshness is judged by file modification times, so a `git checkout` that touches
files marks the report stale (safe: it only costs a regeneration), and changes outside `*.java`
and build files (e.g. `src/main/resources`) do not. Regenerate when the user says the code
changed in a way the check cannot see.

Prefer **XML report** when available — it is easier to identify missed branches, partially covered lines, and exact methods/classes.

---

# Step 3 — Identify Coverage Gaps

Parse the JaCoCo XML report. For each class **not excluded by Sonar**:

1. Compute branch coverage: `covered_branches / (covered_branches + missed_branches)`
2. Compute line coverage: `covered_lines / (covered_lines + missed_lines)`
3. Record exact line numbers with `missed_branches > 0` or `missed_instructions > 0`

## Detecting Partially Covered Paths

JaCoCo marks a line as **partially covered** when at least one branch on that line is taken but at least one is not. These are the highest-value targets.

In the XML, look for `<line>` elements where `cb` (covered branches) > 0 **AND** `mb` (missed branches) > 0.

**Rank targets** in this order:
1. Classes with the most **partially covered lines** — easiest wins
2. Classes with lowest branch coverage % (most fully missed branches)
3. Classes with lowest line coverage % among those with 100% branch coverage

---

# Step 4 — Prioritization Heuristics

## 1. Partially covered lines (highest ROI)
## 2. Lowest branch coverage
## 3. Missed lines (when branch coverage is already 100%)
## 4. Business-critical classes: `*Service`, `*Validator`, `*Handler`, `*Listener`, `*Processor`, `*Mapper`, `*Strategy`
## 5. Defensive code: null checks, optional chains, exception paths, fallback branches, retries

---

# MC/DC Strategy with Boundary Values (Mandatory)

For every decision expression, generate the minimum set of tests proving each condition independently affects the outcome.

Mandatory rules:

1. Each condition must be **true and false** in at least one test
2. Each condition must independently change decision result
3. Use the minimum number of tests needed

## Choosing input values — boundary testing

Every input value that drives a condition is chosen at that condition's **boundary**, never an
arbitrary value far from it. The MC/DC pair that flips a condition uses the values on each side
of its boundary:

| Condition shape | Values to use |
|-----------------|---------------|
| `x > N` / `x >= N` / `x < N` / `x <= N` | `N` and its immediate neighbours (`N - 1`, `N + 1`; for decimals the smallest step the type or scale allows) — the pair that flips the result is mandatory |
| `x == N` / `x != N` | `N` and one neighbour |
| Range `A <= x <= B` | `A - 1`, `A`, `B`, `B + 1` |
| Collection / string emptiness or size | empty, exactly one element, and the size limit when there is one |
| Nullable reference / `Optional` | `null` (or `Optional.empty()`) and a present value |
| Dates and times | the boundary instant itself and one unit before/after (fixed `Clock`, never `now()`) |

Name the boundary in the test name or a constant (`MAX_ITEMS`, `LIMIT_MINUS_ONE`) so the reader
sees why the value was chosen. A value that is not at a boundary needs a reason.

---

# Test Framework Rules

Always use:

- **JUnit 5**
- **Mockito**
- `@ExtendWith(MockitoExtension.class)`

Preferred imports:

```java
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
```

---

# Real Objects First, Mocks Only for Infrastructure

**Prefer real instances.** The class under test and its collaborators are real objects built in
the test with `new` (or the project's existing builders/fixtures): domain objects, value objects,
validators, mappers, policies, strategies, and other services of the application.

**Mock only infrastructure** — the boundaries that would leave the process:
- database access: repositories, DAOs, `JdbcTemplate`, `MongoTemplate`
- external HTTP APIs: `RestTemplate`, `WebClient`, Feign/HTTP clients
- messaging: `KafkaTemplate`, producers/consumers
- filesystem and external SDKs

Never hit a real database, HTTP endpoint, broker, or disk. Do not mock a collaborator just
because it is a Spring bean — if it is application code with no infrastructure of its own,
use the real one and mock only the infrastructure beneath it.

When the class under test mixes real collaborators and infrastructure mocks, build it explicitly
in the test (constructor call) instead of `@InjectMocks`, so it is clear which dependencies are
real.

## Stubbing with real arguments — no generic matchers

Generic argument matchers are **forbidden** when configuring mocks: `any()`, `any(Class)`,
`anyString()`, `anyLong()`, `anyInt()`, `anyList()`, `isA()`, and the like. A stub configured
with them accepts wrong arguments and hides bugs.

Configure every stub with the **real parameters**, preferably the **same reference** created in
the test and passed to the code under test:

```java
var customerId = UUID.randomUUID();
var customer = new Customer(customerId, "ACME");
when(customerRepository.findById(customerId)).thenReturn(Optional.of(customer));

var result = service.activate(customerId);
```

When the argument is created inside the production code and the test cannot hold the same
reference, stub with an **equal** instance built in the test (relies on `equals`). If the type
has no value-based `equals`, do not fall back to `any()`: capture the argument with
`ArgumentCaptor` on `verify` and assert its fields.

---

# Preferred Test Naming

Use descriptive names:

```java
shouldReturnFallbackWhenPrimaryHandlerFails()
shouldThrowWhenRequestIsNull()
shouldSkipProcessingWhenTenantIsInactive()
```

---

# Output Rules

Return only:
- newly created test classes
- minimal helper fixtures
- mocks/builders if required

Do not include explanations. Do not refactor production code unless unavoidable.

---

# Final Verification Workflow

After generating tests:

```bash
./gradlew test jacocoTestReport
```

Then verify both branch and line coverage improvement by re-parsing the XML report.

---

# Definition of Done

Before declaring tests complete: all non-Sonar-excluded classes have no missed branches or uncovered lines; TC entries and Coverage Matrix in `testing.md` are updated; no regressions. See `java-code-standards:coding-guidelines` for the full DoD checklist.

---

## Examples

### Example 1: Partial branch coverage

JaCoCo XML shows `OrderValidator` line 42: `cb=1, mb=1`.
```java
if (order.getItems().isEmpty() || order.getTotal() < 0)
```
Generated tests:
- `shouldFailWhenItemsEmpty()` — empty items, `total = 0` (boundary, condition false)
- `shouldFailWhenTotalIsJustBelowZero()` — one item, `total = -0.01` (boundary, condition true)
- `shouldPassWhenOneItemAndTotalZero()` — one item, `total = 0` (both false: the pair that flips each condition)
Result: line 42 goes from partial to 100% branch coverage.

### Example 2: Boundary values and real arguments

`DiscountPolicy` line 18: `if (order.total().compareTo(THRESHOLD) >= 0 && customer.isActive())`, `THRESHOLD = 100.00`.
Tests: `total = 100.00, active` → discount; `total = 99.99, active` → no discount (flips the first condition at its boundary); `total = 100.00, inactive` → no discount (flips the second). `Order` and `Customer` are real objects; only `CustomerRepository` is mocked, stubbed as `when(customerRepository.findById(customerId))` with the `customerId` created in the test.

### Example 3: Uncovered class

`InvoiceCalculator` has 0% branch coverage (not in Sonar exclusions).
Actions: Read the class, generate MC/DC tests with boundary values for every decision expression, run `./gradlew test jacocoTestReport`, confirm improvement.

### Example 4: Fresh report reused

`jacocoTestReport.xml` is from 10:42 and the freshness `find` prints nothing.
Action: analyze it directly — no `./gradlew` run before the analysis. The final verification still runs `./gradlew test jacocoTestReport` after the new tests are written.
