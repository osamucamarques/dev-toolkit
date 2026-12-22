## Java

- Format with the project formatter task (for example `./gradlew googleJavaFormat`) before every commit; run `./gradlew test` before reporting a change as done.
- Identifiers, comments, Javadoc, log messages, and test assertion messages are in English. Specs, plans, and conversation may use another language.
- No reflection in production code (`BeanUtils.copyProperties`, `ReflectionUtils`, `Field.setAccessible`): write explicit code or use compile-time tools such as Lombok. Ask before adding a framework mechanism that relies on reflection.
- The full standard is `.claude/rules/code-standard.md`; it loads for `src/**/*.java`.
