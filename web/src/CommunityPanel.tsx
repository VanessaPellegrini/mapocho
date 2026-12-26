import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { format } from "./session";
import type { Reach } from "./model";
import {
  categories,
  origins,
  roles,
  statuses,
  reasons,
  request,
  message,
  pageUrl,
  type Account,
  type Session,
  type Pending,
  type Published,
  type Entry,
  type Review,
  type Scope,
  type Receipt,
} from "./community";

type Context = { scope: Scope; items: Reach[] };
type Refresh = { refresh: () => void };
function useAction() {
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  async function run(task: () => Promise<void>) {
    wait(true);
    fail("");
    try {
      await task();
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return { busy, run, alert: error && <p role="alert">{error}</p> };
}
function Login({ enter }: { enter: (s: Session) => void }) {
  const { run, busy, alert } = useAction();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const key = String(new FormData(form).get("code")).trim();
    form.reset();
    void run(async () =>
      enter({ account: await request<Account>("me", key), key }),
    );
  }
  return (
    <form onSubmit={submit} autoComplete="off">
      <label>
        Código de acceso
        <input
          type="password"
          autoComplete="off"
          name="code"
          required
          maxLength={64}
        />
      </label>
      <button disabled={busy} className="primary">
        Ingresar
      </button>
      {alert}
      <small>
        Solo para enviar o revisar aportes. Al cerrar esta ventana se descarta
        el código.
      </small>
    </form>
  );
}
function Page<T extends { id: string }>({
  path,
  secret,
  empty,
  children,
}: {
  path: string;
  secret?: string;
  empty: string;
  children: (row: T) => ReactNode;
}) {
  const [rows, set] = useState<T[]>();
  const [cursor, next] = useState("");
  const [error, fail] = useState("");
  useEffect(() => {
    let active = true;
    set(undefined);
    fail("");
    request<T[]>(pageUrl(path, cursor), secret)
      .then((list) => {
        if (active) set(list);
      })
      .catch((e) => {
        if (active) fail(message(e));
      });
    return () => {
      active = false;
    };
  }, [path, cursor, secret]);
  if (error) return <p role="alert">{error}</p>;
  if (!rows) return <p role="status">Cargando…</p>;
  return (
    <>
      {!rows.length && <p>{empty}</p>}
      {rows.map((row) => (
        <article key={row.id}>{children(row)}</article>
      ))}
      {rows.length === 50 && (
        <button onClick={() => next(rows[49].id)}>Página siguiente</button>
      )}
      {cursor && <button onClick={() => next("")}>Volver al inicio</button>}
    </>
  );
}
function Options({ values }: { values: Record<string, string> }) {
  return Object.entries(values).map(([id, name]) => (
    <option key={id} value={id}>
      {name}
    </option>
  ));
}
function Draft({
  scope,
  session,
  done,
}: {
  scope: Scope;
  session: Session;
  done: () => void;
}) {
  const [id, replace] = useState(() => crypto.randomUUID());
  const { busy, run, alert } = useAction();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void run(async () => {
      await request("submissions", session.key, {
        ...scope,
        request: id,
        note: fields.get("note"),
        category: fields.get("category"),
      });
      done();
    });
  }
  return (
    <form onSubmit={submit} onChange={() => replace(crypto.randomUUID())}>
      <label>
        Categoría
        <select name="category">
          <Options values={categories} />
        </select>
      </label>
      <label>
        Descripción privada
        <textarea
          name="note"
          required
          maxLength={1000}
          rows={4}
          disabled={busy}
        />
      </label>
      <small>
        No incluyas nombres, direcciones ni datos de contacto. Moderación ve el
        texto y lo descarta al decidir. La ficha pública muestra el tramo, día,
        categoría y tipo de fuente.
      </small>
      <button className="primary" disabled={busy}>
        Enviar a revisión
      </button>
      {alert}
    </form>
  );
}
function useDecision(row: Entry, secret: string, refresh: () => void) {
  const { busy, alert, run } = useAction();
  const decide = (review: Review) =>
    void run(async () => {
      await request("decisions", secret, {
        id: row.id,
        revision: row.revision,
        ...review,
      });
      refresh();
    });
  return { busy, alert, decide };
}
type ReviewProps = Refresh & { secret: string };
function Moderate({ row, secret, refresh }: ReviewProps & { row: Pending }) {
  const [reason, choose] = useState("insufficient");
  const { busy, alert, decide } = useDecision(row, secret, refresh);
  const category = row.category;
  return (
    <>
      <p className="privateNote">{row.note}</p>
      <small>
        Nota privada. Revisa que el tramo y el día no identifiquen a una
        persona.
      </small>
      <button
        className="primary"
        disabled={busy}
        onClick={() =>
          decide({ action: "approve", reason: "reviewed", category })
        }
      >
        Aprobar ficha
      </button>
      <label>
        Motivo del rechazo
        <select value={reason} onChange={(e) => choose(e.target.value)}>
          <Options
            values={{
              insufficient: reasons.insufficient,
              duplicate: reasons.duplicate,
              privacy: reasons.privacy,
            }}
          />
        </select>
      </label>
      <button
        disabled={busy}
        onClick={() => decide({ action: "reject", category, reason })}
      >
        Rechazar aporte
      </button>
      {alert}
    </>
  );
}
function Correct({ row, secret, refresh }: ReviewProps & { row: Published }) {
  const [category, choose] = useState<string>(row.category);
  const [reason, explain] = useState("unreliable");
  const { busy, alert, decide } = useDecision(row, secret, refresh);
  return (
    <>
      <label>
        Nueva categoría
        <select value={category} onChange={(e) => choose(e.target.value)}>
          <Options values={categories} />
        </select>
      </label>
      <button
        disabled={busy || category === row.category}
        onClick={() =>
          decide({ action: "correct", reason: "misclassified", category })
        }
      >
        Corregir categoría
      </button>
      <label>
        Motivo del retiro
        <select value={reason} onChange={(e) => explain(e.target.value)}>
          <Options
            values={{
              unreliable: reasons.unreliable,
              duplicate: reasons.duplicate,
              privacy: reasons.privacy,
            }}
          />
        </select>
      </label>
      <button
        disabled={busy}
        onClick={() =>
          decide({ action: "withdraw", reason, category: row.category })
        }
      >
        Retirar publicación
      </button>
      {alert}
    </>
  );
}
function History({ id }: { id: string }) {
  const [open, toggle] = useState(false);
  return (
    <>
      <button onClick={() => toggle(!open)} aria-expanded={open}>
        {open ? "Ocultar revisiones" : "Ver revisiones"}
      </button>
      {open && (
        <Page<Published> path={"history/" + id} empty="Sin revisiones.">
          {(r) => (
            <small>
              v{r.revision} · {new Date(r.issued).toLocaleString("es-CL")} ·{" "}
              {reasons[r.reason]} · {categories[r.category]}
            </small>
          )}
        </Page>
      )}
    </>
  );
}
function Summary({ items, row }: { items: Reach[]; row: Entry }) {
  return (
    <>
      <small>
        {items.find((r) => r.id === row.reach)?.name} · {format(row.date)}
      </small>
      <strong>{categories[row.category]}</strong>
    </>
  );
}
const tabs = {
  published: "Publicados",
  changes: "Historial",
  submit: "Enviar aporte",
  mine: "Mis aportes",
  review: "Revisar",
};
type Tab = keyof typeof tabs;
function reviewer(session?: Session) {
  return (
    session?.account.role === "moderator" ||
    session?.account.role === "administrator"
  );
}
type Workspace = Context &
  Refresh & { session?: Session; tab: Tab; choose: (tab: Tab) => void };
