export const categories = {
  color: "Cambio de color",
  odor: "Olor inusual",
  debris: "Residuos visibles",
  low_flow: "Caudal bajo",
  gate_issue: "Problema en compuerta",
};
export const origins = {
  community: "Comunidad",
  university: "Universidad",
  agency: "Organismo público",
  operator: "Operador",
  organization: "Organización",
  laboratory: "Laboratorio",
};
export const statuses = {
  pending: "Pendiente",
  published: "Publicado",
  withdrawn: "Retirado",
  rejected: "Rechazado",
};
export const reasons = {
  reviewed: "Ficha aprobada",
  misclassified: "Categoría corregida",
  duplicate: "Duplicado",
  unreliable: "Información no confiable",
  privacy: "Privacidad",
  insufficient: "Falta respaldo",
};
export const roles = {
  contributor: "Colaboración",
  researcher: "Investigación",
  moderator: "Moderación",
  administrator: "Administración",
};
export type Account = {
  role: keyof typeof roles;
  origin: keyof typeof origins;
  id: string;
};
export type Session = { account: Account; key: string };
export type Scope = { release: string; date: string; reach: string };
export type Entry = {
  id: string;
  revision: number;
  date: string;
  reach: string;
  category: keyof typeof categories;
};
export type Receipt = Entry & { status: keyof typeof statuses };
export type Published = Entry & {
  origin: Account["origin"];
  reason: keyof typeof reasons;
  issued: string;
  action: "approve" | "withdraw" | "correct";
};
export type Pending = Entry & { origin: Account["origin"]; note: string };
export type Review = {
  action: "approve" | "correct" | "reject" | "withdraw";
  reason: string;
  category: string;
};
const errors: Record<number, string> = {
  400: "Revisá la fecha, la categoría y el texto.",
  401: "Código inválido o revocado.",
  403: "Tu cuenta no tiene permiso para esta acción.",
  404: "El servicio de aportes no está habilitado en esta instalación.",
  409: "La versión cambió. Actualizá la lista antes de continuar.",
  429: "Llegaste al límite de 50 aportes en 24 horas.",
};
const offline =
  "No hay conexión con el servicio de aportes. El mapa sigue disponible.";
export function message(error: unknown) {
  return error instanceof Error && error.name === "CommunityError"
    ? error.message
    : offline;
}
function access(key?: string) {
  const headers = new Headers({
    Accept: "application/json",
    "Content-Type": "application/json",
  });
  if (key) headers.set("Authorization", "Bearer " + key);
  return headers;
}
export async function request<T>(
  path: string,
  key?: string,
  data?: object,
): Promise<T> {
  const response = await fetch("./api/community/" + path, {
    method: data ? "POST" : "GET",
    headers: access(key),
    body: JSON.stringify(data),
    redirect: "error",
    cache: "no-store",
    mode: "same-origin",
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) {
    const error = new Error(errors[response.status] ?? offline);
    error.name = "CommunityError";
    throw error;
  }
  return response.json();
}
export function pageUrl(path: string, cursor: string) {
  if (!cursor) return path;
  return (
    path +
    (path.includes("?") ? "&" : "?") +
    "after=" +
    encodeURIComponent(cursor)
  );
}
