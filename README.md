# backend

To install dependencies:

```bash
bun install
```

To run:

```bash
bun run index.ts
```

To type check:

```bash
bun check
```

Run `bun fmt` to format the code.

This project was created using `bun init` in bun v1.4.5. [Bun](https://bun.com) is a fast all-in-one JavaScript runtime.




## Authentication Architecture

```mermaid
flowchart TD
    A[User] --> B{Valid Session?}
    B -->|Yes| C[Dashboard]
    B -->|No| D[Login]
    D --> E[Create Session]
    E --> C
    C --> F[Place Order]
    F --> G[Verify Passkey]
    G --> H[Authorize Order]
```