function PrivateViews({
  tab,
  items,
  scope,
  session,
  choose,
  refresh,
}: Workspace) {
  if (!session) return null;
  const secret = session.key;
  if (tab === "submit")
    return (
      <Draft scope={scope} session={session} done={() => choose("mine")} />
    );
  if (tab === "mine")
    return (
      <Page<Receipt>
        path="mine"
        secret={secret}
        empty="Todavía no enviaste aportes."
      >
        {(row) => (
          <>
            <Summary row={row} items={items} />
            <span>{statuses[row.status]}</span>
          </>
        )}
      </Page>
    );
  return (
    <Page<Pending>
      path="review"
      secret={secret}
      empty="Sin aportes pendientes."
    >
      {(row) => (
        <>
          <Summary row={row} items={items} />
          <small>{origins[row.origin]}</small>
          <Moderate row={row} refresh={refresh} secret={secret} />
        </>
      )}
    </Page>
  );
}
function Content(props: Workspace) {
  const { tab, scope, session, refresh } = props;
  if (tab !== "published" && tab !== "changes")
    return <PrivateViews {...props} />;
  const path = tab + "?" + new URLSearchParams(scope);
  const empty =
    tab === "changes"
      ? "Sin historial para esta selección."
      : "Sin aportes publicados para este tramo y fecha.";
  return (
    <Page<Published> path={path} empty={empty}>
      {(row) => (
        <>
          <strong>{categories[row.category]}</strong>
          {row.action === "withdraw" && <b>Retirado</b>}
          <small>
            {origins[row.origin]} · v{row.revision} · {reasons[row.reason]}
          </small>
          {tab === "changes" ? (
            <History id={row.id} />
          ) : (
            <Revision row={row} session={session} refresh={refresh} />
          )}
        </>
      )}
    </Page>
  );
}
function Revision({
  row,
  session,
  refresh,
}: Refresh & { row: Published; session?: Session }) {
  if (!session || !reviewer(session)) return null;
  return <Correct row={row} secret={session.key} refresh={refresh} />;
}
function available(session?: Session): Tab[] {
  const list: Tab[] = ["published", "changes"];
  if (session) list.push("submit", "mine");
  if (reviewer(session)) list.push("review");
  return list;
}
export function CommunityPanel(context: Context) {
  const [initial] = useState(context);
  const [available, set] = useState<boolean>();
  useEffect(() => {
    fetch("./api/release", {
      redirect: "error",
      cache: "no-store",
      credentials: "omit",
    })
      .then((r) => r.json())
      .then((info) =>
        set(info.community === true && info.release === initial.scope.release),
      )
      .catch(() => set(false));
  }, [initial]);
  if (available === undefined)
    return <p role="status">Consultando disponibilidad…</p>;
  if (!available)
    return (
      <p>
        Aportes no habilitados para esta versión o sin conexión al servidor.
        Puedes seguir recorriendo el mapa y consultar las fuentes.
      </p>
    );
  if (initial.scope.date > "2026-12-23")
    return (
      <p>
        El piloto de aportes termina el 23 dic. Elige esa fecha o una anterior
        en el calendario.
      </p>
    );
  return <Enabled {...initial} />;
}
function Enabled({ scope, items }: Context) {
  const [session, login] = useState<Session>();
  const [tab, choose] = useState<Tab>("published");
  const [version, bump] = useState(0);
  const refresh = () => bump((v) => v + 1);
  const reach = items.find((r) => r.id === scope.reach)!;
  return (
    <section className="community">
      <div>
        <h3>
          {reach.name} · {format(scope.date)}
        </h3>
        <p>
          Observaciones comunitarias. La revisión no certifica la calidad del
          agua.
        </p>
      </div>
      {session ? (
        <div className="line">
          <small>
            {roles[session.account.role]} · {origins[session.account.origin]}
          </small>
          <button
            onClick={() => {
              login(undefined);
              choose("published");
            }}
          >
            Salir de la cuenta
          </button>
        </div>
      ) : (
        <Login enter={login} />
      )}
      <div className="directions">
        {available(session).map((key) => (
          <button
            key={key}
            aria-pressed={tab === key}
            onClick={() => choose(key)}
          >
            {tabs[key]}
          </button>
        ))}
      </div>
      <Content
        key={tab + version}
        tab={tab}
        session={session}
        choose={choose}
        scope={scope}
        items={items}
        refresh={refresh}
      />
      <button onClick={refresh}>Actualizar lista</button>
    </section>
  );
}
