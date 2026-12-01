import type { ColorValue } from "react-native";
import Svg, { Path } from "react-native-svg";
import { withUniwind } from "uniwind";

const ThemedPath = withUniwind(Path);

// FORK(brand): the fork's own "≠3" mark; TRADEMARK.md forbids reusing the T3 logo.
export function T3Wordmark(props: {
  readonly height: number;
  readonly color?: ColorValue;
  readonly colorClassName?: string;
}) {
  const aspectRatio = 99.4 / 60;
  return (
    <Svg
      // oxlint-disable-next-line t3code/no-untranslated-copy -- product name
      accessibilityLabel="Not3"
      height={props.height}
      width={props.height * aspectRatio}
      viewBox="0 0 99.4 60"
    >
      <ThemedPath
        d="M4 18H46V26H4ZM4 34H46V42H4ZM34 4H41L19 56H12ZM56 6H94V14H56ZM66 26H94V34H66ZM56 46H94V54H56ZM86 6H94V54H86Z"
        color={props.color}
        colorClassName={props.colorClassName}
        fill="currentColor"
      />
    </Svg>
  );
}
