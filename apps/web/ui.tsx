import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Decimal as D } from "decimal.js";
import { Icon, type IconName } from "./icons.tsx";
import type { State } from "./model.ts";

const categories: Record<string, [IconName, string]> = {
  Groceries: ["ShoppingBasket", "green"],
  Transport: ["CarFront", "blue"],
  Entertainment: ["Ticket", "purple"],
  Utilities: ["Zap", "gold"],
  Housing: ["House", "blue"],
  "Family support": ["HeartHandshake", "red"],
  "Personal care": ["Sparkles", "pink"],
  Subscriptions: ["TvMinimal", "cyan"],
  Investments: ["Sprout", "green"],
  "R&D": ["FlaskConical", "purple"],
  "Bank charges": ["Landmark", "blue"],
  Salary: ["BriefcaseBusiness", "green"],
  Hustles: ["Laptop", "green"],
  Other: ["HandCoins", "green"],
  Allowances: ["Banknote", "green"],
  Savings: ["PiggyBank", "purple"],
  Bank: ["Landmark", "blue"],
  "Mobile money": ["Smartphone", "red"],
  Cash: ["Wallet", "green"],
  transfer: ["ArrowLeftRight", "purple"],
  refund: ["RotateCcw", "green"],
  Opening: ["Wallet", "blue"],
  reverse: ["RotateCcw", "red"],
  repayment: ["Banknote", "gold"],
};
export const pages: Record<string, [IconName, string]> = {
  overview: ["LayoutDashboard", "Overview"],
  activity: ["ArrowLeftRight", "Activity"],
  budget: ["ChartPie", "Budget"],
  goals: ["Target", "Savings goals"],
  reports: ["ChartColumn", "Reports"],
  accounts: ["Wallet", "Accounts"],
  income: ["Banknote", "Income"],
  loans: ["Landmark", "Loans & offers"],
  sync: ["RotateCcw", "Sync"],
  settings: ["Settings", "Settings"],
  more: ["Menu", "More"],
};
export const phoneQuery =
  "(max-width:720px), (max-height:520px) and (pointer:coarse)";
