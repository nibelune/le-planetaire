/** Téléchargement d'un fichier de données : une réponse en erreur (404, 500…) devient une exception explicite. */
export async function fetchOk(url: string): Promise<Response> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} : HTTP ${res.status}`)
  return res
}
