---
name: ISP Inventory useGetMe queryKey fix
description: Orval-generated hooks require explicit queryKey even when used with enabled option; missing queryKey causes TS2741 build failure.
---

When using generated query hooks with options like `enabled`, you MUST also pass `queryKey`:

```tsx
const { data: user } = useGetMe({
  query: {
    enabled: !!token,
    retry: false,
    queryKey: ["getMe"] as any,  // required
  }
});
```

**Why:** The generated hook type `UseQueryOptions` marks `queryKey` as required. Omitting it causes TS2741 and Vite will fail to hot-reload with "Failed to reload" error.

**How to apply:** Any time you use a generated hook with `{ query: { enabled: ... } }`, always add a `queryKey` matching the hook's generated key helper or use `as any` for inline custom keys.
