import type { ReactNode } from "react";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { ReviewPostProps } from "./review-post-types";

export function Byline({
  author,
  date,
  follow,
  stackedDate = false,
}: Pick<ReviewPostProps, "author" | "date"> & {
  follow?: ReactNode;
  stackedDate?: boolean;
}) {
  const initials = author.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar>
          <AvatarImage src={author.avatarUrl ?? undefined} alt="" />
          <AvatarFallback className="bg-avatar text-xs text-foreground">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 text-sm">
          <strong>
            {author.href ? (
              <Link href={author.href} className="hover:text-primary">
                {author.name}
              </Link>
            ) : (
              author.name
            )}
          </strong>
          {follow}
          {stackedDate && (
            <time className="block text-xs text-subtle">{date}</time>
          )}
        </div>
      </div>
      {!stackedDate && (
        <time className="shrink-0 text-right text-xs text-subtle">{date}</time>
      )}
    </div>
  );
}
