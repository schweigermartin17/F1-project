# 019 – A watchdog that reaches the phone

## Why

In autumn 2026 six predictions and three archives failed, and nobody noticed for weeks. The alarms were not missing:
CloudWatch fired on every one of those days and sent its e-mail (alarm history, 20–22 and 29 November, 6 December).
The e-mails were not read. They are terse, in English, arrive in a mailbox between newsletters, and each alarm
returned to OK by itself within the hour, which reads as "resolved".

An alarm says "a function raised an error". What the owner needs to know is "the prediction for Sunday's race is
missing", in German, on the phone, and for as long as it stays missing.

## What

- **US-1** As the owner I get a reminder on my phone on the morning after a race weekend when its prediction or its
  evaluation is missing, or when one of the sites does not answer.
- **US-2** The reminder says what is missing in one sentence and is not repeated every day for the same problem.
- **US-3** When everything is fine, I hear nothing.

## Acceptance

1. A check compares what should exist (races of the last three weeks) with what the public API serves.
2. New problems create one reminder in the Apple Reminders list "Zentrale"; a problem already reported is not
   reported again; a problem that disappeared is forgotten, so it would be reported if it came back.
3. The check needs no AWS credentials and no private data: it reads only the project's own public endpoints and the
   public race calendar.
4. It runs daily on the Mac mini. If the check itself cannot run (no network), it stays silent and logs.

## Out of scope

Replacing the CloudWatch alarms (they stay); checks that need AWS credentials (schedules, log contents).
