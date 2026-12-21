# Contributing

Keep code and technical notes in English. For code touching a legacy engine record the exact source/engine revision, hashes, tool versions, observed mechanism and test results. Mark reconstructed examples clearly. Prefer source APIs when available, use bounded reads and exact assertions for patch anchors, never remove hash guards to accept an unknown module.

Before proposing graphics or sound, provide creation provenance, input/reference rights, source dimensions, palette/transparency, frame direction/action mapping, target engine version and checksums. Do not commit retail game files or personal saves, game archives, private URLs or credentials. Keep all generated test folders ignored. Do not add uncertain resources. Preserve third-party notices.

Run [reproduction checks](REPRODUCING.md) and [synthetic examples](examples/README.md). Test with clean dependencies and update [validation](docs/validation.md). Do not claim native/browser gameplay was tested if only a format parser or module check ran. Review diff and Git history before committing. Avoid changing the working engine or its generated JS without a matching verified rebuild. Use focused commits and avoid destructive history edits.
