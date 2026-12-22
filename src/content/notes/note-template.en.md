---
title: "[Note title: what I learned]"
date: 2026-12-18
tags: security, xss
summary: "[1–2 sentences for the list of notes: what the note is about and what follows from it.]"
---

> This is a template. Copy this file, give it a new name (e.g. `xss-basics.en.md`) and replace the text in [brackets]. The Polish version is a file with the same name ending in `.pl.md`.

## Context

[Where the topic comes from: a Sekurak course, a lab, a situation at work. 2–3 sentences.]

## What I learned

- [The most important thing]
- [The second thing]
- [Something that surprised me]

## Example

[A short description of the example.] Put code and payloads in code blocks: the page shows them as text and never runs them.

```html
<script>alert(document.domain)</script>
```

```bash
curl -i "https://app.local/api/orders/1002" -H "Authorization: Bearer <token>"
```

## How I test it

1. [First step]
2. [Second step]
3. [How I can tell the application is vulnerable]

## Sources

- [Name of the course or article](https://sekurak.pl)
