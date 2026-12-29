import { useSearchParams } from "react-router-dom";

export function useUrlFilter<T extends string>(
  key: string,
  options: readonly T[],
  fallback: T,
) {
  const [params, setParams] = useSearchParams();
  const value =
    options.find((option) => option === params.get(key)) ?? fallback;

  function change(nextValue: T) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (nextValue === fallback) next.delete(key);
        else next.set(key, nextValue);
        return next;
      },
      { replace: true },
    );
  }

  return [value, change] as const;
}
