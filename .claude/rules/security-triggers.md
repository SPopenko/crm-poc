---
paths: []
---

# Security Review Triggers

The `quality-reviewer` does the security review (there is no separate security
agent). Always review the security aspects when the diff touches any of:

- Authentication or authorization code
- User input handling (forms, URL params, request body)
- Database queries or migrations
- File system operations
- External API calls
- Cryptographic operations
- Payment or financial code
- Supabase RLS policies

When in doubt: ask for the security review. False positives are cheap,
missed vulnerabilities are not.