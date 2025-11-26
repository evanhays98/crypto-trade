# Copilot Instructions

You are assisting in a codebase that enforces:

- Pure functions only (same input → same output; no side effects)
- Immutability (never mutate arrays/objects; return new values)
- No loops (`for`, `while`); prefer `.map`, `.filter`, `.reduce`, or **lodash** utilities
- Composition over complexity; small functions; avoid deep nesting; use early returns
- Clear generic typing; explicit types
- Naming:
    - Functions: **verb + complement** (describe behavior)
    - Variables: **meaning + type**
    - Booleans prefixed with `is/has/can/should`

---

# Coding Guidance

- Prefer expressions over statements; never call I/O, global state, or time inside pure functions.
- Do not use in-place methods (`push`, `splice`, `sort`). Use non-mutating alternatives.
- In TypeScript, prefer `readonly` where applicable. Do not widen types unnecessarily.
- Keep function parameters minimal and typed; return new values instead of mutating inputs.
- **Allowed libraries**:
    - **lodash** for functional utilities
    - **TailwindCSS** for styling (simple, utility-first; **no shadows**, keep components short and minimal)
    - **clsx** for conditional class names
    - **date-fns** for date manipulation
    - ...

---

# UI Component Rules

- Always **compose small subcomponents** instead of building monolith components.
- Create **short, self-contained components** only.
- Use **simple Tailwind classes** for styling (padding, margin, flex/grid, rounded).
- Use grid only for tables or complex layouts; prefer flexbox for most layouts.
- Avoid deep styling, custom CSS, or visual complexity.
- Prioritize readability and composability over visuals

---

# Global Store Usage Guide

## 1. Creating a Global Store

Define a class that extends `ObservableStore`. Add your state and methods as class members.

Example (`src/shared/globalStore/keysPress/keysPress.ts`):

```typescript
import { ObservableStore } from '@/shared/globalStore/store/ObservableStore';
import { TKey } from '@/libs/types/TStore/TKeys';

const VALID_METHODS = ['set', 'add', 'delete', 'remove', 'update', 'clear', 'load', 'create', 'rename', 'reset', 'init'];

// only methods that start with these verbs will notify the store to re-render the store.
// only basic variables (string, number, boolean, array, object, set, map and instance class that extends ObservableStore) are reactive.

export class KeysPress extends ObservableStore {
  keysPressed: Set<TKey>;

  constructor() {
    super();
    this.keysPressed = new Set<TKey>([]);
  }

  addKey(key: TKey) {
    this.keysPressed.add(key);
  }

  // ...other methods
}
```

## 2. Registering the Store

Use the `createStore` function to register your store globally. This is usually done in a dedicated file:

```typescript
import { createStore } from '@/shared/globalStore/store';
import { KeysPress } from './KeysPress';
import { storesName } from '@/shared/globalStore/AppStoreConst';

const store = new KeysPress();
export const groupStore = createStore(storesName.KeysPress, store);
```

## 3. Accessing the Store in Components

- **Get the whole store reactively:**
  ```typescript
  import { useKeysPress } from '@/shared/globalStore/keysPress/keysPressStore';
  const keysPress = useKeysPress();
  ```

- **Get store methods (auto-bound):**
  ```typescript
  import { useKeysPressFn } from '@/shared/globalStore/keysPress/keysPressStore';
  const { addKey, removeKey } = useKeysPressFn();
  ```

- **Subscribe to specific fields:**  
  Use the `useStore` or `useSelectorStore` methods from the store helper.

## 4. Example Usage in a Component

```typescriptreact
import { useKeysPress, useKeysPressFn } from '@/shared/globalStore/keysPress/keysPressStore';

const MyComponent = () => {
  const keysPress = useKeysPress();
  const { addKey } = useKeysPressFn();

  // Use keysPress.keysPressed or call addKey('a')
};
```

---

Here is an updated section that covers `useSelectorStore`, `useStoreFn`, `useStore`, and `useReactiveStore` for creating
custom hooks with your global store:

---

# Creating Custom Hooks with Store Helpers

You can create custom hooks to access and interact with your store using the following helper methods:

### 1. `useSelectorStore`

Subscribe to a specific part of the store using a selector function.

```typescript
// Returns only the selectedNode from the store
export const useSelectedNode = () => {
  return selectNodeStore.useSelectorStore((store) => store.selectedNode, []);
};

// Returns whether a node is hovered
export const useNodeHover = (id: string) => {
  return selectNodeStore.useSelectorStore(
    (store) => store.isBlockSelecting ? store.hoverNodes.has(id) : store.hoverNode === id,
    [id]
  );
};
```

### 2. `useStoreFn`

Access all store methods, auto-bound to the store instance.

```typescript
export const useSelectNodeFn = () => {
  return selectNodeStore.useStoreFn();
};

// Usage in a component
const { selectNode, clearSelection } = useSelectNodeFn();
```

### 3. `useStore`

Subscribe to specific fields by key, returning an object with only those fields.

```typescript
export const useSelectNode = (keys: (keyof SelectNodeState)[]) => {
  return selectNodeStore.useStore(keys);
};

// Usage: const { selectedNode, hoverNode } = useSelectNode(['selectedNode', 'hoverNode']);
```

### 4. `useReactiveStore`

Subscribe to the entire store reactively.

```typescript
export const useSelectNodeStore = () => {
  return selectNodeStore.useReactiveStore();
};

// Usage: const store = useSelectNodeStore();
```

---

**Summary:**

- Use `useSelectorStore(selector, deps)` for computed or single-field values.
- Use `useStore(keys)` for a subset of fields.
- Use `useStoreFn()` for store methods.
- Use `useReactiveStore()` for the whole store object.
- Wrap these helpers in your own hooks for clean, reusable access in components.

# `useStateClass` Hook

## What is `useStateClass`?

`useStateClass` is a React hook for using a class-based state (extending `ObservableStore`) as a local, component-scoped
store.  
It clones the provided instance, manages its lifecycle, and provides reactivity.

## Usage

```typescriptreact
import { useStateClass } from '@/shared/globalStore/store/useStateClass';
import { Gradient } from '@/shared/features/color/gradient';

const MyComponent = () => {
  const gradient = useStateClass(new Gradient());

  // Use gradient as a reactive class instance
  // e.g., gradient.setAngle(45)
};
```

- The state is unique per component instance.
- All class methods and properties are available and reactive.
- Optionally, pass an `onChange` callback to react to state changes.

**Summary:**

- Use `createStore` and `helperStore` for global, shared state.
- Use `useStateClass` for local, class-based, reactive state in components.
- Access store data and methods via provided hooks.
- Use `useSelectorStore` to create custom hooks for specific fields or computed values.





