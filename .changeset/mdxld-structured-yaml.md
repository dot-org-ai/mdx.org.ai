---
"mdxld": major
---

Frontmatter now uses YAML 1.2 by default. Read standalone mappings with `parseYaml`.
Nested lists, example rows, quoted strings and the MDX body survive editing.

Before upgrading, remove duplicate keys, expand aliases and quote prose containing
a colon followed by a space. Quote identifiers such as `"001"` to keep them as text.
Invalid mappings now raise errors. Review generated files for formatting and comment changes.
