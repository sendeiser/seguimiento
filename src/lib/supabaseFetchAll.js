/**
 * Supabase/PostgREST devuelve como máximo 1000 filas por consulta.
 * Este helper divide la lista de IDs en bloques y pagina cada bloque
 * hasta traer TODAS las filas (evita notas/asistencias faltantes).
 */
export async function fetchAllByIds(
  supabase,
  { table, select = "*", column, ids = [], chunkSize = 40, pageSize = 1000 }
) {
  const uniqueIds = [...new Set((ids || []).filter(Boolean))];
  if (uniqueIds.length === 0) return [];

  const results = [];
  for (let i = 0; i < uniqueIds.length; i += chunkSize) {
    const chunk = uniqueIds.slice(i, i + chunkSize);
    let from = 0;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const { data, error } = await supabase
        .from(table)
        .select(select)
        .in(column, chunk)
        .range(from, from + pageSize - 1);
      if (error) throw error;
      results.push(...(data || []));
      if (!data || data.length < pageSize) break;
      from += pageSize;
    }
  }
  return results;
}
