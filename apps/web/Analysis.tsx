import { useState } from "react";
import { Decimal as D } from "decimal.js";
import type { State } from "./model.ts";
import { Blank, Choice, Heading, Link, Meter, Pair, go } from "./ui.tsx";
import { Icon } from "./icons.tsx";
import {
  series,
  datePlus,
  shortDate,
  monthName,
  percent,
  totals,
  sum,
  money,
  full,
} from "./finance.ts";
import { IncomeCard } from "./IncomeCard.tsx";

function compact(n: number) {
  return n.toLocaleString("en-GB", {
    notation: "compact",
    maximumFractionDigits: 2,
  });
}
export function Trend({ s, prior }: { s: State; prior?: State }) {
  const [flex, toggle] = useState(true),
    [index, setIndex] = useState<number>();
  const cur = series(s, flex),
    prev = prior ? series(prior, flex) : [];
  const days = (Date.parse(s.end) - Date.parse(s.start)) / 86400000;
  const high = Math.max(0, ...cur.map(Number), ...prev.map(Number)),
    low = Math.min(0, ...cur.map(Number), ...prev.map(Number));
  const step = Number(((high - low || 4) / 4).toPrecision(2)) * 1.1;
  const pos = (val: D) => ((val.toNumber() - low) / (step * 4)) * 200;
  const points = (a: D[], n: number) =>
    a.map((v, i) => [(600 * i) / (n - 1), 200 - pos(v)]);
  const path = (pts: number[][]) =>
    pts.map(([x, y], j) => (j ? "L" : "M") + x + " " + y).join(" ");
  const pts = points(cur, days),
    last = pts.at(-1)!;
  const marker = Math.min(index ?? cur.length - 1, cur.length - 1),
    [x, y] = pts[marker];
  return (
    <section className="card trend">
      <Heading title="Spending trend">
        <select
          aria-label="Spending type"
          className="button compact"
          value={flex ? "Flexible" : "All"}
          onChange={(e) => toggle(e.target.value === "Flexible")}
        >
          <option>Flexible</option>
          <option>All</option>
        </select>
      </Heading>
      <div className="legend">
        <span>
          <i />
          {monthName(s.end, true)}
        </span>
        {prior && (
          <span>
            <i className="dashed" />
            {monthName(prior.end, true)}
          </span>
        )}
        <span className="unit">MWK</span>
      </div>
      <div className="plot-area">
        <div
          className="plot"
          tabIndex={0}
          role="slider"
          aria-label="Cumulative spending by day"
          aria-valuenow={marker + 1}
          aria-valuemin={1}
          aria-valuemax={cur.length}
          aria-valuetext={
            shortDate(datePlus(s.start, marker)) + " · " + full(cur[marker])
          }
          onKeyDown={(e) => {
            if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
              e.preventDefault();
              setIndex(
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? undefined
                    : Math.max(
                        0,
                        Math.min(
                          cur.length - 1,
                          marker + (e.key === "ArrowRight" ? 1 : -1),
                        ),
                      ),
              );
            }
          }}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setIndex(
              Math.max(
                0,
                Math.round(((e.clientX - r.left) / r.width) * (days - 1)),
              ),
            );
          }}
          onPointerLeave={() => setIndex(undefined)}
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <span className="y-grid" key={i} style={{ bottom: i * 25 + "%" }}>
              <i>{compact(low + i * step)}</i>
            </span>
          ))}
          <svg
            viewBox="0 0 600 200"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--line)" stopOpacity=".24" />
                <stop offset="98%" stopColor="var(--line)" stopOpacity=".015" />
              </linearGradient>
            </defs>
            {prev.length > 0 && (
              <path
                d={path(points(prev, prev.length))}
                fill="none"
                stroke="var(--previous)"
                strokeWidth="2"
                strokeDasharray="5 6"
                vectorEffect="non-scaling-stroke"
              />
            )}
            <path
              d={path(pts) + " L" + last[0] + " 200 L0 200Z"}
              fill="url(#area)"
            />
            <path
              d={path(pts)}
              strokeWidth="3"
              stroke="var(--line)"
              fill="none"
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
            />
          </svg>
          <span
            className="marker"
            style={{
              left: x / 6 + "%",
              top: y / 2 + "%",
              height: 100 - y / 2 + "%",
            }}
          >
            <span
              className={"tip " + (x > 500 ? "end" : x < 90 ? "start" : "")}
            >
              {index !== undefined
                ? shortDate(datePlus(s.start, marker)) + " · "
                : ""}
              {money(cur[marker])}
            </span>
            <i />
          </span>
          <div className="x-axis">
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i}>
                {shortDate(datePlus(s.start, Math.round(((days - 1) * i) / 5)))}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function Ring({ s }: { s: State }) {
  const { planned, spent, saved, left, used } = totals(s);
  const slices: [string, string, D][] = [
    ["spent", "Expenses", spent],
    ["saved", "Saved", saved],
    ["left", left.lt(0) ? "Over budget" : "Remaining", left],
  ];
  const total = sum(slices.map((v) => D.max(0, v[2])));
  const sizes = slices.map(([, , v]) =>
    D.max(0, v)
      .times(100)
      .div(total.gt(0) ? total : 1)
      .toNumber(),
  );
  return (
    <section className="card allocation">
      <Heading title="Budget breakdown">
        <span className="unit">MWK</span>
      </Heading>
      <div className="donut-group">
        <div className="donut">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle
              cx="60"
              cy="60"
              r="51"
              strokeWidth="13"
              fill="none"
              stroke="var(--faint)"
            />
            {slices.map(
              ([key], i) =>
                sizes[i] > 0 && (
                  <circle
                    key={key}
                    cx="60"
                    cy="60"
                    r="51"
                    pathLength="100"
                    transform="rotate(-90 60 60)"
                    className={"arc-" + key}
                    strokeDasharray={Math.max(0.05, sizes[i] - 1.3) + " 100"}
                    strokeDashoffset={
                      -sizes.slice(0, i).reduce((x, y) => x + y, 0) - 0.65
                    }
                    strokeWidth="13"
                    fill="none"
                  />
                ),
            )}
          </svg>
          <b>{planned.gt(0) ? percent(used, planned) + "%" : "—"}</b>
          <small>{planned.gt(0) ? "used" : "No plan"}</small>
        </div>
        <div className="donut-list">
          {slices.map(([key, title, num]) => (
            <div key={key} className="row">
              <span>
                <i className={"bullet " + key} />
                {title}
              </span>
              <b className={title === "Over budget" ? "negative" : ""}>
                {money(key === "left" ? num.abs() : num)}
              </b>
            </div>
          ))}
        </div>
      </div>
      <div className="row ring-bottom">
        <span>Monthly plan</span>
        <strong>{full(planned)}</strong>
      </div>
    </section>
  );
}
function Shares({ s }: { s: State }) {
  const { planned, received } = totals(s);
  const categories = s.rows.filter(
    (r) => !r.parent && new D(r.planned || 0).gt(0),
  );
  const colors = [
    "#0eb79d",
    "#5485df",
    "#e7a437",
    "#9776d9",
    "#e97d82",
    "#2497b5",
  ];
  const arcs = categories.map((r) =>
    new D(r.planned!).div(planned).times(100).toNumber(),
  );
  return (
    <section className="card">
      <Heading title="Budget shares & cash flow">
        <Link to="budget">Budget</Link>
      </Heading>
      {!categories.length ? (
        <Blank>Set monthly limits to see category shares.</Blank>
      ) : (
        <>
          <div className="shares">
            <svg
              role="img"
              viewBox="0 0 120 120"
              aria-label="Share of monthly planned spending by category"
            >
              {arcs.map((val, i) => (
                <circle
                  key={i}
                  r="50"
                  cx="60"
                  cy="60"
                  pathLength="100"
                  fill="none"
                  stroke={colors[i % colors.length]}
                  strokeWidth="16"
                  transform="rotate(-90 60 60)"
                  strokeDasharray={val + " 100"}
                  strokeDashoffset={
                    -arcs.slice(0, i).reduce((x, y) => x + y, 0)
                  }
                />
              ))}
            </svg>
            <div>
              {categories.map((r, i) => (
                <button
                  className="choice"
                  key={r.id}
                  onClick={() => go("budget/category/" + r.id)}
                >
                  <i
                    className="bullet"
                    style={{ background: colors[i % colors.length] }}
                  />
                  <span className="grow">{r.label}</span>
                  <b>{arcs[i].toFixed(1)}%</b>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      <h3>Income by source</h3>
      {s.income.map((r) => (
        <div className="flow-row" key={r.line}>
          <div className="row">
            <span>{r.line}</span>
            <b>{received.gt(0) ? percent(r.received, received) + "%" : "—"}</b>
          </div>
          <Meter value={r.received} max={received} />
        </div>
      ))}
    </section>
  );
}
function Downloads({ s, closed }: { s: State; closed: boolean }) {
  return (
    <section className="card report-files">
      <Heading title="Monthly reports">
        <Link to="reports/archive">Archive</Link>
      </Heading>
      <p>
        CSV lists cash movements including both transfer legs. Excel includes
        budget, income, balances, savings, loans and net worth.
      </p>
      <div className="actions">
        {["csv", "xlsx"].map((ext) => {
          const file = s.start + "." + ext;
          return closed && !s.archive.includes(file) ? (
            <span key={ext}>No {ext.toUpperCase()} archive for this month</span>
          ) : (
            <a
              key={ext}
              className="button"
              href={closed ? "/archive/" + file : "/report/" + ext}
            >
              <Icon name="FileDown" />
              {ext === "csv" ? "Transactions CSV" : "Excel workbook"}
            </a>
          );
        })}
      </div>
    </section>
  );
}
export function Reports({
  s,
  prior,
  section,
  closed,
  choose,
}: {
  s: State;
  prior?: State;
  section?: string;
  closed: boolean;
  choose: (start: string) => void;
}) {
  const { spent, received, saved } = totals(s);
  const elapsed = (Date.parse(s.date) - Date.parse(s.start)) / 86400000 + 1;
  const days = (Date.parse(s.end) - Date.parse(s.start)) / 86400000;
  const ytd = sum(
    s.trends
      .filter(
        (t) => t.start <= s.start && t.ending.slice(0, 4) === s.end.slice(0, 4),
      )
      .map((t) => t.expenses),
  );
  const files = <Downloads s={s} closed={closed} />;
  const daily = series(s, true);
  const net = (
    <section className="card">
      <Heading title="Net worth">
        <Link to="accounts">Accounts</Link>
      </Heading>
      <Pair name="Assets" value={full(sum(s.accounts.map((a) => a.balance)))} />
      <Pair
        name="Liabilities"
        value={full(sum(s.accounts.map((a) => a.balance)).minus(s.worth))}
      />
      <Pair name="Net worth" value={full(s.worth)} cls="total" />
      <Link to="loans">Loans & offers</Link>
      <h3 className="subheading">Financial history</h3>
      {s.trends.map((t) => (
        <Choice
          key={t.start}
          current={t.start === s.start}
          name={monthName(t.ending)}
          detail={
            "Income " +
            money(t.income) +
            " · Expenses " +
            money(t.expenses) +
            " · Net worth " +
            money(t.worth)
          }
          onClick={() => choose(t.start)}
        />
      ))}
    </section>
  );
  return (
    <div className="stack">
      <div className="actions">
        {[
          ["", "Analysis"],
          ["categories", "Category shares"],
          ["net-worth", "Net worth"],
          ["export", "Downloads"],
          ["archive", "Closed months"],
        ].map(([p, l]) => (
          <button
            key={p}
            className={(section || "") === p ? "primary" : "button"}
            onClick={() => go("reports" + (p ? "/" + p : ""))}
          >
            {l}
          </button>
        ))}
      </div>
      {section === "archive" ? (
        <section className="card">
          <Heading title="Closed months" />
          <p className="explanation">
            Fin rebuilds reports for previous months with activity on startup
            and hourly. After a correction, wait for the next rebuild.
          </p>
          {!s.archive.length ? (
            <Blank>No closed months with activity yet.</Blank>
          ) : (
            s.archive.map((file) => (
              <a className="choice" href={"/archive/" + file} key={file}>
                <Icon name="FileDown" />
                {shortDate(file.slice(0, 10), true)} ·{" "}
                {file.endsWith("csv") ? "Transactions CSV" : "Excel workbook"}
              </a>
            ))
          )}
        </section>
      ) : section === "export" ? (
        files
      ) : section === "net-worth" ? (
        net
      ) : section === "categories" ? (
        <div className="grid">
          <Shares s={s} />
          <IncomeCard s={s} />
        </div>
      ) : (
        <div className="grid report-grid">
          <Trend s={s} prior={prior} />
          <Ring s={s} />
          <section className="card cash-flow">
            <Heading title="Cash flow">
              <span className="unit">MWK</span>
            </Heading>
            {(
              [
                ["Confirmed income", received, "normal"],
                ["Expenses", spent, "bluebar"],
                ["Goal contributions", saved, "lavender"],
              ] as const
            ).map(([label, val, tone]) => (
              <div key={label} className="flow-row">
                <div className="row">
                  <span>{label}</span>
                  <b>{money(val)}</b>
                </div>
                <Meter
                  value={val}
                  max={D.max(received, spent, saved, 1)}
                  tone={tone}
                />
              </div>
            ))}
            <Pair
              name="Income after expenses"
              value={money(received.minus(spent))}
              cls="total"
            />
          </section>
          <IncomeCard s={s} />
          <section className="card">
            <Heading title="Spending comparisons" />
            <Pair
              name="Previous month"
              value={prior ? full(prior.stats.spent) : "Unavailable"}
            />
            <Pair name="Fiscal year to date" value={full(ytd)} />
            {!closed && (
              <Pair
                name="Projected month end"
                value={full(spent.times(days).div(elapsed))}
              />
            )}
            <Pair name="Net worth" value={full(s.worth)} />
            <Link to="reports/net-worth">View history</Link>
            <h3 className="subheading">Weekly flexible spending</h3>
            <p className="explanation">
              Actual spending against the weekly limit, excluding fixed bills.
            </p>
            {s.stats.weeks.map((week) => {
              const begin =
                (Date.parse(week.start) - Date.parse(s.start)) / 86400000;
              const end = Math.min(begin + week.days, daily.length) - 1;
              const actual =
                begin <= end
                  ? daily[end].minus(daily[begin - 1] ?? 0)
                  : undefined;
              return (
                <div key={week.start} className="flow-row">
                  <div className="row">
                    <span>
                      {shortDate(week.start)} –{" "}
                      {shortDate(datePlus(week.start, week.days - 1))}
                    </span>
                    <b>
                      {actual ? money(actual) : "—"} / {money(week.limit)}
                    </b>
                  </div>
                  <Meter
                    value={actual ?? 0}
                    max={week.limit}
                    tone={actual?.gt(week.limit) ? "over" : ""}
                  />
                  {actual?.gt(week.limit) && (
                    <small className="negative">
                      {full(actual.minus(week.limit))} over
                    </small>
                  )}
                </div>
              );
            })}
          </section>
          <Shares s={s} />
          {files}
        </div>
      )}
    </div>
  );
}
