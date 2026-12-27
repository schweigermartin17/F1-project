# 031 – An archive that never reports a success it did not have

## Why

A review on 27 December 2026 reproduced three ways in which the archiver can report a consolidated session that is
not one:

- A part with only unreadable or schema-invalid lines yields zero rows. The archiver still writes the final file
  (one line break), deletes the parts and announces the session. With mixed parts only the bad lines go missing,
  which is harder to notice. The dropped lines are not kept anywhere.
- If the final file is written and deleting the parts then fails, the announcement is never sent. On the next run
  the existing final file makes the archiver skip the session for good; the parts stay behind.
- Parts that arrive after a session was consolidated are never added, for the same reason.

No real data loss was found. The bucket is versioned, but old versions expire.

## Acceptance criteria

1. Every non-blank line read from the parts ends up in exactly one place: the final file (valid) or a rejected file next to
   it (unreadable or schema-invalid, kept verbatim with the part it came from). Lines read = valid + rejected.
2. A session without a single valid line gets no final file, keeps its parts and is not announced. Its lines are
   still kept as rejected. The run reports it and logs an error line.
3. Parts are deleted only after the final file is written and the session has been announced. A failure in
   between leaves the parts in place.
4. A session whose final file exists and that still has idle parts (failed delete, failed announcement, late
   parts) is merged again: existing final lines plus the parts, without duplicates, then announced and cleaned up.
5. Running the archiver twice over the same input yields the same final file and no second change.
6. No new alarm, no new custom metric, no new AWS resource: the monthly footprint stays as it is.
7. An existing final or rejected file that cannot be read is never treated as missing, and a line in it that no
   longer passes moves to the rejected file. Two overlapping runs cannot overwrite each other (conditional writes).
8. A failure in one session does not keep the other sessions of the run from being archived.
9. A line with a null payload or a foreign `session_id` is rejected, not archived.
10. `CLAUDE.md` no longer calls phase 5 a stub while the README calls it deployed.
