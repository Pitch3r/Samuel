import { Fragment } from "react";
import { emailBreaks } from "@/lib/utils";

/** An email address that stays whole, and wraps between its parts only where a line is too narrow for it. */
export function EmailText({ email }: { email: string }) {
  return (
    <span className="inline-block max-w-full [overflow-wrap:anywhere]">
      {emailBreaks(email).map((part, index) => (
        <Fragment key={part}>
          {index > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </span>
  );
}
