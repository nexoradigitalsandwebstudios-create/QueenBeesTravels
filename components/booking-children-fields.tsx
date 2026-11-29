"use client";

import { FREE_CHILD_AGE_LIMIT, MAX_CHILD_AGE } from "@/lib/constants";
import { childPaysFare } from "@/lib/booking-fare-preview";

// The children half of the booking form.
//
// Its own file rather than another eighty lines inside booking-form.tsx,
// which was already past two hundred. This is one concern: who the
// children are. The form above still owns the state, so this component
// holds none of its own and can be read top to bottom.
//
// One row per child, each with a name, an age and girl or boy. The
// client asked for a count and ages for girls but a name for a boy;
// that shape cannot express a family bringing one of each, and leaves
// her without a name for most of the children at the pickup point.

export type BookingChild = {
  name: string;
  // A string, not a number, so the box can be empty while somebody is
  // still typing. The route coerces it and rejects anything over
  // MAX_CHILD_AGE.
  age: string;
  gender: "girl" | "boy";
};

export function emptyChild(): BookingChild {
  return { name: "", age: "", gender: "girl" };
}

const FIELD_CLASS =
  "min-h-12 w-full rounded-xl border border-ink-300 bg-surface px-4 text-base";

export function BookingChildrenFields({
  childRows,
  maxChildren,
  onCountChange,
  onChildChange,
}: {
  childRows: BookingChild[];
  // Never the whole party: at least one adult has to be travelling.
  maxChildren: number;
  onCountChange: (count: number) => void;
  onChildChange: (index: number, child: BookingChild) => void;
}) {
  const bringingChildren = childRows.length > 0;

  function toggleChildren() {
    if (bringingChildren) {
      onCountChange(0);
      return;
    }
    onCountChange(1);
  }

  return (
    <fieldset className="rounded-xl border border-border p-4">
      <legend className="px-2 text-sm font-semibold text-text-strong">
        Children
      </legend>

      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          checked={bringingChildren}
          onChange={toggleChildren}
          className="h-5 w-5 rounded border-ink-300"
        />
        <span>A child is coming with us</span>
      </label>

      <p className="mt-1 text-sm text-text-muted">
        <strong className="font-semibold text-text-strong">
          Children of {FREE_CHILD_AGE_LIMIT} and under travel free,
        </strong>{" "}
        girl or boy. From {FREE_CHILD_AGE_LIMIT + 1} to {MAX_CHILD_AGE}{" "}
        is the child fare, and anyone older pays the full fare, so
        please count them as a traveller above.
      </p>

      {/* Said again here, because a free child is still a passenger.
          Somebody reading "free" and leaving her out of the party
          size arrives at the pickup point with one more body than
          seats booked, which is the client's problem on the day. */}
      <p className="mt-1 text-sm text-text-muted">
        Free or not, every child needs a seat, so count her in the
        number of travellers above.
      </p>

      {bringingChildren ? (
        <div className="mt-4 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-text-strong">
              How many children
            </span>
            <select
              value={childRows.length}
              onChange={(event) => onCountChange(Number(event.target.value))}
              className={FIELD_CLASS}
            >
              {Array.from({ length: maxChildren }, (_, index) => index + 1).map(
                (count) => (
                  <option key={count} value={count}>
                    {count === 1 ? "1 child" : `${count} children`}
                  </option>
                ),
              )}
            </select>
          </label>

          {childRows.map((child, index) => (
            <div
              key={index}
              className="grid gap-3 rounded-xl bg-ink-50 p-3 sm:grid-cols-[1fr_6rem_7rem]"
            >
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-text-muted">
                  Child {index + 1} name
                </span>
                <input
                  value={child.name}
                  onChange={(event) =>
                    onChildChange(index, { ...child, name: event.target.value })
                  }
                  className={FIELD_CLASS}
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-text-muted">
                  Age
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_CHILD_AGE}
                  value={child.age}
                  onChange={(event) =>
                    onChildChange(index, { ...child, age: event.target.value })
                  }
                  className={FIELD_CLASS}
                />
                {/* Three states, and the middle one is the reason
                    this is here at all.

                    An empty box is not a free child, it is an
                    unanswered question: childPaysFare treats it as
                    PAYING so the total above can only ever come down
                    as she types, never up. That is the right way to
                    be wrong about money, but on its own it looks like
                    the free rule is not working, which is exactly
                    what the client reported. So the empty row says
                    what it is waiting for. */}
                {child.age.trim() === "" ? (
                  <span className="text-xs text-text-muted">
                    Under {FREE_CHILD_AGE_LIMIT + 1} travels free
                  </span>
                ) : null}
                {child.age.trim() !== "" && !childPaysFare(child) ? (
                  <span className="text-xs font-semibold text-leaf-700">
                    Travels free
                  </span>
                ) : null}
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-text-muted">
                  Girl or boy
                </span>
                <select
                  value={child.gender}
                  onChange={(event) =>
                    onChildChange(index, {
                      ...child,
                      gender: event.target.value as BookingChild["gender"],
                    })
                  }
                  className={FIELD_CLASS}
                >
                  <option value="girl">Girl</option>
                  <option value="boy">Boy</option>
                </select>
              </label>
            </div>
          ))}
        </div>
      ) : null}
    </fieldset>
  );
}
