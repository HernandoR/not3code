import type { SVGProps } from "react";

// FORK(brand): the fork's own "≠3" mark; TRADEMARK.md forbids reusing the T3 logo.
export function T3Wordmark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} viewBox="0 0 99.4 60" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M4 18H46V26H4ZM4 34H46V42H4ZM34 4H41L19 56H12ZM56 6H94V14H56ZM66 26H94V34H66ZM56 46H94V54H56ZM86 6H94V54H86Z"
        fill="currentColor"
      />
    </svg>
  );
}
