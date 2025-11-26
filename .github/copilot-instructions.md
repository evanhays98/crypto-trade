# Copilot Instructions for Snipift

## Architecture Overview

This is a **React + Vite + TypeScript** PWA for AI-assisted coding. Uses a custom observable store system instead of Redux/Zustand.

**Key directories:**

- `src/app/` - App entry, routing (`App.tsx`, `AppRouter.tsx`, `main.tsx`)
- `src/features/` - Feature modules (e.g., `home/`)
- `src/shared/` - Reusable components, hooks, utilities, and global store
- `src/shared/globalStore/store/` - Custom reactive store implementation

## Code Style Rules

**Functional programming required:**

- Pure functions only (same input → same output)
- **No mutations** - never use `push`, `splice`, `sort` in-place; return new values
- **No loops** - use `.map`, `.filter`, `.reduce`, or lodash utilities
- Use early returns, avoid deep nesting

**Naming conventions:**

- Functions: `verb + complement` (e.g., `loadSettings`, `createStore`)
- Variables: `meaning + type` (e.g., `userList`, `selectedNode`)
- Booleans: prefix with `is/has/can/should`

## Global Store System

Custom reactive store built on `ObservableStore` class (not Redux/Zustand).

**Creating a store:**

```typescript
// 1. Define class extending ObservableStore
export class MyStore extends ObservableStore {
  myValue: string = '';

  setValue(val: string) {
    // Methods starting with set/add/delete/update/clear/load/create/rename/reset/init trigger reactivity
    this.myValue = val;
  }
}

// 2. Register in dedicated store file
import { createStore } from '@/shared/globalStore/store';
import { storesName } from '@/shared/globalStore/AppStoreConst';

export const myStore = createStore(storesName.MyStore, new MyStore());

// 3. Export hooks
export const useMyStore = () => myStore.useReactiveStore();
export const useMyStoreFn = () => myStore.useStoreFn();
```

**Store hooks:**

- `useReactiveStore()` - subscribe to entire store
- `useStore(keys)` - subscribe to specific fields
- `useStoreFn()` - get auto-bound methods
- `useSelectorStore(selector, deps)` - computed/derived values

**Local class state:** Use `useStateClass(new MyClass())` for component-scoped reactive class instances.

## UI Components

**Styling:**

- Use **Tailwind CSS** with utility classes only
- Use `cn()` from `@/shared/utils/cn` for conditional classes (combines clsx + tailwind-merge)
- **No shadows**, keep components minimal
- Prefer flexbox; use grid only for tables/complex layouts

**Component patterns:**

```tsx
// Small, composable components
const MyComponent: React.FC<Props> = ({ value, className }) => {
  return (
    <div className={cn('flex items-center gap-2 p-4', className)}>{value}</div>
  );
};
```

**Shared components:** `src/shared/components/` - Button, Dialog, Form, Select, etc.

## Data Persistence

Uses **IndexedDB** via `idb` library. See `src/shared/utils/dbHelp.ts`:

```typescript
import { saveInDb, getFromDb } from '@/shared/utils/dbHelp';
await saveInDb({ tableName: 'MyTable', data: myObject });
const data = await getFromDb<MyType>('MyTable');
```

## Development Commands

```bash
npm run dev      # Start Vite dev server (port 3000) + Tailwind watch
npm run build    # Production build
npm run preview  # Preview production build
npm run ctx      # Generate raw context (writeRaw.cjs)
```

## Path Aliases

Use `@/` to reference `src/`:

```typescript
import { Button } from '@/shared/components/Button';
import { cn } from '@/shared/utils/cn';
```

## Key Libraries

- **lodash** - functional utilities (required over native loops)
- **formik + yup** - form handling
- **react-query** - server state
- **framer-motion** - animations
- **react-router-dom** - routing
