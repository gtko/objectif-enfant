/** Lit un fichier de décor. En ligne, il est compressé ; en développement, il arrive tel quel. */
const isPacked = (head: Uint8Array): boolean => head[0] === 0x1f && head[1] === 0x8b;

export async function readPack(url: string): Promise<ArrayBuffer> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`Fichier absent : ${url}`);
  const raw = await answer.arrayBuffer();
  if (!isPacked(new Uint8Array(raw, 0, Math.min(2, raw.byteLength)))) return raw;
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
