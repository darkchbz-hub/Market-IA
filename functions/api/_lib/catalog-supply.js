const labels = Object.freeze({n1:"Opción 1", n2:"Opción 2", int:"Internacional"});
export function supplyOptions(variants) {
  const group = (Array.isArray(variants) ? variants : []).find(v => v?.tipo === "abasto");
  const seen = new Set();
  return (Array.isArray(group?.opciones) ? group.opciones : []).flatMap(o => {
    const id = String(o?.id || ""), totalCents = Number(o?.totalCents);
    const taxCents = id === "int" ? Number(o?.taxCents || 0) : 0;
    if (!Object.hasOwn(labels,id) || seen.has(id) || !Number.isSafeInteger(totalCents) || totalCents < 1 ||
        !Number.isSafeInteger(taxCents) || taxCents < 0 || taxCents >= totalCents) return [];
    seen.add(id);
    return [{id,label:labels[id],totalCents,taxCents,plazo:String(o?.plazo || "").slice(0,100)}];
  });
}
export function resolveSupply(variants,id) {
  const options = supplyOptions(variants);
  if (!options.length) return null;
  const offer = options.find(o => o.id === id) || (!id && options.length === 1 ? options[0] : null);
  if (!offer) throw new Error("Selecciona una opción de envío disponible.");
  return offer;
}
export function publicVariants(variants) {
  if (!Array.isArray(variants)) return [];
  const options = supplyOptions(variants).map(({taxCents,...offer}) => ({...offer,incluyeTax:taxCents > 0}));
  return [...variants.filter(v => v?.tipo !== "abasto"), ...(options.length ? [{tipo:"abasto",opciones:options}] : [])];
}