export function isPhone() {
  return matchMedia(phoneQuery).matches;
}
function subscribe(change: () => void) {
  window.addEventListener("hashchange", change);
  return () => window.removeEventListener("hashchange", change);
}
export function useRoute() {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  return hash.slice(2).split("/").filter(Boolean);
}
export function go(path: string, replace = false) {
  const url = "#/" + path;
  if (location.hash === url) return;
  if (replace) history.replaceState(history.state, "", url);
  else {
    history.replaceState({ ...history.state, scroll: window.scrollY }, "");
    const back = location.hash || "#/overview";
    // All child steps in the expense flow return to the original page on save.
    const nesting = back.split("/")[1] === "expense";
    const expense =
      path.split("/")[0] === "expense"
        ? {
            level: 1 + (nesting ? (history.state?.level ?? 0) : 0),
            from: nesting ? history.state?.from : back,
          }
        : {};
    history.pushState({ back, ...expense }, "", url);
  }
  window.dispatchEvent(new Event("hashchange"));
}
export function leaveExpense() {
  const { level, from } = history.state || {};
  if (level && from) history.go(-level);
  else go("overview", true);
}
export function back(fallback = "overview") {
  if (history.state?.back) history.back();
  else go(fallback, true);
}
export function Brand() {
  return (
    <button
      className="brand"
      onClick={() => go("overview")}
      aria-label="Fin overview"
    >
      <img width="38" height="38" alt="" src="/fin.svg" />
      <strong>Fin</strong>
    </button>
  );
}
export function SymbolIcon({
  name,
  tone = "green",
  size = 19,
}: {
  name: IconName;
  tone?: string;
  size?: number;
}) {
  return (
    <span className={"symbol " + tone}>
      <Icon name={name} size={size} />
    </span>
  );
}
export function CategoryIcon({ name }: { name: string }) {
  const [icon, tone] = Object.hasOwn(categories, name)
    ? categories[name]
    : ["Tag" as const, "green"];
  return <SymbolIcon name={icon} tone={tone} />;
}
export function Tool({
  name,
  label,
  onClick,
  cls = "",
  size = 20,
}: {
  name: IconName;
  label: string;
  onClick: () => void;
  cls?: string;
  size?: number;
}) {
  return (
    <button
      type="button"
      className={"icon-btn " + cls}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      <Icon name={name} size={size} />
    </button>
  );
}
export function Link({ to, children }: { to: string; children: ReactNode }) {
  return (
    <button className="text-link" type="button" onClick={() => go(to)}>
      {children}
      <Icon name="ArrowRight" size={15} />
    </button>
  );
}
export function Heading({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="row heading">
      <h2>{title}</h2>
      {children}
    </div>
  );
}
export function Meter({
  value,
  max,
  tone = "",
}: {
  value: D.Value;
  max: D.Value;
  tone?: string;
}) {
  const pct = new D(max).gt(0)
    ? D.clamp(new D(value).div(max).times(100), 0, 100).toNumber()
    : new D(value).gt(0)
      ? 100
      : 0;
  return (
    <span className="track" aria-hidden="true">
      <span className={"fill " + tone} style={{ width: pct + "%" }} />
    </span>
  );
}
export function Pair({
  name,
  value,
  cls = "",
}: {
  name: string;
  value: ReactNode;
  cls?: string;
}) {
  return (
    <div className={"pair " + cls}>
      <span>{name}</span>
      <b>{value}</b>
    </div>
  );
}
export function Choice({
  name,
  detail,
  onClick,
  children,
  current = false,
}: {
  name: string;
  detail?: string;
  onClick: () => void;
  children?: ReactNode;
  current?: boolean;
}) {
  return (
    <button type="button" className="choice" onClick={onClick}>
      {children}
      <span className="grow">
        {name}
        {detail && <small>{detail}</small>}
      </span>
      <Icon name={current ? "Check" : "ChevronRight"} size={17} />
    </button>
  );
}
export const Feedback = createContext("");
export function Dialog({
  title,
  children,
  cls = "",
  close = () => back(),
  right,
  previous = false,
}: {
  title: string;
  children: ReactNode;
  cls?: string;
  close?: () => void;
  right?: ReactNode;
  previous?: boolean;
}) {
  const feedback = useContext(Feedback);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    ref.current!.scrollTop = 0;
    ref.current
      ?.querySelector<HTMLElement>("h2")
      ?.focus({ preventScroll: true });
  }, [title]);
  return (
    <dialog
      ref={ref}
      className={"sheet " + cls}
      aria-labelledby="sheet-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="dialog-header">
        <Tool
          name={previous ? "ArrowLeft" : "X"}
          label={previous ? "Back" : "Close"}
          onClick={close}
        />
        <h2 id="sheet-title" tabIndex={-1}>
          {title}
        </h2>
        {right || <span />}
      </div>
      <div className="content">
        {feedback && cls !== "expense" && <Notice value={feedback} />}
        {children}
      </div>
    </dialog>
  );
}
export function Input({
  name,
  label,
  value = "",
  type = "text",
  optional = false,
  decimal = false,
  max,
}: {
  name: string;
  label: string;
  value?: string;
  type?: string;
  optional?: boolean;
  decimal?: boolean;
  max?: string;
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        max={max}
        defaultValue={value}
        required={!optional}
        inputMode={decimal ? "decimal" : undefined}
        pattern={decimal ? "[0-9]{1,14}([.][0-9]{1,2})?" : undefined}
        placeholder={decimal ? "0.00" : undefined}
      />
    </label>
  );
}
export function Amount({
  name,
  label,
  value,
}: {
  name: string;
  label: string;
  value?: string;
}) {
  return <Input name={name} label={label} value={value} decimal />;
}
export function AccountField({
  s,
  label = "Account",
  name = "account",
  value,
}: {
  s: State;
  label?: string;
  name?: string;
  value?: string;
}) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={value} required>
        {s.accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name} · {a.kind}
          </option>
        ))}
      </select>
    </label>
  );
}
export function CategoryField({
  s,
  name = "category",
  label = "Category",
  value = "Groceries",
  all = false,
  onChange,
}: {
  s: State;
  name?: string;
  label?: string;
  value?: string;
  all?: boolean;
  onChange?: (value: string) => void;
}) {
  return (
    <label>
      {label}
      <select
        name={name}
        defaultValue={value}
        required
        onChange={(e) => onChange?.(e.target.value)}
      >
        {s.rows
          .filter((r) => all || !r.archived)
          .map((r) => (
            <option key={r.name} value={r.name}>
              {r.parent
                ? s.rows.find((p) => p.name === r.parent)?.label + " / "
                : ""}
              {r.label}
            </option>
          ))}
      </select>
    </label>
  );
}
export function Blank({ children }: { children: ReactNode }) {
  return (
    <div className="blank">
      <Icon name="Info" size={23} />
      {children}
    </div>
  );
}
export function Notice({ value }: { value: string }) {
  return value ? (
    <p className="notice-text" role="status">
      {value}
    </p>
  ) : null;
}
