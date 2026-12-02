---
'@guello/oxlint-plugin': minor
---

Each `func-style` message shows the function name when the function has a name. Each `no-inferrable-return-type` message shows the return type. Each message also tells how to correct the problem. The location of each report is the function name, the return type or `export default`, and not the full declaration. If a report moves to a different line, you must move its `oxlint-disable-next-line` comment to the line above the report.
