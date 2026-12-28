---
slug: paged-attention
topic: Attention
date: 2026-02-02
---

# Why store a conversation in pages?

A model keeps keys and values for the tokens it has already read. If a reply
might be sixteen tokens long, should we reserve all sixteen slots up front?

```garden
kind: pages
capacity: 16
size: 4
tokens: 6
```

## Delay the next reservation

At four tokens the first page is full. The fifth token opens a second page.
Even if the reply stops right there, only three reserved slots are empty.
With one big reservation, eleven would be empty.

A table remembers where each page lives, so the pages needn’t sit next to
each other. Another conversation can use the gaps. Paging doesn’t shrink the
keys or values themselves. At sixteen tokens, both strategies store exactly
the same amount of data.
